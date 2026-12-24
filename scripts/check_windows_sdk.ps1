$ErrorActionPreference = "Continue"

Write-Host "=== Windows 10/11 SDK Check ===" -ForegroundColor Cyan
$candidates = @(
    (Join-Path ${env:ProgramFiles(x86)} "Windows Kits\10\Include"),
    "C:\Windows Kits\10\Include",
    "D:\Windows Kits\10\Include",
    "E:\Windows Kits\10\Include"
)

$foundAny = $false
foreach ($dir in $candidates) {
    if (Test-Path -LiteralPath $dir) {
        $vers = Get-ChildItem -LiteralPath $dir -Directory -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name
        if ($vers) {
            Write-Host ("  [OK] {0} -> {1}" -f $dir, ($vers -join ", ")) -ForegroundColor Green
            $foundAny = $true
        }
    }
}

if (-not $foundAny) {
    Write-Host "  [MISSING] No Windows 10/11 SDK Include folder found on C:\, D:\, or E:\." -ForegroundColor Red
    Write-Host "  Fix: Visual Studio Installer -> Modify (VS 2022 Community) -> Individual components -> check latest Windows 11 SDK -> Modify." -ForegroundColor Yellow
    exit 1
}

Write-Host "Toolchain SDK check passed." -ForegroundColor Green
