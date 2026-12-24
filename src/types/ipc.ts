export type ModKind = "Academy2" | "Direction";

export type SyncMode = "LatestAndPinned" | "ActiveDayAndPinned" | "MainAndBakOnly";

export type PatchOpKind = "set" | "remove" | "push";

export interface PatchOp {
  pointer: string;
  op: PatchOpKind;
  value?: unknown;
}

export interface RootInfo {
  path: string;
  is_sandbox: boolean;
  exists: boolean;
}

export interface FmStatus {
  running: boolean;
  pids: number[];
}

export interface CareerSummary {
  tag: string;
  hash: string | null;
  created_at: string | null;
  has_academy: boolean;
  has_direction: boolean;
  has_amicaux: boolean;
  club_name: string | null;
  latest_day_stamp: number | null;
}

export interface LoadSaveResponse {
  sha256: string;
  raw_json: string;
  pinned_seqs: number[];
  latest_seq: number | null;
  checkpoints_count: number;
  schema_warnings: string[];
}

export interface FieldDiff {
  pointer: string;
  op: PatchOpKind;
  old_value: unknown;
  new_value: unknown;
}

export interface PreviewPatchesParams {
  mod_kind: ModKind;
  tag: string;
  expected_sha256: string;
  ops: PatchOp[];
  sync_mode: SyncMode;
}

export interface PreviewPatchesResponse {
  diffs: FieldDiff[];
  target_files: string[];
  warnings: string[];
}

export interface ApplyPatchesParams {
  mod_kind: ModKind;
  tag: string;
  expected_sha256: string;
  ops: PatchOp[];
  sync_mode: SyncMode;
}

export interface ApplyPatchesResponse {
  backup_id: string;
  new_sha256: string;
  patched_files: string[];
  diffs: FieldDiff[];
  warnings: string[];
}

export interface BackupEntry {
  backup_id: string;
  mod_kind: ModKind;
  tag: string;
  created_at: string;
  diff_count: number;
  path: string;
}

export interface RestoreBackupResponse {
  restored_files: string[];
}

export interface EditorErrorPayload {
  kind: string;
  message: string;
  details?: Record<string, unknown>;
}
