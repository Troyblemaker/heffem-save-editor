use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System};

use crate::error::EditorError;
use crate::models::FmStatus;

/// Performs a case-insensitive process scan for `fm.exe`.
pub fn check_fm_running() -> FmStatus {
    let mut system = System::new();
    system.refresh_processes_specifics(
        ProcessesToUpdate::All,
        true,
        ProcessRefreshKind::nothing(),
    );

    let mut pids: Vec<u32> = system
        .processes()
        .iter()
        .filter_map(|(pid, process)| {
            let name = process.name().to_string_lossy();
            if name.eq_ignore_ascii_case("fm.exe") {
                Some(pid.as_u32())
            } else {
                None
            }
        })
        .collect();
    pids.sort_unstable();

    FmStatus {
        running: !pids.is_empty(),
        pids,
    }
}

/// Refuses write or restore operations while Football Manager 27 (`fm.exe`) is running.
pub fn ensure_fm_closed() -> Result<(), EditorError> {
    let status = check_fm_running();
    if status.running {
        return Err(EditorError::FmRunning { pids: status.pids });
    }
    Ok(())
}
