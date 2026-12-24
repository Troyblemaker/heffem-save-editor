# heffem-save-editor — v1 Specification

## 1. Overview
`heffem-save-editor` is a Windows-only, open-source (MIT) offline visual save editor for two Football Manager 27 mods by Krysler76:
- **Heffem Academy Manager** (`%LOCALAPPDATA%\HeffemMods\Academy2\tag-<HEX>.json`)
- **Heffem Front Office** (`%LOCALAPPDATA%\HeffemMods\Direction\tag-<HEX>.json`)

It runs completely offline while FM27 is closed, applies explicit `PatchOp` mutations losslessly to mod JSONs and gzipped checkpoints with mandatory backups, and stays resilient across mod updates.

## 2. Out of Scope (v1)
- Live RAM editing while FM27 is running (use Regenesis 27 for live FM/youth tweaks).
- Editing FM27 `.fm` save databases directly.
- macOS / Linux packaging (Windows x64 NSIS/MSI + portable `.exe` only for v1).
- `Amicaux` (Friendlies) and `FM27PersonalLife` (FMLife) dedicated tabs (v2 candidates; `LifeRequests[]` and `Life.*` inside `Academy2` are supported in v1).

## 3. Repository & Module Layout
```text
heffem-save-editor/
├── src-tauri/                 # Rust core (Tauri v2)
│   └── src/
│       ├── main.rs
│       ├── lib.rs             # Tauri IPC commands + managed AppState
│       ├── discovery.rs       # HEFFEM_MODS_DIR / %LOCALAPPDATA%\HeffemMods + parties.txt parser
│       ├── guard.rs           # fm.exe running check
│       ├── patcher.rs         # PatchOp lossless serde_json (preserve_order) + SHA-256 check
│       ├── checkpoint.rs      # hist-<HEX>\*.json.gz + pins.txt sync with mtime preservation
│       ├── backup.rs          # Timestamped snapshots + one-click restore
│       └── dates.rs           # YYYYDDD day-stamp and (year*12 + month) helpers
├── src/                       # React + TypeScript + Vite + Tailwind + TanStack Table
│   ├── data/enums.ts          # Typed wrapper around docs/heffem-enums.json
│   ├── state/dirtyStore.ts    # Unified PatchOp dirty buffer shared across Tiers 1, 2, and 3
│   ├── components/
│   │   ├── CareerPicker.tsx   # Lists careers from parties.txt + directory scan
│   │   ├── SafetyBanner.tsx   # Active folder (SANDBOX vs LIVE), fm.exe status, backup trigger
│   │   ├── DiffModal.tsx      # Pre-save old -> new table + checkpoint sync selector
│   │   ├── BackupPanel.tsx    # Browse & restore timestamped backups
│   │   └── JsonTreeEditor.tsx # Tier 3 collapsible typed tree for every key
│   ├── features/
│   │   ├── academy/           # Academy2 Tier 1 tabs + Basic/Advanced Kid Drawer + Tier 2 Presets
│   │   └── direction/         # Direction Tier 1 tabs + Basic/Advanced toggles + Tier 2 Presets
│   └── App.tsx
├── docs/
│   ├── SPEC.md
│   └── heffem-enums.json
├── fixtures/
│   ├── synthetic/             # Anonymized minimal fixtures committed for cargo test
│   └── sandbox/               # Git-ignored local copy of real saves for manual testing
└── scripts/
```

## 4. Tauri IPC Command Contract
All write commands take explicit `PatchOp` arrays rather than full JSON documents so JavaScript floating-point parsing can never corrupt untouched `i64` fields or drop unknown keys.

| Command | Input | Output | Guards / Behavior |
| --- | --- | --- | --- |
| `get_active_root` | none | `{ path, is_sandbox, exists }` | Resolves UI override -> `HEFFEM_MODS_DIR` -> `%LOCALAPPDATA%\HeffemMods` |
| `set_active_root` | `{ path }` | `{ path, is_sandbox, exists }` | Validates directory exists; updates managed app state |
| `check_fm_running` | none | `{ running: bool, pids: u32[] }` | Case-insensitive `fm.exe` scan |
| `discover_careers` | none | `CareerSummary[]` | Merges `parties.txt` with `Academy2\tag-*.json` and `Direction\tag-*.json` scan |
| `load_save` | `{ mod_kind, tag }` | `{ sha256, raw_json, pinned_seqs, latest_seq, checkpoints_count, schema_warnings }` | Read-only load; warns if `Version` differs from expected (`Academy2: 2`, `Direction: 1`) |
| `preview_patches` | `{ mod_kind, tag, expected_sha256, ops, sync_mode }` | `{ diffs: FieldDiff[], target_files: string[], warnings: string[] }` | Dry-run against on-disk JSON without modifying disk |
| `apply_patches` | `{ mod_kind, tag, expected_sha256, ops, sync_mode }` | `{ backup_id, new_sha256, patched_files: string[], diffs: FieldDiff[], warnings: string[] }` | Enforces `!fm.exe`, SHA-256 match, mandatory backup, atomic write, checkpoint sync + mtime preservation |
| `list_backups` | `{ tag?: string }` | `BackupEntry[]` | Reads `<root>\_editor_backups\*\manifest.json` |
| `restore_backup` | `{ backup_id }` | `{ restored_files: string[] }` | Enforces `!fm.exe`, restores `.json`, `.json.bak`, and `hist-<TAG>\` |

```ts
export type ModKind = "Academy2" | "Direction";
export type SyncMode = "LatestAndPinned" | "ActiveDayAndPinned" | "MainAndBakOnly";

export interface PatchOp {
  pointer: string; // RFC 6901 JSON Pointer, e.g. "/Clubs/5103842/Prestige"
  op: "set" | "remove" | "push";
  value?: unknown;
}
```

## 5. Three-Tier Editable Surface

### Tier 1 — Detailed Per-Field Forms (with **Basic / Advanced** toggle)
Every editable control stages changes into the shared `dirtyOps` buffer and displays modified indicators until committed.

#### A. Heffem Academy (`Academy2`)
1. **Club & Centre Tab**
   - *Basic:* `AcademyName` (max 40 chars), `Prestige` (`0.0–1.0`), `Lift`, `Poles[0..4]` (5 unit dropdowns `0–4`), `NfjEff`, `NfjRaw`, `ProgMax`, `Works`, `WorksDone`, `Used`, `Watched`, `Opt.Talent`, `Opt.Recruit`, `Opt.Country`, `Opt.Notify`, `Opt.Pin`.
   - *Advanced:* `Style`, `Lines[0..7]`, `NfjGiven`, `Scale[]`, `Needs[]`, `Done[]`, `Flags.*`, `PrestigeSet`, `SetupTop`, `IntakeDay`, `UnpaidFixed`.
2. **Network Tab**
   - Edit existing `Network[]` rows (`Nation`, `Name`, `Code`, `Kind`, `Until`, `Opened`, `Paid`, `Started`), remove rows, or add a country entry.
3. **Kids Grid & Detail Drawer** (TanStack Table supporting 178+ rows)
   - *Filters:* Search name, `State` (`0` Scouted, `1` Academy, `2` Left, `3` Promoted, `4` Refused), birth year (`Born`), `Rare` toggle, Coach's Child toggle (`Src == -3` / `LifeId != null`), Position (`Pos`).
   - *Drawer — Basic:* `First`, `Last`, `Born`, `BirthDay`, `Nat`/`NationUid`/`Code`, `Nat2`/`NationUid2`/`Code2`, `Pos`, `Role`, `Foot`, `Height`, `Pers`, `Talent` (`0.0–1.0`), `Bloom`, `Know` (`0.0–1.0`), `Morale` (`0–100`), `Det` (`1–20`), `Lead` (`1–20`), `Rare`, `Captain`, `Mentor`, `Program`, `State`, `Interest`, `Strikes`, `Hid[0..7]` (with amber caution highlight on `Hid[7]` Controversy).
   - *Drawer — Advanced:* `Make`, `Spec[0..7]`, `Weak[]` (multi-select from `Attr 0..53`), `Hid0[0..7]`, `Worked[]`, `TraitOff[]`, `Lift`, `Pull`, `Family`, `Agent`, `Ethnic`, `SkinTone`, `Abroad`, `Resident`, `Out`, `TrialPos`, `Src`, `CoachId`, `LifeId`, `Relation`, `Sibling`, `Legacy`, `Kin`, `Memo`, `PlayerId` (FM27-committed warning badge if `> 0`).
4. **Families & FMLife Bridge Tab**
   - Edit `Life.RandomCoachChildren` (`auto` / `on` / `off`), `Life.AcceptRequests` (boolean), inspect `LifeRequests[]` linked to `KidId` with warning before mutating `LifeId`/`KidId`.

#### B. Heffem Front Office (`Direction`)
1. **Board, Relations & Options Tab**
   - *Basic:* `Trust`, `City`, `Region`, `Fans`, `Federation`, `Comfort`, `Atmosphere`, `InCrisis`, `Opt.Prices` (`50–200%`), `Opt.SatLoanMax`, module toggles (`MFinances`, `MStadium`, `MPartners`, `MFans`, `MClub`, `MFacilities`, `HideNativeRequest`, `Events`, `National`, `Writes`).
   - *Advanced:* `ChairAttrs[0..3]`, `BoardAttrs[0..3]`, `CrowdBase`, `CrowdWrote`, `CrowdLift`, `BaseMatchPrice`, `BaseSeasonPrice`, `NextMatchPrice`, `LastChairStatus`, `LastChairSelling`, `RequestSeason{}`, `GestureSeason{}`.
2. **Ownership, Wealth & Safety Tab**
   - *Basic:* Primary `Coaches.<id>.Wealth`, `Coaches.<id>.Rate`, `Shares`, `KeepShares`, `MadeUnsackable`, `President`, `SociosDeclared`, `Members`, `StockShares`.
   - *Advanced:* `Clubs.<id>.CoachWealth`, `UnsackableBy`, `GuardUntil`, `GuardBy`, `SharesSeason`, `SharesThisSeason`, `SharesPaid`, `MemberFee`, `Listed`, `Sentiment`, `WealthStarted`, `WealthFromCareer`.
3. **Buildings, Facilities & Stadium Works Tab**
   - *Basic:* `Buildings[]` (10 verified building slugs: `Level`, `Building`, `Months`, `Done`, `Cost`), `Upgrades[]` (`Facility`, `From`, `Steps`, `Months`, `Done`, `Cost`, `Paid`, `Risk`, `Finished`), `StadiumWorks[]` (`Kind`, `Stand`, `Months`, `Done`, `Cost`, `Paid`), `StandAges[0..7]`, `StandClosedUntil[0..7]`.
   - *Advanced:* `StandsInsured`, `InjuryInsured`, `Maintenance`, `MaintenancePaid`, `StadiumName`, `HomeStadiumName`, `HomeStadiumCap` (FM27-committed warning), `Upgrades[].Setbacks`, `Upgrades[].Insured`.
4. **Staff, Foundation & Commercial Tab**
   - *Basic:* `Staff[0..5]` (6 verified director roles, `0–5`), `StaffPay[0..5]`, `StaffName[0..5]`, `Foundation`, `FoundationPrograms[]` (`Key`, `Level`, `Impact`), `DigitalTeam` (`0–2`), `SocialBoost`, `PlatformBoost.*` (6 platforms), `Stores.*` (`city`, `online`, `station`, `mall`).
   - *Advanced:* `StaffProfile[0..5]`, `StaffSince[0..5]`, `LocalAids[]` (`En`, `Monthly`, `Left`), `FoundationSpent`, `FoundationFund`, `ContentLine`, `ContentPlan[]`, `CampaignsDone{}`.
5. **Partners, Fan Groups & Affiliates Tab**
   - *Basic:* `Partners{}` (showing `DealNames[key]` + `Type #N`: `Satisfaction`, `GoalBonus`, `Met`, `Missed`), `FanGroups[]` (`Name`, `Mood`, `Size`, `Influence`, `Radical`, `Charter`, `SelfSteward`, `Travel`, `Promises[]`), `ParentRelation{}`, `AffiliateSat{}`.
   - *Advanced:* `DefinitiveLinks{}` (checkbox bitmask from `affiliations_bitmask`), `ModAffiliates[]`, `AffRefused[]`, `ParentAskSeason`, `Refusals[]`, `FanLevers[]`.

### Tier 2 — One-Click Presets
All presets stage `PatchOp` entries into `dirtyOps` (never bypass `DiffModal`):
- **Academy2 Presets:**
  - *Max Centre & Prestige:* `Poles = [4,4,4,4,4]`, `Prestige = 1.0`, `Works = 0`, `WorksDone = 0`.
  - *Reset Monthly Scouting Counters:* `Used = 0`, `Watched = 0`.
  - *Extend All Partner Academies +5 Years:* adds `5` to each `Network[].Until`.
  - *Unlock All Scouted Knowledge:* sets `Know = 1.0` on all `State == 0` kids.
  - *Max Selected Kid:* `Talent = 0.999`, `Det = 20`, `Lead = 20`, `Morale = 95`, `Know = 1.0`, `Hid[0..6] = 18.0`, **`Hid[7] = 2.0` (low Controversy)**, clears `Weak = []` and `Strikes = 0`.
- **Direction Presets:**
  - *Max All Relations:* `City/Trust/Fans/Region/Federation = 100`, `Comfort = 100`, `Atmosphere = 100`, `InCrisis = false`.
  - *Complete Active Works Next Month:* sets `Done = max(0, Months - 1)` on active `Upgrades[]` (`!Finished`), `StadiumWorks[]` (`!Finished`), and `Buildings[]` (`Building > 0`), keeping `Finished = false`.
  - *Reopen Closed Stands & Zero Age:* `StandAges = [0..0]`, `StandClosedUntil = [0..0]`.
  - *Max Directors & Digital:* `Staff = [5,5,5,5,5,5]`, `DigitalTeam = 2`, `SocialBoost = 100`, all `PlatformBoost = 30`.
  - *Max Partners, Fans & Affiliates:* all `Partners[].Satisfaction = 100`, all `FanGroups[].Mood = 100` & `Radical = 0`, all `ParentRelation` & `AffiliateSat = 100`.
  - *Reset Request & Gesture Cooldowns:* decrements current-season entries in `RequestSeason{}`, `GestureSeason{}`, `ParentAskSeason`, and clears `AffRefused = []`.

### Tier 3 — Raw Typed JSON Tree Editor
- Available for both `Academy2` and `Direction`.
- Renders every key in the JSON with exact type preservation (`string`, `int`/`float`, `bool`, `null`, `array`, `object`), search filter, inline edit, add/delete array element or object key, and a `Log / Derived` caution badge on historical/cached keys.

## 6. Milestones & Verification Gates
- **M0 — Local Preflight & Role Labels:** Run `scripts/check_windows_sdk.ps1` and optionally `scripts/extract_roles_4_to_39.ps1` to populate `roles` `4..39` in `docs/heffem-enums.json`.
- **M1 — Scaffold:** Initialize Tauri v2 + React/TS/Vite + Tailwind + TanStack Table with stubbed IPC commands. **Gate:** `cargo check` and `pnpm build` exit 0.
- **M2 — Rust Core Engine:** Implement `discovery.rs`, `guard.rs`, `patcher.rs`, `checkpoint.rs`, `backup.rs`, `dates.rs`, and all 9 Tauri IPC commands. **Gate:** `cargo test` passes 100% against `fixtures/synthetic/` (all 8 test suites green).
- **M3 — Visual UI (Tier 1 + Tier 2 + Diff Modal + Restore):** Implement CareerPicker, SafetyBanner, Academy2 & Direction editors with Basic/Advanced toggles, presets, DiffModal, and BackupPanel. **Gate:** `pnpm build` exits 0 + manual smoke test against `fixtures/sandbox/` via `HEFFEM_MODS_DIR`.
- **M4 — Tier 3 Raw Tree + Release Packaging:** Implement `JsonTreeEditor.tsx`, polish `README.md` (with SmartScreen disclaimer & non-affiliation notice), and verify `pnpm tauri build` produces working Windows x64 installer + portable `.exe`.

## 7. Public Release Hygiene
- License: **MIT** (`LICENSE`).
- Disclaimer in `README.md`: Unofficial third-party offline save editor; unrelated to Sports Interactive, SEGA, or Krysler76.
- Explicitly note SmartScreen warnings on unsigned GitHub Release binaries and include build-from-source commands.
- Zero real saves, zero DLLs, zero extracted game artwork in git history.
