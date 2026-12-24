param(
    [string]$GameDir = "C:\Program Files (x86)\Steam\steamapps\common\Football Manager 27",
    [string]$OutFile = ""
)

$ErrorActionPreference = "Stop"

$dllPath = Join-Path $GameDir "BepInEx\plugins\HeffemAcademy.dll"
if (-not (Test-Path -LiteralPath $dllPath)) {
    Write-Error "HeffemAcademy.dll not found at: $dllPath"
    exit 1
}
if ([string]::IsNullOrWhiteSpace($OutFile)) {
    $OutFile = Join-Path (Get-Location) "heffem_roles_dump.txt"
}

$csharp = @'
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

public static class HeffemRolesReader
{
    private struct Section { public uint VA, VSize, RawPtr, RawSize; }
    private struct StreamInfo { public int Offset, Size; }
    private struct TypeDefRow { public string Name; public int MethodStart, MethodEnd; }
    private struct MethodRow { public uint Rva; public string Name; }

    private static uint U16(byte[] b, int o) { return (uint)(b[o] | (b[o + 1] << 8)); }
    private static uint U32(byte[] b, int o) { return (uint)(b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)); }
    private static ulong U64(byte[] b, int o) { return (ulong)U32(b, o) | ((ulong)U32(b, o + 4) << 32); }

    private static int RvaToOff(Section[] secs, uint rva)
    {
        for (int i = 0; i < secs.Length; i++)
        {
            uint size = Math.Max(secs[i].VSize, secs[i].RawSize);
            if (rva >= secs[i].VA && rva < secs[i].VA + size)
                return (int)(secs[i].RawPtr + (rva - secs[i].VA));
        }
        return -1;
    }

    private static int ReadCompUint(byte[] b, ref int pos)
    {
        byte b0 = b[pos++];
        if ((b0 & 0x80) == 0) return b0;
        if ((b0 & 0xC0) == 0x80) return ((b0 & 0x3F) << 8) | b[pos++];
        int v = ((b0 & 0x1F) << 24) | (b[pos] << 16) | (b[pos + 1] << 8) | b[pos + 2];
        pos += 3;
        return v;
    }

    private static string ReadUtf8Z(byte[] b, int heapOff, int heapSize, int idx)
    {
        if (idx <= 0 || idx >= heapSize) return "";
        int start = heapOff + idx;
        int end = start;
        int limit = heapOff + heapSize;
        while (end < limit && b[end] != 0) end++;
        return Encoding.UTF8.GetString(b, start, end - start);
    }

    private static uint ReadIdx(byte[] b, ref int pos, int width)
    {
        if (width == 2) { uint v = U16(b, pos); pos += 2; return v; }
        else { uint v = U32(b, pos); pos += 4; return v; }
    }

    private static int CodedWidth(uint[] counts, int tagBits, params int[] tables)
    {
        uint max = 0;
        for (int i = 0; i < tables.Length; i++)
            if (counts[tables[i]] > max) max = counts[tables[i]];
        return (max < (1u << (16 - tagBits))) ? 2 : 4;
    }

    private static int SimpleWidth(uint[] counts, int table)
    {
        return (counts[table] < 65536u) ? 2 : 4;
    }

    private static string ReadUsAt(byte[] data, StreamInfo us, int relOff)
    {
        if (relOff <= 0 || relOff >= us.Size) return null;
        int p = us.Offset + relOff;
        int blen = ReadCompUint(data, ref p);
        if (blen <= 1 || p + blen > us.Offset + us.Size) return null;
        int strBytes = blen - 1;
        if ((strBytes % 2) != 0) return null;
        return Encoding.Unicode.GetString(data, p, strBytes).Replace("\r", "\\r").Replace("\n", "\\n");
    }

    private static bool TryGetIlBody(byte[] data, Section[] secs, uint rva, out int codeOff, out int codeSize)
    {
        codeOff = -1; codeSize = 0;
        if (rva == 0) return false;
        int off = RvaToOff(secs, rva);
        if (off < 0 || off + 2 >= data.Length) return false;
        byte hdr = data[off];
        if ((hdr & 3) == 2) { codeSize = hdr >> 2; codeOff = off + 1; return codeOff + codeSize <= data.Length; }
        if ((hdr & 3) == 3 && off + 12 <= data.Length)
        {
            int hdrBytes = (data[off + 1] >> 4) * 4;
            codeSize = (int)U32(data, off + 4);
            codeOff = off + hdrBytes;
            return hdrBytes >= 12 && codeOff + codeSize <= data.Length;
        }
        return false;
    }

    private static bool TryDecodePrevInt(byte[] data, int codeOff, int pos, out int val)
    {
        val = 0;
        for (int back = 1; back <= 6; back++)
        {
            int p = pos - back;
            if (p < codeOff) break;
            byte op = data[p];
            if (back == 1 && op >= 0x15 && op <= 0x1E) { val = (int)op - 0x16; return true; }
            if (back == 2 && op == 0x1F) { val = (sbyte)data[p + 1]; return true; }
            if (back == 5 && op == 0x20) { val = BitConverter.ToInt32(data, p + 1); return true; }
        }
        return false;
    }

    public static string DumpRolesCctor(string dllPath)
    {
        var sb = new StringBuilder();
        byte[] data = File.ReadAllBytes(dllPath);
        int peOff = (int)U32(data, 0x3C);
        int numSecs = (int)U16(data, peOff + 6);
        int optSize = (int)U16(data, peOff + 20);
        int optOff = peOff + 24;
        uint magic = U16(data, optOff);
        uint cliRva = U32(data, optOff + (magic == 0x20Bu ? 112 : 96) + 14 * 8);

        var secs = new Section[numSecs];
        for (int i = 0; i < numSecs; i++)
        {
            int o = optOff + optSize + i * 40;
            secs[i] = new Section { VSize = U32(data, o + 8), VA = U32(data, o + 12), RawSize = U32(data, o + 16), RawPtr = U32(data, o + 20) };
        }
        int cliOff = RvaToOff(secs, cliRva);
        int mdOff = RvaToOff(secs, U32(data, cliOff + 8));
        int verLen = (int)U32(data, mdOff + 12);
        int numStreams = (int)U16(data, mdOff + 16 + verLen + 2);
        int p = mdOff + 16 + verLen + 4;
        var streams = new Dictionary<string, StreamInfo>();
        for (int i = 0; i < numStreams; i++)
        {
            int sOff = mdOff + (int)U32(data, p);
            int sSize = (int)U32(data, p + 4);
            p += 8;
            int ns = p;
            while (data[p] != 0) p++;
            streams[Encoding.ASCII.GetString(data, ns, p - ns)] = new StreamInfo { Offset = sOff, Size = sSize };
            p++;
            while ((p - mdOff) % 4 != 0) p++;
        }

        var tStream = streams["#~"];
        var sStream = streams["#Strings"];
        var us = streams["#US"];
        int tp = tStream.Offset;
        byte hs = data[tp + 6];
        int strW = (hs & 1) != 0 ? 4 : 2;
        int guidW = (hs & 2) != 0 ? 4 : 2;
        int blobW = (hs & 4) != 0 ? 4 : 2;
        ulong valid = U64(data, tp + 8);
        tp += 24;
        var counts = new uint[64];
        for (int i = 0; i < 64; i++) if (((valid >> i) & 1UL) != 0) { counts[i] = U32(data, tp); tp += 4; }

        int resScopeW = CodedWidth(counts, 2, 0x00, 0x1A, 0x23, 0x01);
        int tdOrRefW = CodedWidth(counts, 2, 0x02, 0x01, 0x1B);
        int fieldIdxW = SimpleWidth(counts, 0x04);
        int methodIdxW = SimpleWidth(counts, 0x06);
        int paramIdxW = SimpleWidth(counts, 0x08);

        tp += (int)counts[0x00] * (2 + strW + guidW * 3);
        tp += (int)counts[0x01] * (resScopeW + strW * 2);

        var tds = new TypeDefRow[counts[0x02] + 1];
        for (int i = 1; i <= (int)counts[0x02]; i++)
        {
            tp += 4;
            uint nameI = ReadIdx(data, ref tp, strW);
            ReadIdx(data, ref tp, strW);
            ReadIdx(data, ref tp, tdOrRefW);
            ReadIdx(data, ref tp, fieldIdxW);
            uint mList = ReadIdx(data, ref tp, methodIdxW);
            tds[i] = new TypeDefRow { Name = ReadUtf8Z(data, sStream.Offset, sStream.Size, (int)nameI), MethodStart = (int)mList };
        }
        for (int i = 1; i <= (int)counts[0x02]; i++)
            tds[i].MethodEnd = i < (int)counts[0x02] ? tds[i + 1].MethodStart : (int)counts[0x06] + 1;

        tp += (int)counts[0x03] * fieldIdxW;
        tp += (int)counts[0x04] * (2 + strW + blobW);
        tp += (int)counts[0x05] * methodIdxW;

        var ms = new MethodRow[counts[0x06] + 1];
        for (int i = 1; i <= (int)counts[0x06]; i++)
        {
            uint rva = U32(data, tp); tp += 8;
            uint nameI = ReadIdx(data, ref tp, strW);
            ReadIdx(data, ref tp, blobW);
            ReadIdx(data, ref tp, paramIdxW);
            ms[i] = new MethodRow { Rva = rva, Name = ReadUtf8Z(data, sStream.Offset, sStream.Size, (int)nameI) };
        }

        for (int i = 1; i <= (int)counts[0x02]; i++)
        {
            if (tds[i].Name != "Roles") continue;
            for (int m = tds[i].MethodStart; m < tds[i].MethodEnd; m++)
            {
                if (ms[m].Name != ".cctor") continue;
                int cOff, cLen;
                if (!TryGetIlBody(data, secs, ms[m].Rva, out cOff, out cLen)) continue;

                // Collect every (idx, text) ldstr in Roles..cctor
                var tokens = new List<KeyValuePair<int, string>>();
                int end = cOff + cLen - 5;
                for (int k = cOff; k <= end; k++)
                {
                    if (data[k] == 0x72 && data[k + 4] == 0x70)
                    {
                        int relOff = data[k + 1] | (data[k + 2] << 8) | (data[k + 3] << 16);
                        string val = ReadUsAt(data, us, relOff);
                        if (val == null) continue;
                        int prevI;
                        bool hasI = TryDecodePrevInt(data, cOff, k, out prevI);
                        tokens.Add(new KeyValuePair<int, string>(hasI ? prevI : -999, val));
                    }
                }

                // Detect localization name blocks: [0]=FR, [1]=EN, [2]=EN (short labels without trailing period)
                var roles = new List<KeyValuePair<string, string>>();
                bool started = false;
                for (int t = 0; t + 2 < tokens.Count; t++)
                {
                    if (tokens[t].Key == 0 && tokens[t + 1].Key == 1 && tokens[t + 2].Key == 2)
                    {
                        string fr = tokens[t].Value;
                        string en = tokens[t + 1].Value;
                        if (!started && en == "Goalkeeper") started = true;
                        if (started && !en.EndsWith(".") && en.Length <= 50)
                        {
                            roles.Add(new KeyValuePair<string, string>(en, fr));
                        }
                    }
                }

                sb.AppendLine("=== PARSED CANDIDATE ROLES (" + roles.Count + " entries) ===");
                sb.AppendLine("{");
                for (int r = 0; r < roles.Count; r++)
                {
                    string comma = (r + 1 < roles.Count) ? "," : "";
                    sb.AppendLine("  \"" + r + "\": \"" + roles[r].Key.Replace("\"", "\\\"") + "\"" + comma + " // FR: " + roles[r].Value);
                }
                sb.AppendLine("}");
            }
        }
        return sb.ToString();
    }
}
'@

Add-Type -TypeDefinition $csharp -Language CSharp
$out = [HeffemRolesReader]::DumpRolesCctor($dllPath)
[System.IO.File]::WriteAllText($OutFile, $out, (New-Object System.Text.UTF8Encoding($false)))
Write-Host ("Saved Roles dump to: {0}" -f $OutFile) -ForegroundColor Green
