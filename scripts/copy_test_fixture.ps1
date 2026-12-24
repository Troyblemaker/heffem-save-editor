param(
    [Parameter(Mandatory = $true)]
    [string]$Tag,
    [string]$SourceDir = "",
    [string]$DestDir   = ""
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($SourceDir)) {
    $SourceDir = Join-Path ([Environment]::GetFolderPath("LocalApplicationData")) "HeffemMods"
}
if ([string]::IsNullOrWhiteSpace($DestDir)) {
    $DestDir = Join-Path (Split-Path -Parent $PSScriptRoot) "fixtures\sandbox"
}

$fmProc = Get-Process -Name "fm" -ErrorAction SilentlyContinue
if ($fmProc) {
    Write-Error "Close Football Manager 27 (fm.exe) before copying live HeffemMods files."
    exit 1
}

if (-not (Test-Path -LiteralPath $SourceDir)) {
    Write-Error "Source HeffemMods directory not found: $SourceDir"
    exit 1
}

New-Item -ItemType Directory -Path $DestDir -Force | Out-Null

$partiesSrc = Join-Path $SourceDir "parties.txt"
if (Test-Path -LiteralPath $partiesSrc) {
    Copy-Item -LiteralPath $partiesSrc -Destination (Join-Path $DestDir "parties.txt") -Force
    Write-Host "Copied parties.txt" -ForegroundColor Green
}

foreach ($modDir in @("Academy2", "Direction")) {
    $srcMod = Join-Path $SourceDir $modDir
    $dstMod = Join-Path $DestDir $modDir
    $srcJson = Join-Path $srcMod "tag-$Tag.json"
    $srcBak  = Join-Path $srcMod "tag-$Tag.json.bak"
    $srcHist = Join-Path $srcMod "hist-$Tag"

    if (Test-Path -LiteralPath $srcJson) {
        New-Item -ItemType Directory -Path $dstMod -Force | Out-Null
        Copy-Item -LiteralPath $srcJson -Destination (Join-Path $dstMod "tag-$Tag.json") -Force
        Write-Host "Copied $modDir\tag-$Tag.json" -ForegroundColor Cyan
    }
    if (Test-Path -LiteralPath $srcBak) {
        Copy-Item -LiteralPath $srcBak -Destination (Join-Path $dstMod "tag-$Tag.json.bak") -Force
    }
    if (Test-Path -LiteralPath $srcHist) {
        $dstHist = Join-Path $dstMod "hist-$Tag"
        if (Test-Path -LiteralPath $dstHist) {
            Remove-Item -LiteralPath $dstHist -Recurse -Force
        }
        Copy-Item -LiteralPath $srcHist -Destination $dstHist -Recurse -Force
        Write-Host "Copied $modDir\hist-$Tag\" -ForegroundColor Cyan
    }
}

Write-Host ("Sandbox ready at: {0}" -f $DestDir) -ForegroundColor Green
