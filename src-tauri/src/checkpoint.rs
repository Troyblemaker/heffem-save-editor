use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

use filetime::FileTime;
use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use flate2::Compression;
use serde_json::Value;

use crate::error::EditorError;
use crate::models::{PatchOp, SyncMode};
use crate::patcher;

#[derive(Debug, Clone)]
pub struct CheckpointFile {
    pub path: PathBuf,
    pub file_name: String,
    pub day_stamp: i64,
    pub state: i64,
    pub seq: u64,
}

#[derive(Debug, Clone)]
pub struct CheckpointSummary {
    pub pinned_seqs: Vec<u64>,
    pub latest_seq: Option<u64>,
    pub latest_day_stamp: Option<i64>,
    pub checkpoints_count: usize,
    pub warnings: Vec<String>,
}

/// Parses `<YYYYDDD>_<state>_<seq>.json.gz` by splitting from the right on `_`.
/// `<state>` can be negative (e.g., `2026213_-147509_38.json.gz`).
pub fn parse_checkpoint_filename(file_name: &str) -> Option<(i64, i64, u64)> {
    let stem = file_name.strip_suffix(".json.gz")?;
    let mut parts = stem.rsplitn(3, '_');
    let seq_str = parts.next()?;
    let state_str = parts.next()?;
    let day_str = parts.next()?;
    if parts.next().is_some() {
        return None;
    }

    let seq = seq_str.parse::<u64>().ok()?;
    let state = state_str.parse::<i64>().ok()?;
    let day_stamp = day_str.parse::<i64>().ok()?;
    Some((day_stamp, state, seq))
}

/// Lists all valid `.json.gz` checkpoints in `hist-<TAG>\`, sorted ascending by `(seq, day_stamp, file_name)`.
pub fn list_checkpoints(hist_dir: &Path) -> Result<Vec<CheckpointFile>, EditorError> {
    if !hist_dir.is_dir() {
        return Ok(Vec::new());
    }

    let mut items = Vec::new();
    for entry in fs::read_dir(hist_dir)? {
        let entry = entry?;
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(file_name) = path.file_name().and_then(|n| n.to_str()).map(str::to_string) else {
            continue;
        };
        if let Some((day_stamp, state, seq)) = parse_checkpoint_filename(&file_name) {
            items.push(CheckpointFile {
                path,
                file_name,
                day_stamp,
                state,
                seq,
            });
        }
    }

    items.sort_by(|a, b| {
        a.seq
            .cmp(&b.seq)
            .then_with(|| a.day_stamp.cmp(&b.day_stamp))
            .then_with(|| a.file_name.cmp(&b.file_name))
    });
    Ok(items)
}

/// Reads sorted, deduplicated pinned sequence numbers from `hist-<TAG>\pins.txt`.
pub fn read_pins(hist_dir: &Path) -> Result<Vec<u64>, EditorError> {
    let pins_path = hist_dir.join("pins.txt");
    if !pins_path.is_file() {
        return Ok(Vec::new());
    }
    let content = fs::read_to_string(&pins_path)?;
    let mut pins: Vec<u64> = content
        .lines()
        .filter_map(|line| {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                None
            } else {
                trimmed.parse::<u64>().ok()
            }
        })
        .collect();
    pins.sort_unstable();
    pins.dedup();
    Ok(pins)
}

/// Summarizes checkpoints and `pins.txt` for `load_save` and discovery.
pub fn summarize_checkpoints(hist_dir: &Path) -> Result<CheckpointSummary, EditorError> {
    let checkpoints = list_checkpoints(hist_dir)?;
    let pinned_seqs = read_pins(hist_dir)?;
    let existing_seqs: HashSet<u64> = checkpoints.iter().map(|c| c.seq).collect();

    let mut warnings = Vec::new();
    for &pin_seq in &pinned_seqs {
        if !existing_seqs.contains(&pin_seq) {
            warnings.push(format!(
                "Pinned checkpoint seq {pin_seq} listed in pins.txt is missing from {}",
                hist_dir.display()
            ));
        }
    }

    let latest = checkpoints.last();
    Ok(CheckpointSummary {
        pinned_seqs,
        latest_seq: latest.map(|c| c.seq),
        latest_day_stamp: latest.map(|c| c.day_stamp),
        checkpoints_count: checkpoints.len(),
        warnings,
    })
}

/// Resolves target `.json.gz` checkpoints for the requested `SyncMode`, deduplicated by path.
pub fn select_checkpoint_targets(
    hist_dir: &Path,
    sync_mode: SyncMode,
    active_day_fallback: Option<i64>,
) -> Result<(Vec<CheckpointFile>, Vec<String>), EditorError> {
    if sync_mode == SyncMode::MainAndBakOnly {
        return Ok((Vec::new(), Vec::new()));
    }

    let checkpoints = list_checkpoints(hist_dir)?;
    let pins = read_pins(hist_dir)?;
    let mut warnings = Vec::new();
    let mut selected = Vec::new();
    let mut seen: HashSet<PathBuf> = HashSet::new();

    let mut push_unique = |ckpt: &CheckpointFile| {
        if seen.insert(ckpt.path.clone()) {
            selected.push(ckpt.clone());
        }
    };

    match sync_mode {
        SyncMode::LatestAndPinned => {
            if let Some(latest) = checkpoints.last() {
                push_unique(latest);
            }
        }
        SyncMode::ActiveDayAndPinned => {
            let active_day = checkpoints
                .last()
                .map(|c| c.day_stamp)
                .or(active_day_fallback);
            if let Some(day) = active_day {
                for ckpt in checkpoints.iter().filter(|c| c.day_stamp == day) {
                    push_unique(ckpt);
                }
            }
        }
        SyncMode::MainAndBakOnly => {}
    }

    // Highest-seq pinned checkpoint from `pins.txt`.
    if let Some(&highest_pin) = pins.last() {
        if let Some(pinned_ckpt) = checkpoints.iter().rev().find(|c| c.seq == highest_pin) {
            push_unique(pinned_ckpt);
        } else {
            warnings.push(format!(
                "Highest pinned checkpoint seq {highest_pin} in pins.txt was not found on disk"
            ));
        }
    }

    Ok((selected, warnings))
}

/// Patches a single `.json.gz` checkpoint in place while preserving its exact original `mtime`.
#[allow(deprecated)]
pub fn patch_gzip_checkpoint(path: &Path, ops: &[PatchOp]) -> Result<Vec<String>, EditorError> {
    let meta = fs::metadata(path)?;
    let orig_mtime = FileTime::from_last_modification_time(&meta);

    let file = File::open(path)?;
    let mut decoder = GzDecoder::new(file);
    let mut raw_bytes = Vec::new();
    decoder.read_to_end(&mut raw_bytes)?;

    let mut doc: Value = serde_json::from_slice(&raw_bytes)?;
    let (_diffs, raw_warnings) = patcher::apply_ops(&mut doc, ops, false)?;
    let serialized = patcher::serialize_and_validate(&doc)?;

    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder.write_all(&serialized)?;
    let compressed = encoder.finish()?;

    patcher::write_atomic(path, &compressed)?;
    filetime::set_file_mtime(path, orig_mtime)?;

    let label = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("checkpoint.json.gz");
    let warnings = raw_warnings
        .into_iter()
        .map(|w| format!("[{label}] {w}"))
        .collect();
    Ok(warnings)
}
