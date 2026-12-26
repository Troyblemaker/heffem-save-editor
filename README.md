# heffem-save-editor

[![CI](https://github.com/Troyblemaker/heffem-save-editor/actions/workflows/ci.yml/badge.svg)](https://github.com/Troyblemaker/heffem-save-editor/actions/workflows/ci.yml)
[![Latest Release](https://img.shields.io/github/v/release/Troyblemaker/heffem-save-editor?label=release)](https://github.com/Troyblemaker/heffem-save-editor/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Platform: Windows x64](https://img.shields.io/badge/platform-Windows%20x64-0078D6.svg)

Offline Windows x64 visual save editor for Football Manager 27's **Heffem Academy Manager** (`Academy2`) and **Heffem Front Office** (`Direction`) mods by Krysler76.

> **Disclaimer:** Unofficial, open-source (MIT) third-party tool. Not affiliated with Sports Interactive, SEGA, or Krysler76. Modifies Heffem mod JSON save files offline while Football Manager 27 is closed and does not alter `.fm` save databases or live game memory.

## Features (v1.0.0)

### Tactical Pitch & Chalk Interface
- Dark, zero-blue-tint **Tactical Pitch & Chalk** theme with high-contrast ochre, turf, and terracotta accents paired with IBM Plex Sans / Mono typography.
- Streamlined workspace chrome featuring a custom logo and iconography, unified top header bar, slim left section rail, and compact bottom status bar reporting sandbox/live root mode, `fm.exe` status, and dirty patch counts.

### Three-Tier Editing Surface
- **Tier 1 — Detailed Per-Field Forms (Basic / Advanced):** Typed inputs, plain-English labels and tooltips, sliders, checkboxes, and array editors for `Academy2` (Club & Centre, Partner Network, searchable/filterable Kids Grid & Drawer, Families & FMLife Bridge) and `Direction` (Board & Relations, Ownership & Wealth, Buildings & Stadium Works, Staff & Commercial, Partners, Fan Groups & Affiliate Bitmasks).
- **Tier 2 — One-Click Presets:** Batch macros (e.g., max centre, max selected kid with low Controversy, complete active works next month without skipping FM27 hooks) staged through the shared dirty `PatchOp` queue and pre-save `old -> new` diff preview.
- **Tier 3 — Raw Typed JSON Tree:** Virtualized, collapsible tree exposing every remaining key in both mod files (logs, caches, and future mod keys), marked with caution badges where values are derived or FM27-committed, while protecting 64-bit integers.

## Safety Guarantees

- **Process Guard:** Refuses writes and restores while `fm.exe` is running.
- **Lossless Patch-Op Engine:** Sends ordered RFC 6901 `PatchOp` mutations (`set`, `remove`, `push`) from the UI to Rust rather than round-tripping full documents through JavaScript, preserving key order, unknown keys, and untouched 64-bit integers beyond `2^53 - 1`.
- **Optimistic Concurrency Check:** Verifies the SHA-256 hash of `tag-<HEX>.json` loaded at session start before applying patches so external changes are never silently overwritten.
- **Mandatory Backups & Restore:** Creates timestamped snapshots of `tag-<HEX>.json`, `tag-<HEX>.json.bak`, and `hist-<HEX>\` under `<HeffemMods>\_editor_backups\` before every apply, with one-click restore in the UI.
- **Checkpoint Sync & Atomic Writes:** Re-parses serialized JSON before atomic `.tmp` + rename replacement and syncs `tag-<HEX>.json`, `tag-<HEX>.json.bak`, and target `hist-<HEX>\*.json.gz` snapshots (default: highest-seq + highest-seq pinned in `pins.txt`) while preserving original modification times.
- **Optional, Offline-Safe Update Check:** Performs a read-only check against the public GitHub Releases API (zero telemetry, zero cookies, 5-second timeout) to surface a dismissible update banner when a newer release is available. Fails silently when offline and can be toggled off in **Settings** for strict offline mode, alongside a manual **Check Now** button and scoped **GitHub Releases** link.

## Installation

### Option 1: Prebuilt Windows x64 Release
1. Download the latest `v1.0.0` installer from [GitHub Releases](https://github.com/Troyblemaker/heffem-save-editor/releases):
   - **NSIS Installer:** `Heffem Save Editor_1.0.0_x64-setup.exe`
   - **MSI Installer:** `Heffem Save Editor_1.0.0_x64_en-US.msi`
2. Close Football Manager 27 (`fm.exe`) before running the editor or applying changes.

> **Windows SmartScreen Notice:** Prebuilt installers downloaded from GitHub Releases are unsigned and may trigger a Windows Defender SmartScreen warning. Click **More info -> Run anyway** only if you trust the release source, or build from source below.

### Option 2: Build From Source (Windows x64)

**Prerequisites:**
- [Node.js](https://nodejs.org/) 22+ and [pnpm](https://pnpm.io/) 10+
- [Rust](https://www.rust-lang.org/tools/install) stable (`x86_64-pc-windows-msvc`)
- Visual Studio 2022 Build Tools (Desktop development with C++) and Windows 10/11 SDK

```powershell
git clone https://github.com/Troyblemaker/heffem-save-editor.git
cd heffem-save-editor
pnpm install --frozen-lockfile
pnpm build
cargo test --manifest-path src-tauri/Cargo.toml
pnpm tauri build
```

Built outputs are written to:
- NSIS installer: `src-tauri\target\release\bundle\nsis\`
- MSI installer: `src-tauri\target\release\bundle\msi\`
- Local portable executable: `src-tauri\target\release\heffem-save-editor.exe`

## License

[MIT](LICENSE)
