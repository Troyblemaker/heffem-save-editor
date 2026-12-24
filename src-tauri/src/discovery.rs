use std::collections::{BTreeMap, HashMap};
use std::fs;
use std::path::{Path, PathBuf};

use serde_json::Value;

use crate::checkpoint;
use crate::error::EditorError;
use crate::models::{CareerSummary, RootInfo};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParsedPartyEntry {
    pub tag: String,
    pub hash: Option<String>,
    pub created_at: Option<String>,
    pub has_academy: bool,
    pub has_direction: bool,
    pub has_amicaux: bool,
}

/// Resolves the live `%LOCALAPPDATA%\HeffemMods` path on Windows when available.
fn live_heffem_dir() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(|base| PathBuf::from(base).join("HeffemMods"))
}

/// Resolves the workspace `fixtures/sandbox` folder for debug builds.
fn dev_sandbox_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .map(|root| root.join("fixtures").join("sandbox"))
        .unwrap_or_else(|| PathBuf::from("fixtures").join("sandbox"))
}

fn normalized_path_string(path: &Path) -> String {
    let candidate = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let text = candidate.to_string_lossy().to_string();
    let stripped = text.strip_prefix(r"\\?\").unwrap_or(&text);
    stripped.trim_end_matches(['\\', '/']).to_lowercase()
}

/// Returns whether the target path points to the live `%LOCALAPPDATA%\HeffemMods` directory.
pub fn is_sandbox_path(path: &Path) -> bool {
    let Some(live) = live_heffem_dir() else {
        return true;
    };
    normalized_path_string(path) != normalized_path_string(&live)
}

/// Resolves the active `HeffemMods` directory following safety precedence:
/// - Debug builds: UI override -> `HEFFEM_MODS_DIR` -> `<workspace>/fixtures/sandbox`
/// - Release builds: UI override -> `HEFFEM_MODS_DIR` -> `%LOCALAPPDATA%\HeffemMods`
pub fn resolve_active_root_path(override_path: &Option<PathBuf>) -> PathBuf {
    if let Some(path) = override_path {
        return path.clone();
    }
    if let Some(env_dir) = std::env::var_os("HEFFEM_MODS_DIR") {
        let env_path = PathBuf::from(env_dir);
        if !env_path.as_os_str().is_empty() {
            return env_path;
        }
    }
    if cfg!(debug_assertions) {
        return dev_sandbox_dir();
    }
    live_heffem_dir().unwrap_or_else(dev_sandbox_dir)
}

pub fn resolve_active_root(override_path: &Option<PathBuf>) -> RootInfo {
    let path = resolve_active_root_path(override_path);
    let exists = path.is_dir();
    let is_sandbox = is_sandbox_path(&path);
    RootInfo {
        path: path.to_string_lossy().to_string(),
        is_sandbox,
        exists,
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
enum PartyMod {
    Academy,
    Direction,
    Amicaux,
}

fn parse_party_mod(raw: &str) -> Option<PartyMod> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "academy" | "academy2" => Some(PartyMod::Academy),
        "direction" => Some(PartyMod::Direction),
        "amicaux" => Some(PartyMod::Amicaux),
        _ => None,
    }
}

/// Parses `parties.txt` lines of the form:
/// - `<Mod>\th:<HEX8>\ton\t<YYYY-MM-DD HH:MM>`
/// - `<Mod>\ttag:<AA-BB-CC-DD-EE>\ton\t<YYYY-MM-DD HH:MM>`
pub fn parse_parties_txt(content: &str) -> BTreeMap<String, ParsedPartyEntry> {
    let mut hashes_by_mod_time: HashMap<(PartyMod, String), String> = HashMap::new();
    let mut hashes_by_time: HashMap<String, String> = HashMap::new();
    let mut raw_tags: Vec<(PartyMod, String, String)> = Vec::new();

    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let cols: Vec<&str> = trimmed.split('\t').collect();
        if cols.len() < 4 {
            continue;
        }
        let Some(party_mod) = parse_party_mod(cols[0]) else {
            continue;
        };
        let id_col = cols[1].trim();
        let timestamp = cols[3].trim().to_string();

        if let Some(hash) = id_col.strip_prefix("h:") {
            let hash_clean = hash.trim().to_string();
            if !hash_clean.is_empty() {
                hashes_by_mod_time.insert((party_mod, timestamp.clone()), hash_clean.clone());
                hashes_by_time
                    .entry(timestamp)
                    .or_insert(hash_clean);
            }
        } else if let Some(tag) = id_col.strip_prefix("tag:") {
            let tag_clean = tag.trim().to_string();
            if !tag_clean.is_empty() {
                raw_tags.push((party_mod, tag_clean, timestamp));
            }
        }
    }

    let mut entries: BTreeMap<String, ParsedPartyEntry> = BTreeMap::new();
    for (party_mod, tag, timestamp) in raw_tags {
        let matched_hash = hashes_by_mod_time
            .get(&(party_mod, timestamp.clone()))
            .or_else(|| hashes_by_time.get(&timestamp))
            .cloned();

        let entry = entries.entry(tag.clone()).or_insert_with(|| ParsedPartyEntry {
            tag,
            hash: None,
            created_at: None,
            has_academy: false,
            has_direction: false,
            has_amicaux: false,
        });

        match party_mod {
            PartyMod::Academy => entry.has_academy = true,
            PartyMod::Direction => entry.has_direction = true,
            PartyMod::Amicaux => entry.has_amicaux = true,
        }

        if entry.hash.is_none() {
            entry.hash = matched_hash;
        }
        if !timestamp.is_empty() {
            match &entry.created_at {
                Some(existing) if existing.as_str() <= timestamp.as_str() => {}
                _ => entry.created_at = Some(timestamp),
            }
        }
    }

    entries
}

fn scan_mod_tags(mod_dir: &Path) -> Result<Vec<String>, EditorError> {
    if !mod_dir.is_dir() {
        return Ok(Vec::new());
    }
    let mut tags = Vec::new();
    for entry in fs::read_dir(mod_dir)? {
        let entry = entry?;
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if let Some(rest) = name.strip_prefix("tag-") {
            if let Some(tag) = rest.strip_suffix(".json") {
                if !tag.is_empty() {
                    tags.push(tag.to_string());
                }
            }
        }
    }
    tags.sort();
    tags.dedup();
    Ok(tags)
}

fn inspect_direction_metadata(path: &Path) -> (Option<String>, Option<i64>) {
    let Ok(raw) = fs::read(path) else {
        return (None, None);
    };
    let Ok(doc) = serde_json::from_slice::<Value>(&raw) else {
        return (None, None);
    };
    let Some(clubs) = doc.get("Clubs").and_then(|v| v.as_object()) else {
        return (None, None);
    };

    let mut club_name: Option<String> = None;
    let mut day_stamp: Option<i64> = None;

    for club in clubs.values() {
        if club_name.is_none() {
            if let Some(name) = club.get("ActivatedClub").and_then(|v| v.as_str()) {
                let trimmed = name.trim();
                if !trimmed.is_empty() {
                    club_name = Some(trimmed.to_string());
                }
            }
        }
        if let Some(activated) = club.get("Activated").and_then(|v| v.as_i64()) {
            day_stamp = Some(day_stamp.map_or(activated, |cur| cur.max(activated)));
        }
    }

    (club_name, day_stamp)
}

fn inspect_academy_day_stamp(path: &Path) -> Option<i64> {
    let raw = fs::read(path).ok()?;
    let doc = serde_json::from_slice::<Value>(&raw).ok()?;
    let clubs = doc.get("Clubs")?.as_object()?;
    let mut max_day: Option<i64> = None;
    for club in clubs.values() {
        if let Some(gap_day) = club.get("GapDay").and_then(|v| v.as_i64()) {
            max_day = Some(max_day.map_or(gap_day, |cur| cur.max(gap_day)));
        }
    }
    max_day
}

/// Merges `parties.txt` with direct directory scans of `Academy2\tag-*.json` and `Direction\tag-*.json`.
pub fn discover_careers(root: &Path) -> Result<Vec<CareerSummary>, EditorError> {
    if !root.is_dir() {
        return Err(EditorError::InvalidRoot(format!(
            "HeffemMods directory does not exist: {}",
            root.display()
        )));
    }

    let mut careers: BTreeMap<String, CareerSummary> = BTreeMap::new();

    let parties_path = root.join("parties.txt");
    if parties_path.is_file() {
        if let Ok(content) = fs::read_to_string(&parties_path) {
            for (tag, parsed) in parse_parties_txt(&content) {
                careers.insert(
                    tag.clone(),
                    CareerSummary {
                        tag,
                        hash: parsed.hash,
                        created_at: parsed.created_at,
                        has_academy: parsed.has_academy,
                        has_direction: parsed.has_direction,
                        has_amicaux: parsed.has_amicaux,
                        club_name: None,
                        latest_day_stamp: None,
                    },
                );
            }
        }
    }

    let academy_dir = root.join("Academy2");
    let direction_dir = root.join("Direction");

    for tag in scan_mod_tags(&academy_dir)? {
        let entry = careers.entry(tag.clone()).or_insert_with(|| CareerSummary {
            tag,
            hash: None,
            created_at: None,
            has_academy: false,
            has_direction: false,
            has_amicaux: false,
            club_name: None,
            latest_day_stamp: None,
        });
        entry.has_academy = true;
    }

    for tag in scan_mod_tags(&direction_dir)? {
        let entry = careers.entry(tag.clone()).or_insert_with(|| CareerSummary {
            tag,
            hash: None,
            created_at: None,
            has_academy: false,
            has_direction: false,
            has_amicaux: false,
            club_name: None,
            latest_day_stamp: None,
        });
        entry.has_direction = true;
    }

    // Hydrate actual file presence, club_name, and latest_day_stamp for every tag.
    for career in careers.values_mut() {
        let academy_json = academy_dir.join(format!("tag-{}.json", career.tag));
        let direction_json = direction_dir.join(format!("tag-{}.json", career.tag));
        career.has_academy = academy_json.is_file();
        career.has_direction = direction_json.is_file();

        let mut max_day: Option<i64> = None;

        if career.has_direction {
            let (club_name, dir_day) = inspect_direction_metadata(&direction_json);
            if club_name.is_some() {
                career.club_name = club_name;
            }
            if let Some(d) = dir_day {
                max_day = Some(max_day.map_or(d, |cur| cur.max(d)));
            }
            let dir_hist = direction_dir.join(format!("hist-{}", career.tag));
            if let Ok(summary) = checkpoint::summarize_checkpoints(&dir_hist) {
                if let Some(d) = summary.latest_day_stamp {
                    max_day = Some(max_day.map_or(d, |cur| cur.max(d)));
                }
            }
        }

        if career.has_academy {
            if let Some(d) = inspect_academy_day_stamp(&academy_json) {
                max_day = Some(max_day.map_or(d, |cur| cur.max(d)));
            }
            let acad_hist = academy_dir.join(format!("hist-{}", career.tag));
            if let Ok(summary) = checkpoint::summarize_checkpoints(&acad_hist) {
                if let Some(d) = summary.latest_day_stamp {
                    max_day = Some(max_day.map_or(d, |cur| cur.max(d)));
                }
            }
        }

        career.latest_day_stamp = max_day;
    }

    let mut list: Vec<CareerSummary> = careers.into_values().collect();
    list.sort_by(|a, b| {
        b.created_at
            .cmp(&a.created_at)
            .then_with(|| a.tag.cmp(&b.tag))
    });
    Ok(list)
}
