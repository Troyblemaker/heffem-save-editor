use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};

use serde_json::Value;
use sha2::{Digest, Sha256};

use crate::error::EditorError;
use crate::models::{FieldDiff, PatchOp, PatchOpKind};

/// Validates a save tag against empty strings or path-traversal characters.
pub fn validate_tag(tag: &str) -> Result<(), EditorError> {
    if tag.is_empty()
        || tag.contains('/')
        || tag.contains('\\')
        || tag.contains("..")
        || tag.contains('\0')
    {
        return Err(EditorError::InvalidPointer(format!(
            "Invalid career tag: {tag}"
        )));
    }
    Ok(())
}

/// Computes lowercase hex SHA-256 of raw file bytes.
pub fn sha256_bytes(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hex::encode(hasher.finalize())
}

/// Verifies `bytes` against an expected SHA-256 digest (case-insensitive).
pub fn verify_sha256(bytes: &[u8], expected_sha256: &str) -> Result<String, EditorError> {
    let actual = sha256_bytes(bytes);
    if !actual.eq_ignore_ascii_case(expected_sha256.trim()) {
        return Err(EditorError::StaleFile {
            expected: expected_sha256.to_string(),
            actual,
        });
    }
    Ok(actual)
}

/// Parses an RFC 6901 JSON Pointer into unescaped path segments.
/// Per RFC 6901 §4, `~1` is unescaped to `/` before `~0` is unescaped to `~`.
pub fn parse_pointer(pointer: &str) -> Result<Vec<String>, EditorError> {
    if pointer.is_empty() {
        return Ok(Vec::new());
    }
    if !pointer.starts_with('/') {
        return Err(EditorError::InvalidPointer(format!(
            "Pointer must start with '/': {pointer}"
        )));
    }
    let segments = pointer[1..]
        .split('/')
        .map(|seg| seg.replace("~1", "/").replace("~0", "~"))
        .collect();
    Ok(segments)
}

fn navigate_mut<'a>(
    doc: &'a mut Value,
    segments: &[String],
    full_pointer: &str,
) -> Result<&'a mut Value, EditorError> {
    let mut current = doc;
    for seg in segments {
        match current {
            Value::Object(map) => {
                current = map.get_mut(seg.as_str()).ok_or_else(|| {
                    EditorError::InvalidPointer(format!(
                        "Missing object key '{seg}' along '{full_pointer}'"
                    ))
                })?;
            }
            Value::Array(arr) => {
                let idx = seg.parse::<usize>().map_err(|_| {
                    EditorError::InvalidPointer(format!(
                        "Invalid array index '{seg}' along '{full_pointer}'"
                    ))
                })?;
                current = arr.get_mut(idx).ok_or_else(|| {
                    EditorError::InvalidPointer(format!(
                        "Array index {idx} out of bounds along '{full_pointer}'"
                    ))
                })?;
            }
            _ => {
                return Err(EditorError::InvalidPointer(format!(
                    "Cannot traverse non-container at '{seg}' along '{full_pointer}'"
                )));
            }
        }
    }
    Ok(current)
}

/// Applies ordered `PatchOp` mutations directly to `serde_json::Value` (`preserve_order`).
/// - Existing object keys are updated in place (preserving key order).
/// - Removed object keys use `shift_remove` (preserving key order).
/// - When `strict == false` (older checkpoints / `.bak`), missing paths are skipped with a warning.
pub fn apply_ops(
    doc: &mut Value,
    ops: &[PatchOp],
    strict: bool,
) -> Result<(Vec<FieldDiff>, Vec<String>), EditorError> {
    let mut diffs = Vec::with_capacity(ops.len());
    let mut warnings = Vec::new();

    for op in ops {
        let segments = parse_pointer(&op.pointer)?;
        match op.op {
            PatchOpKind::Set => {
                if segments.is_empty() {
                    return Err(EditorError::InvalidPointer(
                        "Cannot replace root document via 'set'".to_string(),
                    ));
                }
                let (parent_segs, last_slice) = segments.split_at(segments.len() - 1);
                let last = &last_slice[0];
                // Explicit JSON `null` deserializes as `Option::None` under `#[serde(default)]`.
                let new_val = op.value.clone().unwrap_or(Value::Null);

                let parent = match navigate_mut(doc, parent_segs, &op.pointer) {
                    Ok(p) => p,
                    Err(err) if !strict => {
                        warnings.push(format!("Skipped set {}: {err}", op.pointer));
                        continue;
                    }
                    Err(err) => return Err(err),
                };

                match parent {
                    Value::Object(map) => {
                        let old_value = map.get(last.as_str()).cloned();
                        // `IndexMap::insert` updates value in place if key exists, preserving order.
                        map.insert(last.clone(), new_val.clone());
                        diffs.push(FieldDiff {
                            pointer: op.pointer.clone(),
                            op: PatchOpKind::Set,
                            old_value,
                            new_value: Some(new_val),
                        });
                    }
                    Value::Array(arr) => {
                        if last == "-" {
                            arr.push(new_val.clone());
                            diffs.push(FieldDiff {
                                pointer: op.pointer.clone(),
                                op: PatchOpKind::Set,
                                old_value: None,
                                new_value: Some(new_val),
                            });
                        } else {
                            let idx = match last.parse::<usize>() {
                                Ok(i) if i < arr.len() => i,
                                _ if !strict => {
                                    warnings.push(format!(
                                        "Skipped set {}: invalid or out-of-bounds array index '{last}'",
                                        op.pointer
                                    ));
                                    continue;
                                }
                                _ => {
                                    return Err(EditorError::InvalidPointer(format!(
                                        "Invalid or out-of-bounds array index '{last}' at '{}'",
                                        op.pointer
                                    )));
                                }
                            };
                            let old_value = Some(arr[idx].clone());
                            arr[idx] = new_val.clone();
                            diffs.push(FieldDiff {
                                pointer: op.pointer.clone(),
                                op: PatchOpKind::Set,
                                old_value,
                                new_value: Some(new_val),
                            });
                        }
                    }
                    _ => {
                        if !strict {
                            warnings.push(format!(
                                "Skipped set {}: parent is not an object or array",
                                op.pointer
                            ));
                            continue;
                        }
                        return Err(EditorError::InvalidPointer(format!(
                            "Parent of '{}' is not an object or array",
                            op.pointer
                        )));
                    }
                }
            }
            PatchOpKind::Remove => {
                if segments.is_empty() {
                    return Err(EditorError::InvalidPointer(
                        "Cannot remove root document".to_string(),
                    ));
                }
                let (parent_segs, last_slice) = segments.split_at(segments.len() - 1);
                let last = &last_slice[0];

                let parent = match navigate_mut(doc, parent_segs, &op.pointer) {
                    Ok(p) => p,
                    Err(err) if !strict => {
                        warnings.push(format!("Skipped remove {}: {err}", op.pointer));
                        continue;
                    }
                    Err(err) => return Err(err),
                };

                match parent {
                    Value::Object(map) => {
                        // CRITICAL: `shift_remove` preserves `IndexMap` key ordering (unlike `swap_remove`).
                        match map.shift_remove(last.as_str()) {
                            Some(removed) => {
                                diffs.push(FieldDiff {
                                    pointer: op.pointer.clone(),
                                    op: PatchOpKind::Remove,
                                    old_value: Some(removed),
                                    new_value: None,
                                });
                            }
                            None if !strict => {
                                warnings.push(format!(
                                    "Skipped remove {}: key '{last}' not present",
                                    op.pointer
                                ));
                            }
                            None => {
                                return Err(EditorError::InvalidPointer(format!(
                                    "Key '{last}' does not exist at '{}'",
                                    op.pointer
                                )));
                            }
                        }
                    }
                    Value::Array(arr) => {
                        let idx = match last.parse::<usize>() {
                            Ok(i) if i < arr.len() => i,
                            _ if !strict => {
                                warnings.push(format!(
                                    "Skipped remove {}: invalid or out-of-bounds array index '{last}'",
                                    op.pointer
                                ));
                                continue;
                            }
                            _ => {
                                return Err(EditorError::InvalidPointer(format!(
                                    "Invalid or out-of-bounds array index '{last}' at '{}'",
                                    op.pointer
                                )));
                            }
                        };
                        let removed = arr.remove(idx);
                        diffs.push(FieldDiff {
                            pointer: op.pointer.clone(),
                            op: PatchOpKind::Remove,
                            old_value: Some(removed),
                            new_value: None,
                        });
                    }
                    _ => {
                        if !strict {
                            warnings.push(format!(
                                "Skipped remove {}: parent is not an object or array",
                                op.pointer
                            ));
                            continue;
                        }
                        return Err(EditorError::InvalidPointer(format!(
                            "Parent of '{}' is not an object or array",
                            op.pointer
                        )));
                    }
                }
            }
            PatchOpKind::Push => {
                let target = match navigate_mut(doc, &segments, &op.pointer) {
                    Ok(t) => t,
                    Err(err) if !strict => {
                        warnings.push(format!("Skipped push {}: {err}", op.pointer));
                        continue;
                    }
                    Err(err) => return Err(err),
                };

                let new_val = op.value.clone().unwrap_or(Value::Null);
                match target {
                    Value::Array(arr) => {
                        arr.push(new_val.clone());
                        diffs.push(FieldDiff {
                            pointer: op.pointer.clone(),
                            op: PatchOpKind::Push,
                            old_value: None,
                            new_value: Some(new_val),
                        });
                    }
                    _ => {
                        if !strict {
                            warnings.push(format!(
                                "Skipped push {}: target is not an array",
                                op.pointer
                            ));
                            continue;
                        }
                        return Err(EditorError::InvalidPointer(format!(
                            "Target '{}' is not an array",
                            op.pointer
                        )));
                    }
                }
            }
        }
    }

    Ok((diffs, warnings))
}

/// Serializes `doc` to compact UTF-8 JSON and re-parses it to guarantee validity before swap.
pub fn serialize_and_validate(doc: &Value) -> Result<Vec<u8>, EditorError> {
    let bytes = serde_json::to_vec(doc)?;
    let _: Value = serde_json::from_slice(&bytes)?;
    Ok(bytes)
}

fn temp_sibling_path(target: &Path) -> PathBuf {
    let mut tmp = target.as_os_str().to_os_string();
    tmp.push(".tmp");
    PathBuf::from(tmp)
}

/// Writes `bytes` atomically via `<target>.tmp` + rename, falling back to direct write only if
/// Windows reports a transient cross-lock rename error.
pub fn write_atomic(target: &Path, bytes: &[u8]) -> Result<(), EditorError> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }

    let tmp_path = temp_sibling_path(target);
    {
        let mut file = File::create(&tmp_path)?;
        file.write_all(bytes)?;
        file.sync_all()?;
    }

    if fs::rename(&tmp_path, target).is_err() {
        // Fallback only when Windows reports cross-lock rename failure.
        let write_result = fs::write(target, bytes);
        let _ = fs::remove_file(&tmp_path);
        write_result?;
    }

    Ok(())
}
