# heffem-save-editor

[![CI](https://github.com/Troyblemaker/heffem-save-editor/actions/workflows/ci.yml/badge.svg)](https://github.com/Troyblemaker/heffem-save-editor/actions/workflows/ci.yml)
[![Latest Release](https://img.shields.io/github/v/release/Troyblemaker/heffem-save-editor?label=release)](https://github.com/Troyblemaker/heffem-save-editor/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Platform: Windows x64](https://img.shields.io/badge/platform-Windows%20x64-0078D6.svg)

Offline Windows x64 visual save editor for Football Manager 27's **Heffem Academy Manager** (`Academy2`) and **Heffem Front Office** (`Direction`) mods by Krysler76.

> **Disclaimer:** Unofficial, open-source (MIT) third-party tool. Not affiliated with Sports Interactive, SEGA, or Krysler76. Modifies Heffem mod JSON save files offline while FM27 is closed and does not alter `.fm` save databases or live game memory.

## Description

`heffem-save-editor` provides a three-tier editing interface with built-in save protection:

- **Detailed Forms (Basic / Advanced):** Structured controls for `Academy2` (Club & Centre, Partner Network, searchable/filterable Kids Grid & Drawer, FMLife Bridge) and `Direction` (Board & Relations, Ownership & Wealth, Buildings & Stadium Works, Staff & Commercial, Partners, Fan Groups & Affiliate Bitmasks).
- **One-Click Presets:** Batch actions (e.g., max centre, max selected kid with low Controversy, complete active works next month without skipping FM27 hooks) staged into a pre-save `old -> new` diff preview.
- **Raw Typed JSON Tree:** Virtualized tree editor exposing every remaining key in both mod files while keeping 64-bit integers and unknown future keys intact.
- **Safety Safeguards:** Refuses writes while `fm.exe` is running, verifies SHA-256 before applying, creates timestamped backups with one-click restore under `_editor_backups/`, and syncs `.json`, `.json.bak`, and `.json.gz` checkpoints while preserving original modification times.

## Installation

### Option 1: Prebuilt Windows x64 Release
1. Download the latest release from [GitHub Releases](https://github.com/Troyblemaker/heffem-save-editor/releases):
   - **Installer:** `Heffem Save Editor_<version>_x64-setup.exe` (NSIS) or `Heffem Save Editor_<version>_x64_en-US.msi` (MSI)
   - **Portable:** `heffem-save-editor.exe` (no installation required)
2. Close Football Manager 27 (`fm.exe`) before running the editor.

> **Windows SmartScreen Note:** Unsigned executables downloaded from GitHub Releases may trigger a Windows Defender SmartScreen warning. Click **More info -> Run anyway** after verifying the release SHA-256 checksum, or build from source below.

### Option 2: Build From Source (Windows x64)

**Prerequisites:**
- [Node.js](https://nodejs.org/) 20+ and [pnpm](https://pnpm.io/)
- [Rust](https://www.rust-lang.org/tools/install) (`x86_64-pc-windows-msvc`)
- Visual Studio 2022 Build Tools (Desktop development with C++) and Windows 10/11 SDK

```powershell
git clone https://github.com/Troyblemaker/heffem-save-editor.git
cd heffem-save-editor
pnpm install
pnpm tauri build
```

Built binaries are written to:
- Portable `.exe`: `src-tauri\target\release\heffem-save-editor.exe`
- Installers: `src-tauri\target\release\bundle\nsis\` and `src-tauri\target\release\bundle\msi\`

## License

[MIT](LICENSE)
