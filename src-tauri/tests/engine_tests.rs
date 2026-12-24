#![allow(deprecated)]

use std::collections::BTreeMap;
use std::fs::{self, File};
use std::io::Read;
use std::path::{Path, PathBuf};

use chrono::NaiveDate;
use filetime::FileTime;
use flate2::read::GzDecoder;
use serde_json::{json, Value};
use tempfile::TempDir;

use heffem_save_editor_lib::backup;
use heffem_save_editor_lib::checkpoint;
use heffem_save_editor_lib::dates;
use heffem_save_editor_lib::discovery;
use heffem_save_editor_lib::error::EditorError;
use heffem_save_editor_lib::models::{ModKind, PatchOp, PatchOpKind, SyncMode};
use heffem_save_editor_lib::{apply_patches_in_root, load_save_in_root, preview_patches_in_root};

const SYNTHETIC_TAG: &str = "00-00-00-00-01";

fn synthetic_fixtures_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .expect("workspace root")
        .join("fixtures")
        .join("synthetic")
}

fn copy_dir_recursive(src: &Path, dst: &Path) {
    fs::create_dir_all(dst).expect("create temp dir");
    for entry in fs::read_dir(src).expect("read src dir") {
        let entry = entry.expect("dir entry");
        let src_path = entry.path();
        let dst_path = dst.join(entry.file_name());
        if src_path.is_dir() {
            copy_dir_recursive(&src_path, &dst_path);
        } else if src_path.is_file() {
            let meta = fs::metadata(&src_path).expect("src meta");
            let mtime = FileTime::from_last_modification_time(&meta);
            fs::copy(&src_path, &dst_path).expect("copy fixture file");
            filetime::set_file_mtime(&dst_path, mtime).expect("preserve mtime");
        }
    }
}

fn setup_temp_synthetic() -> TempDir {
    let tmp = TempDir::new().expect("create tempdir");
    copy_dir_recursive(&synthetic_fixtures_dir(), tmp.path());
    tmp
}

fn read_gzip_json(path: &Path) -> Value {
    let file = File::open(path).expect("open gz");
    let mut decoder = GzDecoder::new(file);
    let mut buf = Vec::new();
    decoder.read_to_end(&mut buf).expect("decompress gz");
    serde_json::from_slice(&buf).expect("parse gz json")
}

fn collect_tree_snapshot(dir: &Path) -> BTreeMap<String, (Vec<u8>, FileTime)> {
    fn walk(base: &Path, cur: &Path, out: &mut BTreeMap<String, (Vec<u8>, FileTime)>) {
        for entry in fs::read_dir(cur).expect("read dir") {
            let entry = entry.expect("entry");
            let path = entry.path();
            if path.is_dir() {
                walk(base, &path, out);
            } else if path.is_file() {
                let rel = path
                    .strip_prefix(base)
                    .expect("rel path")
                    .to_string_lossy()
                    .to_string();
                let bytes = fs::read(&path).expect("read file");
                let mtime =
                    FileTime::from_last_modification_time(&fs::metadata(&path).expect("meta"));
                out.insert(rel, (bytes, mtime));
            }
        }
    }
    let mut map = BTreeMap::new();
    walk(dir, dir, &mut map);
    map
}

// 1. Unknown top-level, club-level, and kid-level keys survive patch -> save unchanged.
#[test]
fn test_1_unknown_keys_survive_patch() {
    let tmp = setup_temp_synthetic();

    // Academy2: patch Prestige & kid Morale; verify unknown club & kid keys survive.
    let loaded_acad = load_save_in_root(tmp.path(), ModKind::Academy2, SYNTHETIC_TAG)
        .expect("load synthetic academy2");
    assert!(loaded_acad.schema_warnings.is_empty());

    let acad_ops = vec![
        PatchOp {
            pointer: "/Clubs/999001/Prestige".to_string(),
            op: PatchOpKind::Set,
            value: Some(json!(0.95)),
        },
        PatchOp {
            pointer: "/Clubs/999001/Kids/0/Morale".to_string(),
            op: PatchOpKind::Set,
            value: Some(json!(99)),
        },
    ];

    let applied = apply_patches_in_root(
        tmp.path(),
        ModKind::Academy2,
        SYNTHETIC_TAG,
        &loaded_acad.sha256,
        &acad_ops,
        SyncMode::LatestAndPinned,
    )
    .expect("apply academy2 patches");
    assert_eq!(applied.diffs.len(), 2);

    let reloaded_acad: Value = serde_json::from_str(
        &load_save_in_root(tmp.path(), ModKind::Academy2, SYNTHETIC_TAG)
            .expect("reload academy2")
            .raw_json,
    )
    .expect("parse academy2");

    assert_eq!(reloaded_acad["Clubs"]["999001"]["Prestige"], json!(0.95));
    assert_eq!(
        reloaded_acad["Clubs"]["999001"]["Kids"][0]["Morale"],
        json!(99)
    );
    assert_eq!(
        reloaded_acad["Clubs"]["999001"]["FutureClubField"],
        json!("preserve_me_v3")
    );
    assert_eq!(
        reloaded_acad["Clubs"]["999001"]["Kids"][0]["FutureUnknownField"],
        json!({"keepMe": true, "nested": [1, 2, 3]})
    );

    // Direction: add a synthetic unknown top-level key, reload, patch City, confirm both survive.
    let dir_path = tmp
        .path()
        .join("Direction")
        .join(format!("tag-{SYNTHETIC_TAG}.json"));
    let mut dir_val: Value =
        serde_json::from_slice(&fs::read(&dir_path).expect("read dir")).expect("parse dir");
    dir_val
        .as_object_mut()
        .expect("root obj")
        .insert("FutureTopLevelModKey".to_string(), json!({"v": 42}));
    fs::write(&dir_path, serde_json::to_vec(&dir_val).expect("ser")).expect("write");

    let loaded_dir =
        load_save_in_root(tmp.path(), ModKind::Direction, SYNTHETIC_TAG).expect("load dir");
    apply_patches_in_root(
        tmp.path(),
        ModKind::Direction,
        SYNTHETIC_TAG,
        &loaded_dir.sha256,
        &[PatchOp {
            pointer: "/Clubs/999001/City".to_string(),
            op: PatchOpKind::Set,
            value: Some(json!(88)),
        }],
        SyncMode::MainAndBakOnly,
    )
    .expect("apply dir patch");

    let reloaded_dir: Value = serde_json::from_str(
        &load_save_in_root(tmp.path(), ModKind::Direction, SYNTHETIC_TAG)
            .expect("reload dir")
            .raw_json,
    )
    .expect("parse reloaded dir");

    assert_eq!(reloaded_dir["Clubs"]["999001"]["City"], json!(88));
    assert_eq!(reloaded_dir["FutureTopLevelModKey"], json!({"v": 42}));
    assert_eq!(
        reloaded_dir["Clubs"]["999001"]["UnknownDirectionKey"]["keepInt64"],
        json!(9007199254740993i64)
    );
}

// 2. i64 values (2227743138080, -2147483648, 9007199254740993) survive untouched when sibling keys are patched.
#[test]
fn test_2_int64_values_survive_untouched() {
    let tmp = setup_temp_synthetic();
    let loaded =
        load_save_in_root(tmp.path(), ModKind::Direction, SYNTHETIC_TAG).expect("load dir");

    let ops = vec![
        PatchOp {
            pointer: "/Clubs/999001/City".to_string(),
            op: PatchOpKind::Set,
            value: Some(json!(95)),
        },
        PatchOp {
            pointer: "/Clubs/999001/Partners/22:2025:182:0/Satisfaction".to_string(),
            op: PatchOpKind::Set,
            value: Some(json!(100)),
        },
    ];

    apply_patches_in_root(
        tmp.path(),
        ModKind::Direction,
        SYNTHETIC_TAG,
        &loaded.sha256,
        &ops,
        SyncMode::LatestAndPinned,
    )
    .expect("apply direction patches");

    let reloaded =
        load_save_in_root(tmp.path(), ModKind::Direction, SYNTHETIC_TAG).expect("reload dir");
    assert!(reloaded.raw_json.contains("\"LastPosComp\":2227743138080"));
    assert!(reloaded.raw_json.contains("\"TargetGap\":-2147483648"));
    assert!(reloaded
        .raw_json
        .contains("\"keepInt64\":9007199254740993"));

    let parsed: Value = serde_json::from_str(&reloaded.raw_json).expect("parse");
    assert_eq!(
        parsed["Clubs"]["999001"]["LastPosComp"].as_i64(),
        Some(2227743138080i64)
    );
    assert_eq!(
        parsed["Clubs"]["999001"]["Partners"]["22:2025:182:0"]["TargetGap"].as_i64(),
        Some(-2147483648i64)
    );
    assert_eq!(
        parsed["Clubs"]["999001"]["UnknownDirectionKey"]["keepInt64"].as_i64(),
        Some(9007199254740993i64)
    );
}

// 3. Object key order is preserved after patching nested fields and removing keys.
#[test]
fn test_3_object_key_order_preserved() {
    let tmp = setup_temp_synthetic();
    let loaded =
        load_save_in_root(tmp.path(), ModKind::Academy2, SYNTHETIC_TAG).expect("load academy2");
    let before: Value = serde_json::from_str(&loaded.raw_json).expect("parse before");

    let top_keys_before: Vec<String> = before.as_object().unwrap().keys().cloned().collect();
    let club_keys_before: Vec<String> = before["Clubs"]["999001"]
        .as_object()
        .unwrap()
        .keys()
        .cloned()
        .collect();
    let kid_keys_before: Vec<String> = before["Clubs"]["999001"]["Kids"][0]
        .as_object()
        .unwrap()
        .keys()
        .cloned()
        .collect();

    let ops = vec![
        PatchOp {
            pointer: "/Clubs/999001/AcademyName".to_string(),
            op: PatchOpKind::Set,
            value: Some(json!("Sample Academy")),
        },
        PatchOp {
            pointer: "/Clubs/999001/Kids/0/Det".to_string(),
            op: PatchOpKind::Set,
            value: Some(json!(20)),
        },
        PatchOp {
            pointer: "/Clubs/999001/Kids/0/Strikes".to_string(),
            op: PatchOpKind::Remove,
            value: None,
        },
    ];

    apply_patches_in_root(
        tmp.path(),
        ModKind::Academy2,
        SYNTHETIC_TAG,
        &loaded.sha256,
        &ops,
        SyncMode::MainAndBakOnly,
    )
    .expect("apply");

    let after_raw = load_save_in_root(tmp.path(), ModKind::Academy2, SYNTHETIC_TAG)
        .expect("reload")
        .raw_json;
    let after: Value = serde_json::from_str(&after_raw).expect("parse after");

    let top_keys_after: Vec<String> = after.as_object().unwrap().keys().cloned().collect();
    let club_keys_after: Vec<String> = after["Clubs"]["999001"]
        .as_object()
        .unwrap()
        .keys()
        .cloned()
        .collect();
    let kid_keys_after: Vec<String> = after["Clubs"]["999001"]["Kids"][0]
        .as_object()
        .unwrap()
        .keys()
        .cloned()
        .collect();

    assert_eq!(top_keys_before, top_keys_after);
    assert_eq!(club_keys_before, club_keys_after);

    let expected_kid_keys: Vec<String> = kid_keys_before
        .into_iter()
        .filter(|k| k != "Strikes")
        .collect();
    assert_eq!(expected_kid_keys, kid_keys_after);
}

// 4. Stale SHA-256 hash rejects apply before creating backups or writes.
#[test]
fn test_4_stale_sha256_rejects_apply_without_writes() {
    let tmp = setup_temp_synthetic();
    let main_path = tmp
        .path()
        .join("Academy2")
        .join(format!("tag-{SYNTHETIC_TAG}.json"));
    let orig_bytes = fs::read(&main_path).expect("read orig");

    let ops = vec![PatchOp {
        pointer: "/Clubs/999001/Prestige".to_string(),
        op: PatchOpKind::Set,
        value: Some(json!(1.0)),
    }];

    let err = apply_patches_in_root(
        tmp.path(),
        ModKind::Academy2,
        SYNTHETIC_TAG,
        "0000000000000000000000000000000000000000000000000000000000000000",
        &ops,
        SyncMode::LatestAndPinned,
    )
    .expect_err("stale sha256 must fail");

    assert!(matches!(err, EditorError::StaleFile { .. }));
    assert_eq!(fs::read(&main_path).expect("read after"), orig_bytes);
    assert!(
        !tmp.path().join("_editor_backups").exists(),
        "No backup folder should be created when SHA-256 check fails"
    );

    // Preview must also fail on stale SHA-256.
    let preview_err = preview_patches_in_root(
        tmp.path(),
        ModKind::Academy2,
        SYNTHETIC_TAG,
        "deadbeef",
        &ops,
        SyncMode::LatestAndPinned,
    )
    .expect_err("preview with stale sha256 must fail");
    assert!(matches!(preview_err, EditorError::StaleFile { .. }));
}

// 5. parties.txt parser groups Academy, Direction, Amicaux and tolerates missing/unlisted tags.
#[test]
fn test_5_parties_txt_parser_and_unlisted_tags() {
    // Direct parser test with Academy, Direction, and Amicaux.
    let sample_parties = "\
Academy\th:CAFEBABE\ton\t2026-12-20 14:30
Academy\ttag:11-22-33-44-55\ton\t2026-12-20 14:30
Direction\th:CAFEBABE\ton\t2026-12-20 14:30
Direction\ttag:11-22-33-44-55\ton\t2026-12-20 14:30
Amicaux\ttag:11-22-33-44-55\ton\t2026-12-20 15:00
MalformedLineWithoutTabs
";
    let parsed = discovery::parse_parties_txt(sample_parties);
    let entry = parsed.get("11-22-33-44-55").expect("parsed tag");
    assert_eq!(entry.hash.as_deref(), Some("CAFEBABE"));
    assert_eq!(entry.created_at.as_deref(), Some("2026-12-20 14:30"));
    assert!(entry.has_academy);
    assert!(entry.has_direction);
    assert!(entry.has_amicaux);

    // Full discovery on synthetic fixtures + an extra unlisted tag + missing parties.txt tolerance.
    let tmp = setup_temp_synthetic();
    let careers = discovery::discover_careers(tmp.path()).expect("discover careers");
    assert_eq!(careers.len(), 1);
    assert_eq!(careers[0].tag, SYNTHETIC_TAG);
    assert_eq!(careers[0].hash.as_deref(), Some("DEADBEEF"));
    assert_eq!(careers[0].club_name.as_deref(), Some("Sample FC"));
    assert!(careers[0].has_academy);
    assert!(careers[0].has_direction);
    assert_eq!(careers[0].latest_day_stamp, Some(2026245));

    // Add an unlisted tag directly in Academy2 and remove parties.txt.
    let unlisted_path = tmp.path().join("Academy2").join("tag-AA-BB-CC-DD-EE.json");
    fs::copy(
        tmp.path()
            .join("Academy2")
            .join(format!("tag-{SYNTHETIC_TAG}.json")),
        &unlisted_path,
    )
    .expect("copy unlisted");
    fs::remove_file(tmp.path().join("parties.txt")).expect("remove parties.txt");

    let careers_no_parties =
        discovery::discover_careers(tmp.path()).expect("discover without parties.txt");
    let tags: Vec<&str> = careers_no_parties.iter().map(|c| c.tag.as_str()).collect();
    assert!(tags.contains(&SYNTHETIC_TAG));
    assert!(tags.contains(&"AA-BB-CC-DD-EE"));
}

// 6. Checkpoint sync patches highest-seq (10) & highest-pinned (9) .json.gz, parses negative <state> (-147509), preserves mtimes.
#[test]
fn test_6_checkpoint_sync_latest_pinned_negative_state_and_mtime() {
    assert_eq!(
        checkpoint::parse_checkpoint_filename("2026213_-147509_38.json.gz"),
        Some((2026213, -147509, 38))
    );
    assert_eq!(
        checkpoint::parse_checkpoint_filename("2026245_191928_10.json.gz"),
        Some((2026245, 191928, 10))
    );

    let tmp = setup_temp_synthetic();

    // Academy2: pinned seq=9, latest seq=10 -> set distinct historical mtimes.
    let acad_hist = tmp
        .path()
        .join("Academy2")
        .join(format!("hist-{SYNTHETIC_TAG}"));
    let pinned_9 = acad_hist.join("2026244_191928_9.json.gz");
    let latest_10 = acad_hist.join("2026245_191928_10.json.gz");
    let mtime_9 = FileTime::from_unix_time(1_700_000_900, 0);
    let mtime_10 = FileTime::from_unix_time(1_700_001_000, 0);
    filetime::set_file_mtime(&pinned_9, mtime_9).expect("set mtime 9");
    filetime::set_file_mtime(&latest_10, mtime_10).expect("set mtime 10");

    let loaded_acad =
        load_save_in_root(tmp.path(), ModKind::Academy2, SYNTHETIC_TAG).expect("load acad");
    assert_eq!(loaded_acad.pinned_seqs, vec![9]);
    assert_eq!(loaded_acad.latest_seq, Some(10));
    assert_eq!(loaded_acad.checkpoints_count, 2);

    let acad_ops = vec![PatchOp {
        pointer: "/Clubs/999001/Prestige".to_string(),
        op: PatchOpKind::Set,
        value: Some(json!(0.88)),
    }];

    apply_patches_in_root(
        tmp.path(),
        ModKind::Academy2,
        SYNTHETIC_TAG,
        &loaded_acad.sha256,
        &acad_ops,
        SyncMode::LatestAndPinned,
    )
    .expect("apply acad with checkpoint sync");

    assert_eq!(
        read_gzip_json(&pinned_9)["Clubs"]["999001"]["Prestige"],
        json!(0.88)
    );
    assert_eq!(
        read_gzip_json(&latest_10)["Clubs"]["999001"]["Prestige"],
        json!(0.88)
    );
    assert_eq!(
        FileTime::from_last_modification_time(&fs::metadata(&pinned_9).expect("meta 9")),
        mtime_9
    );
    assert_eq!(
        FileTime::from_last_modification_time(&fs::metadata(&latest_10).expect("meta 10")),
        mtime_10
    );

    // Direction: negative state -147509, seq 38.
    let dir_ckpt = tmp
        .path()
        .join("Direction")
        .join(format!("hist-{SYNTHETIC_TAG}"))
        .join("2026213_-147509_38.json.gz");
    let mtime_38 = FileTime::from_unix_time(1_700_003_800, 0);
    filetime::set_file_mtime(&dir_ckpt, mtime_38).expect("set mtime 38");

    let loaded_dir =
        load_save_in_root(tmp.path(), ModKind::Direction, SYNTHETIC_TAG).expect("load dir");
    assert_eq!(loaded_dir.pinned_seqs, vec![38]);
    assert_eq!(loaded_dir.latest_seq, Some(38));

    apply_patches_in_root(
        tmp.path(),
        ModKind::Direction,
        SYNTHETIC_TAG,
        &loaded_dir.sha256,
        &[PatchOp {
            pointer: "/Clubs/999001/Trust".to_string(),
            op: PatchOpKind::Set,
            value: Some(json!(97)),
        }],
        SyncMode::LatestAndPinned,
    )
    .expect("apply dir with negative-state checkpoint");

    assert_eq!(
        read_gzip_json(&dir_ckpt)["Clubs"]["999001"]["Trust"],
        json!(97)
    );
    assert_eq!(
        FileTime::from_last_modification_time(&fs::metadata(&dir_ckpt).expect("meta 38")),
        mtime_38
    );
}

// 7. Backup + restore reproduces original files bit-for-bit (including checkpoint mtimes).
#[test]
fn test_7_backup_and_restore_bit_for_bit() {
    let tmp = setup_temp_synthetic();
    let acad_dir = tmp.path().join("Academy2");

    let hist_9 = acad_dir
        .join(format!("hist-{SYNTHETIC_TAG}"))
        .join("2026244_191928_9.json.gz");
    filetime::set_file_mtime(&hist_9, FileTime::from_unix_time(1_700_123_456, 0))
        .expect("set deterministic mtime");

    let before_snapshot = collect_tree_snapshot(&acad_dir);

    let loaded =
        load_save_in_root(tmp.path(), ModKind::Academy2, SYNTHETIC_TAG).expect("load acad");
    let applied = apply_patches_in_root(
        tmp.path(),
        ModKind::Academy2,
        SYNTHETIC_TAG,
        &loaded.sha256,
        &[PatchOp {
            pointer: "/Clubs/999001/Used".to_string(),
            op: PatchOpKind::Set,
            value: Some(json!(0)),
        }],
        SyncMode::LatestAndPinned,
    )
    .expect("apply patch");

    let mutated_snapshot = collect_tree_snapshot(&acad_dir);
    assert_ne!(before_snapshot, mutated_snapshot);

    let backups = backup::list_backups(tmp.path(), Some(SYNTHETIC_TAG)).expect("list backups");
    assert_eq!(backups.len(), 1);
    assert_eq!(backups[0].backup_id, applied.backup_id);
    assert_eq!(backups[0].diff_count, 1);

    let restored =
        backup::restore_backup(tmp.path(), &applied.backup_id).expect("restore backup");
    assert!(!restored.restored_files.is_empty());

    let after_restore_snapshot = collect_tree_snapshot(&acad_dir);
    assert_eq!(before_snapshot, after_restore_snapshot);
}

// 8. YYYYDDD day-stamp and year * 12 + month conversions pass leap-year edge cases (2024, 2026, 2028).
#[test]
fn test_8_date_and_month_encodings_leap_years() {
    // Verified examples from docs/heffem-enums.json
    let d_2026_180 = NaiveDate::from_ymd_opt(2026, 6, 29).unwrap();
    let d_2026_245 = NaiveDate::from_ymd_opt(2026, 9, 2).unwrap();
    assert_eq!(dates::day_stamp_to_date(2026180), Some(d_2026_180));
    assert_eq!(dates::date_to_day_stamp(d_2026_180), 2026180);
    assert_eq!(
        dates::format_day_stamp(2026180).as_deref(),
        Some("2026-06-29")
    );
    assert_eq!(dates::day_stamp_to_date(2026245), Some(d_2026_245));
    assert_eq!(dates::date_to_day_stamp(d_2026_245), 2026245);

    // Leap year 2024
    let d_2024_feb29 = NaiveDate::from_ymd_opt(2024, 2, 29).unwrap();
    let d_2024_dec31 = NaiveDate::from_ymd_opt(2024, 12, 31).unwrap();
    assert_eq!(dates::day_stamp_to_date(2024060), Some(d_2024_feb29));
    assert_eq!(dates::date_to_day_stamp(d_2024_feb29), 2024060);
    assert_eq!(dates::day_stamp_to_date(2024366), Some(d_2024_dec31));
    assert_eq!(dates::date_to_day_stamp(d_2024_dec31), 2024366);

    // Non-leap year 2026: day 366 is invalid
    assert_eq!(dates::day_stamp_to_date(2026366), None);
    assert_eq!(
        dates::day_stamp_to_date(2026365),
        NaiveDate::from_ymd_opt(2026, 12, 31)
    );

    // Leap year 2028
    let d_2028_feb29 = NaiveDate::from_ymd_opt(2028, 2, 29).unwrap();
    let d_2028_dec31 = NaiveDate::from_ymd_opt(2028, 12, 31).unwrap();
    assert_eq!(dates::day_stamp_to_date(2028060), Some(d_2028_feb29));
    assert_eq!(dates::date_to_day_stamp(d_2028_feb29), 2028060);
    assert_eq!(dates::day_stamp_to_date(2028366), Some(d_2028_dec31));
    assert_eq!(dates::date_to_day_stamp(d_2028_dec31), 2028366);

    // Month index: year * 12 + month (1-based)
    assert_eq!(dates::ym_to_month_index(2026, 6), Some(24318));
    assert_eq!(dates::month_index_to_ym(24318), Some((2026, 6)));
    assert_eq!(
        dates::format_month_index(24318).as_deref(),
        Some("2026-06")
    );
    assert_eq!(dates::ym_to_month_index(2026, 9), Some(24321));
    assert_eq!(dates::month_index_to_ym(24321), Some((2026, 9)));

    // Year-boundary edge cases (Jan & Dec)
    assert_eq!(dates::ym_to_month_index(2026, 1), Some(24313));
    assert_eq!(dates::month_index_to_ym(24313), Some((2026, 1)));
    assert_eq!(dates::ym_to_month_index(2026, 12), Some(24324));
    assert_eq!(dates::month_index_to_ym(24324), Some((2026, 12)));
    assert_eq!(dates::ym_to_month_index(2027, 1), Some(24325));
    assert_eq!(dates::month_index_to_ym(24325), Some((2027, 1)));
    assert_eq!(dates::ym_to_month_index(2026, 0), None);
    assert_eq!(dates::ym_to_month_index(2026, 13), None);
}
