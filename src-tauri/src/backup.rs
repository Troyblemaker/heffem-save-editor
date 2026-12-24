use std::fs;
use std::path::{Path, PathBuf};

use chrono::Local;
use filetime::FileTime;
use serde::{Deserialize, Serialize};

use crate::error::EditorError;
use crate::guard;
use crate::models::{BackupEntry, ModKind, RestoreBackupResponse};
use crate::patcher;

const BACKUPS_DIR_NAME: &str = "_editor_backups";
const MANIFEST_FILE_NAME: &str = "manifest.json";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupManifest {
    pub backup_id: String,
    pub mod_kind: ModKind,
    pub tag: String,
    pub created_at: String,
    pub diff_count: usize,
    pub has_bak: bool,
    pub has_hist: bool,
}

#[allow(deprecated)]
fn copy_file_preserving_mtime(src: &Path, dst: &Path) -> Result<(), EditorError> {
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent)?;
    }
    let meta = fs::metadata(src)?;
    let mtime = FileTime::from_last_modification_time(&meta);
    fs::copy(src, dst)?;
    filetime::set_file_mtime(dst, mtime)?;
    Ok(())
}

fn copy_dir_preserving_mtimes(src_dir: &Path, dst_dir: &Path) -> Result<Vec<String>, EditorError> {
    fs::create_dir_all(dst_dir)?;
    let mut copied = Vec::new();
    for entry in fs::read_dir(src_dir)? {
        let entry = entry?;
        let src_path = entry.path();
        let dst_path = dst_dir.join(entry.file_name());
        if src_path.is_dir() {
            let nested = copy_dir_preserving_mtimes(&src_path, &dst_path)?;
            copied.extend(nested);
        } else if src_path.is_file() {
            copy_file_preserving_mtime(&src_path, &dst_path)?;
            copied.push(dst_path.to_string_lossy().to_string());
        }
    }
    Ok(copied)
}

fn unique_backup_dir(backups_root: &Path, base_id: &str) -> (String, PathBuf) {
    let first_path = backups_root.join(base_id);
    if !first_path.exists() {
        return (base_id.to_string(), first_path);
    }
    for suffix in 1..=9999u32 {
        let candidate_id = format!("{base_id}_{suffix:02}");
        let candidate_path = backups_root.join(&candidate_id);
        if !candidate_path.exists() {
            return (candidate_id, candidate_path);
        }
    }
    let fallback_id = format!("{base_id}_{}", Local::now().timestamp_millis());
    let fallback_path = backups_root.join(&fallback_id);
    (fallback_id, fallback_path)
}

/// Creates a mandatory timestamped backup of `tag-<TAG>.json`, `.json.bak`, and `hist-<TAG>\`.
pub fn create_backup(
    root: &Path,
    mod_kind: ModKind,
    tag: &str,
    diff_count: usize,
) -> Result<BackupEntry, EditorError> {
    patcher::validate_tag(tag)?;

    let mod_dir = root.join(mod_kind.dir_name());
    let main_file = mod_dir.join(format!("tag-{tag}.json"));
    if !main_file.is_file() {
        return Err(EditorError::Io(std::io::Error::new(
            std::io::ErrorKind::NotFound,
            format!("Save file not found: {}", main_file.display()),
        )));
    }
    let bak_file = mod_dir.join(format!("tag-{tag}.json.bak"));
    let hist_dir = mod_dir.join(format!("hist-{tag}"));

    let now = Local::now();
    let stamp = now.format("%Y%m%d_%H%M%S").to_string();
    let created_at = now.format("%Y-%m-%d %H:%M:%S").to_string();

    let backups_root = root.join(BACKUPS_DIR_NAME);
    fs::create_dir_all(&backups_root)?;

    let base_id = format!("{}_{}_{}", mod_kind.dir_name(), tag, stamp);
    let (backup_id, backup_dir) = unique_backup_dir(&backups_root, &base_id);
    fs::create_dir_all(&backup_dir)?;

    copy_file_preserving_mtime(&main_file, &backup_dir.join(format!("tag-{tag}.json")))?;

    let has_bak = bak_file.is_file();
    if has_bak {
        copy_file_preserving_mtime(&bak_file, &backup_dir.join(format!("tag-{tag}.json.bak")))?;
    }

    let has_hist = hist_dir.is_dir();
    if has_hist {
        copy_dir_preserving_mtimes(&hist_dir, &backup_dir.join(format!("hist-{tag}")))?;
    }

    let manifest = BackupManifest {
        backup_id: backup_id.clone(),
        mod_kind,
        tag: tag.to_string(),
        created_at: created_at.clone(),
        diff_count,
        has_bak,
        has_hist,
    };
    let manifest_bytes = serde_json::to_vec_pretty(&manifest)?;
    patcher::write_atomic(&backup_dir.join(MANIFEST_FILE_NAME), &manifest_bytes)?;

    Ok(BackupEntry {
        backup_id,
        mod_kind,
        tag: tag.to_string(),
        created_at,
        diff_count,
        path: backup_dir.to_string_lossy().to_string(),
    })
}

/// Lists all valid backups under `<root>\_editor_backups\`, sorted newest-first.
pub fn list_backups(root: &Path, tag_filter: Option<&str>) -> Result<Vec<BackupEntry>, EditorError> {
    let backups_root = root.join(BACKUPS_DIR_NAME);
    if !backups_root.is_dir() {
        return Ok(Vec::new());
    }

    let mut entries = Vec::new();
    for entry in fs::read_dir(&backups_root)? {
        let entry = entry?;
        let dir = entry.path();
        if !dir.is_dir() {
            continue;
        }
        let manifest_path = dir.join(MANIFEST_FILE_NAME);
        if !manifest_path.is_file() {
            continue;
        }
        let Ok(raw) = fs::read_to_string(&manifest_path) else {
            continue;
        };
        let Ok(manifest) = serde_json::from_str::<BackupManifest>(&raw) else {
            continue;
        };
        if let Some(tag) = tag_filter {
            if manifest.tag != tag {
                continue;
            }
        }
        entries.push(BackupEntry {
            backup_id: manifest.backup_id,
            mod_kind: manifest.mod_kind,
            tag: manifest.tag,
            created_at: manifest.created_at,
            diff_count: manifest.diff_count,
            path: dir.to_string_lossy().to_string(),
        });
    }

    entries.sort_by(|a, b| {
        b.created_at
            .cmp(&a.created_at)
            .then_with(|| b.backup_id.cmp(&a.backup_id))
    });
    Ok(entries)
}

/// Restores a timestamped backup cleanly after checking `fm.exe` is closed.
pub fn restore_backup(root: &Path, backup_id: &str) -> Result<RestoreBackupResponse, EditorError> {
    guard::ensure_fm_closed()?;

    if backup_id.is_empty()
        || backup_id.contains('/')
        || backup_id.contains('\\')
        || backup_id.contains("..")
        || backup_id.contains('\0')
    {
        return Err(EditorError::BackupNotFound(backup_id.to_string()));
    }

    let backup_dir = root.join(BACKUPS_DIR_NAME).join(backup_id);
    let manifest_path = backup_dir.join(MANIFEST_FILE_NAME);
    if !manifest_path.is_file() {
        return Err(EditorError::BackupNotFound(backup_id.to_string()));
    }

    let manifest: BackupManifest = serde_json::from_str(&fs::read_to_string(&manifest_path)?)?;
    patcher::validate_tag(&manifest.tag)?;

    let src_main = backup_dir.join(format!("tag-{}.json", manifest.tag));
    if !src_main.is_file() {
        return Err(EditorError::BackupNotFound(format!(
            "Backup {backup_id} is missing tag-{}.json",
            manifest.tag
        )));
    }

    let mod_dir = root.join(manifest.mod_kind.dir_name());
    fs::create_dir_all(&mod_dir)?;

    let mut restored_files = Vec::new();

    let dst_main = mod_dir.join(format!("tag-{}.json", manifest.tag));
    copy_file_preserving_mtime(&src_main, &dst_main)?;
    restored_files.push(dst_main.to_string_lossy().to_string());

    let src_bak = backup_dir.join(format!("tag-{}.json.bak", manifest.tag));
    if manifest.has_bak && src_bak.is_file() {
        let dst_bak = mod_dir.join(format!("tag-{}.json.bak", manifest.tag));
        copy_file_preserving_mtime(&src_bak, &dst_bak)?;
        restored_files.push(dst_bak.to_string_lossy().to_string());
    }

    let src_hist = backup_dir.join(format!("hist-{}", manifest.tag));
    if manifest.has_hist && src_hist.is_dir() {
        let dst_hist = mod_dir.join(format!("hist-{}", manifest.tag));
        if dst_hist.is_dir() {
            fs::remove_dir_all(&dst_hist)?;
        }
        let hist_restored = copy_dir_preserving_mtimes(&src_hist, &dst_hist)?;
        restored_files.extend(hist_restored);
    }

    Ok(RestoreBackupResponse { restored_files })
}
