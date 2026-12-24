import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { NumberInput, SectionCard, TextInput } from "@/components/ui/FormControls";
import type { DirtyStore } from "@/state/dirtyStore";
import { formatDayStamp } from "@/utils/dates";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asNumber, asRecord, asString } from "@/utils/safeJson";

interface NetworkEntry {
  Nation: number;
  Kind: number;
  Until: number;
  Opened: number;
  Paid: number;
  Name: string;
  Code: string;
  Started: number;
}

export function NetworkTab({
  baseDoc,
  clubUid,
  dirty,
}: {
  baseDoc: unknown;
  clubUid: string;
  dirty: DirtyStore;
}) {
  const netPtr = buildPointer(["Clubs", clubUid, "Network"]);
  const baseNet = asArray(getByPointer(baseDoc, netPtr));
  const currentNet = asArray(dirty.getEffective(baseDoc, netPtr));

  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newNation, setNewNation] = useState(765);
  const [newUntil, setNewUntil] = useState(2030);
  const [newKind, setNewKind] = useState(1);

  const replaceArray = (nextArr: unknown[]) => {
    dirty.stageSet(netPtr, baseNet, nextArr);
  };

  const updateRowField = (idx: number, field: keyof NetworkEntry, value: string | number) => {
    // If array itself isn't staged as a whole replacement, stage fine-grained pointer; otherwise update staged array.
    if (dirty.isDirty(netPtr)) {
      const next = currentNet.map((item, i) => {
        if (i !== idx) return item;
        const rec = asRecord(item) ?? {};
        return { ...rec, [field]: value };
      });
      replaceArray(next);
    } else {
      const ptr = buildPointer(["Clubs", clubUid, "Network", idx, field]);
      dirty.stageSet(ptr, getByPointer(baseDoc, ptr), value);
    }
  };

  const handleRemove = (idx: number) => {
    const next = currentNet.filter((_, i) => i !== idx);
    replaceArray(next);
  };

  const handleAdd = () => {
    const trimmedName = newName.trim();
    if (!trimmedName) return;
    const entry: NetworkEntry = {
      Nation: newNation,
      Kind: newKind,
      Until: newUntil,
      Opened: 0,
      Paid: 0,
      Name: trimmedName,
      Code: newCode.trim().toLowerCase() || "eng",
      Started: asNumber(getByPointer(baseDoc, buildPointer(["Clubs", clubUid, "GapDay"])), 2026180),
    };
    replaceArray([...currentNet, entry]);
    setNewName("");
    setNewCode("");
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title={`Partner Academies & Scouting Network (${currentNet.length})`}
        description="Edit Nation UID, Name, Code, Kind, expiry year (Until), Opened, Paid, and Started day stamp."
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[#262C38] text-[11px] uppercase tracking-wider text-[#9CA3AF]">
              <tr>
                <th className="px-2 py-2">Nation UID</th>
                <th className="px-2 py-2">Name</th>
                <th className="px-2 py-2">Code</th>
                <th className="px-2 py-2">Kind</th>
                <th className="px-2 py-2">Until</th>
                <th className="px-2 py-2">Opened</th>
                <th className="px-2 py-2">Paid</th>
                <th className="px-2 py-2">Started</th>
                <th className="px-2 py-2 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262C38]/60">
              {currentNet.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-2 py-4 text-center text-[#9CA3AF]">
                    No network entries configured.
                  </td>
                </tr>
              ) : (
                currentNet.map((raw, idx) => {
                  const row = asRecord(raw) ?? {};
                  const fieldVal = (f: keyof NetworkEntry) =>
                    dirty.isDirty(netPtr)
                      ? row[f]
                      : dirty.getEffective(
                          baseDoc,
                          buildPointer(["Clubs", clubUid, "Network", idx, f]),
                        );
                  const started = asNumber(fieldVal("Started"), 0);
                  return (
                    <tr key={idx} className="hover:bg-[#1D222C]/40">
                      <td className="w-24 px-1.5 py-1.5">
                        <NumberInput
                          value={asNumber(fieldVal("Nation"), 0)}
                          ariaLabel={`Network ${idx} Nation`}
                          onChange={(v) => updateRowField(idx, "Nation", v)}
                        />
                      </td>
                      <td className="min-w-32 px-1.5 py-1.5">
                        <TextInput
                          value={asString(fieldVal("Name"), "")}
                          ariaLabel={`Network ${idx} Name`}
                          onChange={(v) => updateRowField(idx, "Name", v ?? "")}
                        />
                      </td>
                      <td className="w-20 px-1.5 py-1.5">
                        <TextInput
                          value={asString(fieldVal("Code"), "")}
                          maxLength={6}
                          ariaLabel={`Network ${idx} Code`}
                          onChange={(v) => updateRowField(idx, "Code", v ?? "")}
                        />
                      </td>
                      <td className="w-20 px-1.5 py-1.5">
                        <NumberInput
                          value={asNumber(fieldVal("Kind"), 0)}
                          ariaLabel={`Network ${idx} Kind`}
                          onChange={(v) => updateRowField(idx, "Kind", v)}
                        />
                      </td>
                      <td className="w-24 px-1.5 py-1.5">
                        <NumberInput
                          value={asNumber(fieldVal("Until"), 2027)}
                          ariaLabel={`Network ${idx} Until`}
                          onChange={(v) => updateRowField(idx, "Until", v)}
                        />
                      </td>
                      <td className="w-24 px-1.5 py-1.5">
                        <NumberInput
                          value={asNumber(fieldVal("Opened"), 0)}
                          ariaLabel={`Network ${idx} Opened`}
                          onChange={(v) => updateRowField(idx, "Opened", v)}
                        />
                      </td>
                      <td className="w-28 px-1.5 py-1.5">
                        <NumberInput
                          value={asNumber(fieldVal("Paid"), 0)}
                          ariaLabel={`Network ${idx} Paid`}
                          onChange={(v) => updateRowField(idx, "Paid", v)}
                        />
                      </td>
                      <td className="w-32 px-1.5 py-1.5">
                        <NumberInput
                          value={started}
                          ariaLabel={`Network ${idx} Started`}
                          onChange={(v) => updateRowField(idx, "Started", v)}
                        />
                        <span className="font-mono-tabular block text-[10px] text-[#9CA3AF]">
                          {formatDayStamp(started)}
                        </span>
                      </td>
                      <td className="px-1.5 py-1.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemove(idx)}
                          className="rounded border border-[#262C38] bg-[#0F1115] p-1.5 text-[#9CA3AF] hover:border-[#B83232]/70 hover:text-[#F2A7A7]"
                          aria-label={`Remove network row ${idx}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Add Partner Country">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] text-[#9CA3AF]">Country Name</label>
            <TextInput
              value={newName}
              placeholder="e.g. Spain"
              ariaLabel="New country name"
              onChange={(v) => setNewName(v ?? "")}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#9CA3AF]">Code</label>
            <TextInput
              value={newCode}
              placeholder="esp"
              maxLength={6}
              ariaLabel="New country code"
              onChange={(v) => setNewCode(v ?? "")}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#9CA3AF]">Nation UID</label>
            <NumberInput value={newNation} ariaLabel="New nation UID" onChange={setNewNation} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#9CA3AF]">Until Year</label>
            <NumberInput value={newUntil} ariaLabel="New until year" onChange={setNewUntil} />
          </div>
          <div className="flex items-end gap-2">
            <div className="w-16">
              <label className="mb-1 block text-[11px] text-[#9CA3AF]">Kind</label>
              <NumberInput value={newKind} ariaLabel="New kind" onChange={setNewKind} />
            </div>
            <button
              type="button"
              onClick={handleAdd}
              disabled={!newName.trim()}
              className="inline-flex h-[30px] flex-1 items-center justify-center gap-1 rounded border border-[#3B6EA5] bg-[#3B6EA5] px-2.5 text-xs font-medium text-[#E5E7EB] hover:bg-[#467CB7] disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
