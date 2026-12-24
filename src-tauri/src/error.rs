use std::collections::BTreeMap;

use serde::{ser::SerializeStruct, Serialize, Serializer};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum EditorError {
    #[error("Football Manager 27 (fm.exe) is currently running (PIDs: {pids:?}). Close FM27 before applying changes or restoring backups.")]
    FmRunning { pids: Vec<u32> },

    #[error("File changed on disk since it was loaded (expected SHA-256 {expected}, found {actual}). Reload the save before applying.")]
    StaleFile { expected: String, actual: String },

    #[error("Invalid JSON Pointer: {0}")]
    InvalidPointer(String),

    #[error("Invalid HeffemMods root directory: {0}")]
    InvalidRoot(String),

    #[error("Backup not found: {0}")]
    BackupNotFound(String),

    #[error("Not implemented yet (scheduled for M2): {0}")]
    NotImplemented(String),

    #[error("I/O error: {0}")]
    Io(#[from] std::io::Error),

    #[error("JSON error: {0}")]
    Json(#[from] serde_json::Error),
}

impl EditorError {
    pub fn kind(&self) -> &'static str {
        match self {
            EditorError::FmRunning { .. } => "FmRunning",
            EditorError::StaleFile { .. } => "StaleFile",
            EditorError::InvalidPointer(_) => "InvalidPointer",
            EditorError::InvalidRoot(_) => "InvalidRoot",
            EditorError::BackupNotFound(_) => "BackupNotFound",
            EditorError::NotImplemented(_) => "NotImplemented",
            EditorError::Io(_) => "Io",
            EditorError::Json(_) => "Json",
        }
    }
}

impl Serialize for EditorError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: Serializer,
    {
        let mut details: BTreeMap<&str, serde_json::Value> = BTreeMap::new();
        match self {
            EditorError::FmRunning { pids } => {
                details.insert("pids", serde_json::json!(pids));
            }
            EditorError::StaleFile { expected, actual } => {
                details.insert("expected", serde_json::json!(expected));
                details.insert("actual", serde_json::json!(actual));
            }
            _ => {}
        }

        let field_count = if details.is_empty() { 2 } else { 3 };
        let mut state = serializer.serialize_struct("EditorError", field_count)?;
        state.serialize_field("kind", self.kind())?;
        state.serialize_field("message", &self.to_string())?;
        if !details.is_empty() {
            state.serialize_field("details", &details)?;
        }
        state.end()
    }
}
