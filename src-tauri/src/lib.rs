use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde_json::Value;
use tauri::State;

use crate::error::EditorError;
use crate::models::{
    ApplyPatchesResponse, BackupEntry, CareerSummary, FmStatus, LoadSaveResponse, ModKind, PatchOp,
    PreviewPatchesResponse, RestoreBackupResponse, RootInfo, SyncMode,
};

pub mod backup;
pub mod checkpoint;
pub mod dates;
pub mod discovery;
pub mod error;
pub mod guard;
pub mod models;
pub mod patcher;

#[derive(Default)]
pub struct AppState {
    pub root_override: Mutex<Option<PathBuf>>,
}

fn current_override(state: &State<'_, AppState>) -> Result<Option<PathBuf>, EditorError> {
    let guard = state
        .root_override
        .lock()
        .map_err(|_| EditorError::InvalidRoot("Failed to lock app state".to_string()))?;
    Ok(guard.clone())
}

fn mod_paths(root: &Path, mod_kind: ModKind, tag: &str) -> (PathBuf, PathBuf, PathBuf) {
    let mod_dir = root.join(mod_kind.dir_name());
    let main_file = mod_dir.join(format!("tag-{tag}.json"));
    let bak_file = mod_dir.join(format!("tag-{tag}.json.bak"));
    let hist_dir = mod_dir.join(format!("hist-{tag}"));
    (main_file, bak_file, hist_dir)
}

fn extract_active_day_fallback(doc: &Value, mod_kind: ModKind) -> Option<i64> {
    let clubs = doc.get("Clubs")?.as_object()?;
    let mut max_day: Option<i64> = None;
    let field = match mod_kind {
        ModKind::Academy2 => "GapDay",
        ModKind::Direction => "Activated",
    };
    for club in clubs.values() {
        if let Some(day) = club.get(field).and_then(|v| v.as_i64()) {
            max_day = Some(max_day.map_or(day, |cur| cur.max(day)));
        }
    }
    max_day
}

/// Core read-only save loader (used by Tauri IPC and integration tests).
pub fn load_save_in_root(
    root: &Path,
    mod_kind: ModKind,
    tag: &str,
) -> Result<LoadSaveResponse, EditorError> {
    patcher::validate_tag(tag)?;
    let (main_file, _bak_file, hist_dir) = mod_paths(root, mod_kind, tag);

    let raw_bytes = fs::read(&main_file)?;
    let sha256 = patcher::sha256_bytes(&raw_bytes);
    let raw_json = String::from_utf8(raw_bytes).map_err(|e| {
        EditorError::Io(std::io::Error::new(
            std::io::ErrorKind::InvalidData,
            format!("Save file is not valid UTF-8: {e}"),
        ))
    })?;

    let parsed: Value = serde_json::from_str(&raw_json)?;
    let mut schema_warnings = Vec::new();
    let expected_ver = mod_kind.expected_version();
    match parsed.get("Version").and_then(|v| v.as_i64()) {
        Some(actual_ver) if actual_ver == expected_ver => {}
        Some(actual_ver) => {
            schema_warnings.push(format!(
                "Expected Version {expected_ver} for {}, found Version {actual_ver}. Unknown keys will be preserved losslessly.",
                mod_kind.dir_name()
            ));
        }
        None => {
            schema_warnings.push(format!(
                "Missing top-level Version field for {} (expected {expected_ver}).",
                mod_kind.dir_name()
            ));
        }
    }

    let ckpt_summary = checkpoint::summarize_checkpoints(&hist_dir)?;
    schema_warnings.extend(ckpt_summary.warnings);

    Ok(LoadSaveResponse {
        sha256,
        raw_json,
        pinned_seqs: ckpt_summary.pinned_seqs,
        latest_seq: ckpt_summary.latest_seq,
        checkpoints_count: ckpt_summary.checkpoints_count,
        schema_warnings,
    })
}

/// Core dry-run patch preview against on-disk JSON without modifying disk.
pub fn preview_patches_in_root(
    root: &Path,
    mod_kind: ModKind,
    tag: &str,
    expected_sha256: &str,
    ops: &[PatchOp],
    sync_mode: SyncMode,
) -> Result<PreviewPatchesResponse, EditorError> {
    patcher::validate_tag(tag)?;
    let (main_file, bak_file, hist_dir) = mod_paths(root, mod_kind, tag);

    let raw_bytes = fs::read(&main_file)?;
    patcher::verify_sha256(&raw_bytes, expected_sha256)?;

    let mut doc: Value = serde_json::from_slice(&raw_bytes)?;
    let active_day_fallback = extract_active_day_fallback(&doc, mod_kind);
    let (diffs, mut warnings) = patcher::apply_ops(&mut doc, ops, true)?;

    // Validate resulting JSON in memory without touching disk.
    let _ = patcher::serialize_and_validate(&doc)?;

    let mut target_files = vec![main_file.to_string_lossy().to_string()];
    if bak_file.is_file() {
        target_files.push(bak_file.to_string_lossy().to_string());
    }

    let (ckpt_targets, ckpt_warnings) =
        checkpoint::select_checkpoint_targets(&hist_dir, sync_mode, active_day_fallback)?;
    warnings.extend(ckpt_warnings);
    for ckpt in ckpt_targets {
        target_files.push(ckpt.path.to_string_lossy().to_string());
    }

    Ok(PreviewPatchesResponse {
        diffs,
        target_files,
        warnings,
    })
}

/// Core lossless patch apply enforcing `!fm.exe`, SHA-256 verification, in-memory validation,
/// mandatory timestamped backup, atomic swap, `.bak` sync, and `.json.gz` checkpoint sync with mtime preservation.
pub fn apply_patches_in_root(
    root: &Path,
    mod_kind: ModKind,
    tag: &str,
    expected_sha256: &str,
    ops: &[PatchOp],
    sync_mode: SyncMode,
) -> Result<ApplyPatchesResponse, EditorError> {
    // 1. Process guard before any read/write mutation.
    guard::ensure_fm_closed()?;

    // 2. Validate tag & load raw bytes.
    patcher::validate_tag(tag)?;
    let (main_file, bak_file, hist_dir) = mod_paths(root, mod_kind, tag);
    let raw_bytes = fs::read(&main_file)?;

    // 3. Optimistic concurrency check BEFORE creating any backup or write.
    patcher::verify_sha256(&raw_bytes, expected_sha256)?;

    // 4. Dry-run apply and validate JSON in memory before touching disk.
    let mut main_doc: Value = serde_json::from_slice(&raw_bytes)?;
    let active_day_fallback = extract_active_day_fallback(&main_doc, mod_kind);
    let (diffs, mut warnings) = patcher::apply_ops(&mut main_doc, ops, true)?;
    let serialized_main = patcher::serialize_and_validate(&main_doc)?;
    let new_sha256 = patcher::sha256_bytes(&serialized_main);

    let (ckpt_targets, ckpt_warnings) =
        checkpoint::select_checkpoint_targets(&hist_dir, sync_mode, active_day_fallback)?;
    warnings.extend(ckpt_warnings);

    // 5. Mandatory timestamped backup prior to mutating any file.
    let backup_entry = backup::create_backup(root, mod_kind, tag, diffs.len())?;

    // 6. Atomic write to main `tag-<TAG>.json`.
    patcher::write_atomic(&main_file, &serialized_main)?;
    let mut patched_files = vec![main_file.to_string_lossy().to_string()];

    // 7. Patch `tag-<TAG>.json.bak` if present (non-strict so minor lag in .bak skips gracefully).
    if bak_file.is_file() {
        let bak_raw = fs::read(&bak_file)?;
        let mut bak_doc: Value = serde_json::from_slice(&bak_raw)?;
        let (_bak_diffs, bak_warnings) = patcher::apply_ops(&mut bak_doc, ops, false)?;
        for w in bak_warnings {
            warnings.push(format!("[tag-{tag}.json.bak] {w}"));
        }
        let serialized_bak = patcher::serialize_and_validate(&bak_doc)?;
        patcher::write_atomic(&bak_file, &serialized_bak)?;
        patched_files.push(bak_file.to_string_lossy().to_string());
    }

    // 8. Patch target `.json.gz` checkpoints preserving original mtimes.
    for ckpt in ckpt_targets {
        let ckpt_patch_warnings = checkpoint::patch_gzip_checkpoint(&ckpt.path, ops)?;
        warnings.extend(ckpt_patch_warnings);
        patched_files.push(ckpt.path.to_string_lossy().to_string());
    }

    Ok(ApplyPatchesResponse {
        backup_id: backup_entry.backup_id,
        new_sha256,
        patched_files,
        diffs,
        warnings,
    })
}

#[tauri::command(rename_all = "snake_case")]
fn get_active_root(state: State<'_, AppState>) -> Result<RootInfo, EditorError> {
    let ov = current_override(&state)?;
    Ok(discovery::resolve_active_root(&ov))
}

#[tauri::command(rename_all = "snake_case")]
fn set_active_root(path: String, state: State<'_, AppState>) -> Result<RootInfo, EditorError> {
    let candidate = PathBuf::from(path.trim());
    if !candidate.is_dir() {
        return Err(EditorError::InvalidRoot(format!(
            "Directory does not exist: {}",
            candidate.display()
        )));
    }
    {
        let mut guard = state
            .root_override
            .lock()
            .map_err(|_| EditorError::InvalidRoot("Failed to lock app state".to_string()))?;
        *guard = Some(candidate);
    }
    let ov = current_override(&state)?;
    Ok(discovery::resolve_active_root(&ov))
}

#[tauri::command(rename_all = "snake_case")]
fn check_fm_running() -> FmStatus {
    guard::check_fm_running()
}

#[tauri::command(rename_all = "snake_case")]
fn discover_careers(state: State<'_, AppState>) -> Result<Vec<CareerSummary>, EditorError> {
    let ov = current_override(&state)?;
    let root = discovery::resolve_active_root_path(&ov);
    discovery::discover_careers(&root)
}

#[tauri::command(rename_all = "snake_case")]
fn load_save(
    mod_kind: ModKind,
    tag: String,
    state: State<'_, AppState>,
) -> Result<LoadSaveResponse, EditorError> {
    let ov = current_override(&state)?;
    let root = discovery::resolve_active_root_path(&ov);
    load_save_in_root(&root, mod_kind, &tag)
}

#[tauri::command(rename_all = "snake_case")]
fn preview_patches(
    mod_kind: ModKind,
    tag: String,
    expected_sha256: String,
    ops: Vec<PatchOp>,
    sync_mode: SyncMode,
    state: State<'_, AppState>,
) -> Result<PreviewPatchesResponse, EditorError> {
    let ov = current_override(&state)?;
    let root = discovery::resolve_active_root_path(&ov);
    preview_patches_in_root(&root, mod_kind, &tag, &expected_sha256, &ops, sync_mode)
}

#[tauri::command(rename_all = "snake_case")]
fn apply_patches(
    mod_kind: ModKind,
    tag: String,
    expected_sha256: String,
    ops: Vec<PatchOp>,
    sync_mode: SyncMode,
    state: State<'_, AppState>,
) -> Result<ApplyPatchesResponse, EditorError> {
    let ov = current_override(&state)?;
    let root = discovery::resolve_active_root_path(&ov);
    apply_patches_in_root(&root, mod_kind, &tag, &expected_sha256, &ops, sync_mode)
}

#[tauri::command(rename_all = "snake_case")]
fn list_backups(
    tag: Option<String>,
    state: State<'_, AppState>,
) -> Result<Vec<BackupEntry>, EditorError> {
    let ov = current_override(&state)?;
    let root = discovery::resolve_active_root_path(&ov);
    backup::list_backups(&root, tag.as_deref())
}

#[tauri::command(rename_all = "snake_case")]
fn restore_backup(
    backup_id: String,
    state: State<'_, AppState>,
) -> Result<RestoreBackupResponse, EditorError> {
    let ov = current_override(&state)?;
    let root = discovery::resolve_active_root_path(&ov);
    backup::restore_backup(&root, &backup_id)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            get_active_root,
            set_active_root,
            check_fm_running,
            discover_careers,
            load_save,
            preview_patches,
            apply_patches,
            list_backups,
            restore_backup,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
