use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ModKind {
    Academy2,
    Direction,
}

impl ModKind {
    pub fn dir_name(self) -> &'static str {
        match self {
            ModKind::Academy2 => "Academy2",
            ModKind::Direction => "Direction",
        }
    }

    pub fn expected_version(self) -> i64 {
        match self {
            ModKind::Academy2 => 2,
            ModKind::Direction => 1,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SyncMode {
    LatestAndPinned,
    ActiveDayAndPinned,
    MainAndBakOnly,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PatchOpKind {
    Set,
    Remove,
    Push,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PatchOp {
    pub pointer: String,
    pub op: PatchOpKind,
    #[serde(default)]
    pub value: Option<Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RootInfo {
    pub path: String,
    pub is_sandbox: bool,
    pub exists: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FmStatus {
    pub running: bool,
    pub pids: Vec<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CareerSummary {
    pub tag: String,
    pub hash: Option<String>,
    pub created_at: Option<String>,
    pub has_academy: bool,
    pub has_direction: bool,
    pub has_amicaux: bool,
    pub club_name: Option<String>,
    pub latest_day_stamp: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoadSaveResponse {
    pub sha256: String,
    pub raw_json: String,
    pub pinned_seqs: Vec<u64>,
    pub latest_seq: Option<u64>,
    pub checkpoints_count: usize,
    pub schema_warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FieldDiff {
    pub pointer: String,
    pub op: PatchOpKind,
    pub old_value: Option<Value>,
    pub new_value: Option<Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PreviewPatchesResponse {
    pub diffs: Vec<FieldDiff>,
    pub target_files: Vec<String>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApplyPatchesResponse {
    pub backup_id: String,
    pub new_sha256: String,
    pub patched_files: Vec<String>,
    pub diffs: Vec<FieldDiff>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupEntry {
    pub backup_id: String,
    pub mod_kind: ModKind,
    pub tag: String,
    pub created_at: String,
    pub diff_count: usize,
    pub path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RestoreBackupResponse {
    pub restored_files: Vec<String>,
}
