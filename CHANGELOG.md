# Changelog

All notable changes to `heffem-save-editor` are documented in this file.

## [0.1.0] - 2026-12-24

### Added
- **Lossless Rust Core Engine (Tauri v2):**
  - RFC 6901 `PatchOp` mutation engine (`set`, `remove`, `push`) preserving JSON key order (`preserve_order` + `shift_remove`), unknown future keys, and untouched 64-bit integers.
  - Case-insensitive `fm.exe` process guard refusing writes and restores while Football Manager 27 is running.
  - SHA-256 optimistic concurrency check aborting stale writes before modifying disk.
  - Mandatory timestamped backups under `<HeffemMods>\_editor_backups\` with one-click restore in the UI.
  - Gzipped checkpoint synchronization (`hist-<TAG>\*.json.gz` + `pins.txt`) supporting `LatestAndPinned`, `ActiveDayAndPinned`, and `MainAndBakOnly` modes with exact `mtime` preservation.
  - Career discovery merging `parties.txt` with direct directory scans of `Academy2` and `Direction`.
- **Three-Tier Visual Interface (Windows x64):**
  - **Tier 1 Forms (Basic / Advanced):** Full editors for `Academy2` (Club & Centre, Partner Network, virtualized Kids Grid & Drawer with 40 verified role labels, FMLife Bridge) and `Direction` (Board & Relations, Ownership & Dual Wealth, Buildings & Stadium Works, Staff & Commercial, Partners, Fan Groups & Affiliate Bitmasks).
  - **Tier 2 One-Click Presets:** Staged into the shared `PatchOp` dirty buffer and `old -> new` `DiffModal`, enforcing domain safety invariants (low `Hid[7]` Controversy; `Done = max(0, Months - 1)` keeping `Finished = false`).
  - **Tier 3 Raw Typed JSON Tree:** Virtualized, searchable, lazy-expanded JSON tree with read-only exact-digit 64-bit integer protection and `Log / Derived` + `FM27-Committed` badges.
- **GitHub CI & Automated Windows x64 Release Pipeline:** Automated testing, portable `.exe` / NSIS / MSI packaging, `SHA256SUMS.txt`, and build provenance attestations.
