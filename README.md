# heffem-save-editor

Unofficial Windows x64 offline visual save editor for Football Manager 27's **Heffem Academy Manager** (`Academy2`) and **Heffem Front Office** (`Direction`) mods by Krysler76.

> **Disclaimer:** This project is an independent, unofficial third-party tool released under the MIT license. It is not affiliated with, endorsed by, or connected to Sports Interactive, SEGA, or Krysler76. It modifies external mod JSON files offline while FM27 is closed and never alters FM27 `.fm` databases or live game memory.

## Features — Three-Tier Editable Surface
1. **Tier 1 — Detailed Per-Field Forms (Basic / Advanced Toggle)**
   - **Heffem Academy (`Academy2`):** Club & Centre (`AcademyName`, `Prestige`, `Poles[0..4]`, scouting counters, `Opt.*`, `Lines`, `Flags`), Partner Network (`Network[]` edit/add/remove), virtualized Kids Grid (178+ rows with search/filters + slide-over Basic/Advanced Kid Drawer with all 40 verified roles, `Hid[0..7]` Controversy caution highlight, `Weak[]` 54-attribute selector, and `FM27-Committed` badges), and Families / FMLife Bridge (`Life.*`, `LifeRequests[]`).
   - **Heffem Front Office (`Direction`):** Board, Relations & Options, Ownership & Dual Wealth (`Coaches.<id>.Wealth` primary + `Clubs.<id>.CoachWealth` legacy, share threshold tiers), Buildings, Facility Upgrades & Stadium Works (`FM27-Committed` warnings), Executive Directors, Foundation & Commercial, and Partners, Fan Groups & Affiliate Bitmasks (`DefinitiveLinks{}`).
2. **Tier 2 — One-Click Presets**
   - All presets stage explicit `PatchOp` mutations into the shared dirty buffer and open the `old -> new` diff preview modal (never writing silently).
   - Enforces domain safety invariants: **Max Selected Kid** keeps `Hid[7]` (Controversy) low (`2.0`); **Complete Active Works Next Month** sets `Done = max(0, Months - 1)` while preserving `Finished = false` so Heffem triggers its FM27 completion hooks cleanly.
3. **Tier 3 — Raw Typed JSON Tree Editor**
   - Virtualized, searchable, lazy-expanded tree covering every remaining key in `Academy2` and `Direction`.
   - Protects 64-bit integers outside JS safe integer range as read-only exact-digit tokens and flags historical/cached keys with `Log / Derived` badges.

## Safety Architecture
- **Process Guard:** Refuses writes and restores while `fm.exe` is running.
- **Lossless Patch-Op Engine:** React never round-trips the full JSON document through JavaScript; Rust applies explicit RFC 6901 `PatchOp` mutations onto on-disk `serde_json::Value` (`preserve_order` + `shift_remove`), preserving untouched `i64` values, key ordering, and unknown future keys.
- **Optimistic Concurrency Check:** Verifies the load-time SHA-256 hash before creating backups or writing.
- **Mandatory Backups & One-Click Restore:** Snapshots `tag-<HEX>.json`, `.json.bak`, and `hist-<HEX>\` (preserving checkpoint mtimes) into `<HeffemMods>\_editor_backups\` before every apply.
- **Checkpoint Sync:** Updates `tag-<HEX>.json`, `.json.bak`, and target `hist-<HEX>\*.json.gz` checkpoints (default: highest-seq + highest-seq pinned in `pins.txt`), preserving original `.json.gz` modification times.

## Tech Stack
- **Shell & Core:** Tauri v2 + Rust (`serde_json` `preserve_order`, `flate2`, `filetime`, `sha2`, `sysinfo`, `chrono`)
- **Frontend:** React + TypeScript (`strict: true`) + Vite + Tailwind CSS + TanStack Table + TanStack Virtual
- **Target:** Windows x64 (NSIS installer, MSI installer, and portable `.exe`)
- **License:** MIT ([LICENSE](LICENSE))

## Build From Source (Windows x64)
Prerequisites: Node.js 20+, pnpm, Rust (`x86_64-pc-windows-msvc`), Visual Studio 2022 C++ Build Tools, and Windows 10/11 SDK.

```powershell
# 1. Verify Windows SDK
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\check_windows_sdk.ps1

# 2. Install frontend dependencies
pnpm install

# 3. Run Rust engine test suite (8 synthetic suites in TempDir — never touches live saves)
cargo test --manifest-path .\src-tauri\Cargo.toml

# 4. Build frontend & Windows x64 release bundles (NSIS, MSI, portable .exe)
pnpm build
pnpm tauri build
```

Release outputs:
- Portable executable: `src-tauri\target\release\heffem-save-editor.exe`
- Windows installers: `src-tauri\target\release\bundle\nsis\` and `src-tauri\target\release\bundle\msi\`

## Safe Local Development (Sandbox Mode)
Debug builds default to `HEFFEM_MODS_DIR` or `fixtures/sandbox/` and never auto-open `%LOCALAPPDATA%\HeffemMods`. To copy a single career into the git-ignored sandbox (with FM27 closed):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\copy_test_fixture.ps1 -Tag "<YOUR-TAG>"
$env:HEFFEM_MODS_DIR = (Resolve-Path .\fixtures\sandbox).Path
pnpm tauri dev
```

## Windows SmartScreen Notice
Unsigned Windows executables downloaded from GitHub Releases will trigger a **Windows Defender SmartScreen** prompt ("Windows protected your PC"). Verify the SHA-256 checksum published with each release, or build directly from source using the commands above.

## Repository Hygiene
- `fixtures/sandbox/` and `_editor_backups/` are git-ignored so personal saves, manager IDs, and FMLife tokens are never committed.
- `fixtures/synthetic/` contains anonymized minimal fixtures exclusively for `cargo test`.
- Never commit `.fm` saves, mod `.dll` binaries, real `.json.gz` checkpoints, or extracted game artwork.
