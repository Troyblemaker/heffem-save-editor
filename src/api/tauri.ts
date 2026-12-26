import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import { RELEASES_URL } from "@/config/release";
import type {
  ApplyPatchesParams,
  ApplyPatchesResponse,
  BackupEntry,
  CareerSummary,
  FmStatus,
  LoadSaveResponse,
  ModKind,
  PreviewPatchesParams,
  PreviewPatchesResponse,
  RestoreBackupResponse,
  RootInfo,
} from "@/types/ipc";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function getActiveRoot(): Promise<RootInfo> {
  return invoke<RootInfo>("get_active_root");
}

export async function setActiveRoot(path: string): Promise<RootInfo> {
  return invoke<RootInfo>("set_active_root", { path });
}

export async function checkFmRunning(): Promise<FmStatus> {
  return invoke<FmStatus>("check_fm_running");
}

export async function discoverCareers(): Promise<CareerSummary[]> {
  return invoke<CareerSummary[]>("discover_careers");
}

export async function loadSave(mod_kind: ModKind, tag: string): Promise<LoadSaveResponse> {
  return invoke<LoadSaveResponse>("load_save", { mod_kind, tag });
}

export async function previewPatches(params: PreviewPatchesParams): Promise<PreviewPatchesResponse> {
  return invoke<PreviewPatchesResponse>("preview_patches", {
    mod_kind: params.mod_kind,
    tag: params.tag,
    expected_sha256: params.expected_sha256,
    ops: params.ops,
    sync_mode: params.sync_mode,
  });
}

export async function applyPatches(params: ApplyPatchesParams): Promise<ApplyPatchesResponse> {
  return invoke<ApplyPatchesResponse>("apply_patches", {
    mod_kind: params.mod_kind,
    tag: params.tag,
    expected_sha256: params.expected_sha256,
    ops: params.ops,
    sync_mode: params.sync_mode,
  });
}

export async function listBackups(tag?: string): Promise<BackupEntry[]> {
  return invoke<BackupEntry[]>("list_backups", { tag: tag ?? null });
}

export async function restoreBackup(backup_id: string): Promise<RestoreBackupResponse> {
  return invoke<RestoreBackupResponse>("restore_backup", { backup_id });
}

export async function pickHeffemFolder(): Promise<string | null> {
  const selected = await open({
    directory: true,
    multiple: false,
    title: "Select HeffemMods Folder",
  });
  return typeof selected === "string" ? selected : null;
}

export async function openExternalReleaseUrl(url: string): Promise<void> {
  const trimmed = url.trim();
  const safeUrl =
    trimmed === RELEASES_URL || trimmed.startsWith(`${RELEASES_URL}/`)
      ? trimmed
      : RELEASES_URL;
  if (isTauriRuntime()) {
    await openUrl(safeUrl);
    return;
  }
  window.open(safeUrl, "_blank", "noopener,noreferrer");
}
