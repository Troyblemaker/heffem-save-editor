import { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, RefreshCw, RotateCcw, X } from "lucide-react";
import { listBackups, restoreBackup } from "@/api/tauri";
import { getModDisplayName } from "@/data/fieldMeta";
import type { BackupEntry, CareerSummary } from "@/types/ipc";

export function BackupPanel({
  open,
  activeTag,
  careers,
  onClose,
  onRestored,
}: {
  open: boolean;
  activeTag: string | null;
  careers?: readonly CareerSummary[];
  onClose: () => void;
  onRestored: (backup: BackupEntry) => void;
}) {
  const [filterActiveTag, setFilterActiveTag] = useState(true);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clubNamesByTag = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of careers ?? []) {
      if (c.club_name) map.set(c.tag, c.club_name);
    }
    return map;
  }, [careers]);

  const load = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const items = await listBackups(
        filterActiveTag && activeTag ? activeTag : undefined,
      );
      setBackups(items);
    } catch (err) {
      setError(
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : String(err),
      );
    } finally {
      setLoading(false);
    }
  }, [open, filterActiveTag, activeTag]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!open) return null;

  const handleRestore = async (entry: BackupEntry) => {
    setRestoringId(entry.backup_id);
    setError(null);
    try {
      await restoreBackup(entry.backup_id);
      setConfirmId(null);
      onRestored(entry);
    } catch (err) {
      setError(
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : String(err),
      );
    } finally {
      setRestoringId(null);
    }
  };

  const activeClubName = activeTag ? clubNamesByTag.get(activeTag) : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label="Backup snapshots"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#262C38] bg-[#161920] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#262C38] px-4 py-3">
          <div className="flex items-center gap-2">
            <Archive className="h-4 w-4 text-[#9CA3AF]" />
            <h2 className="text-sm font-semibold text-[#E5E7EB]">
              Backup Snapshots
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="rounded p-1 text-[#9CA3AF] hover:bg-[#1D222C] hover:text-[#E5E7EB]"
              aria-label="Refresh backups"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-[#9CA3AF] hover:bg-[#1D222C] hover:text-[#E5E7EB]"
              aria-label="Close backup panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {activeTag ? (
          <div className="flex items-center justify-between border-b border-[#262C38] px-4 py-2 text-xs">
            <span className="truncate text-[#9CA3AF]">
              {activeClubName ? (
                <>
                  <span className="font-medium text-[#E5E7EB]">{activeClubName}</span>{" "}
                  <span className="font-mono-tabular">({activeTag})</span>
                </>
              ) : (
                <span className="font-mono-tabular">Career: {activeTag}</span>
              )}
            </span>
            <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-[#E5E7EB]">
              <input
                type="checkbox"
                checked={filterActiveTag}
                onChange={(e) => setFilterActiveTag(e.target.checked)}
                className="accent-[#3B6EA5]"
              />
              Current career only
            </label>
          </div>
        ) : null}

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {error ? (
            <div className="rounded border border-[#B83232]/60 bg-[#B83232]/15 px-3 py-2 text-xs text-[#F2A7A7]">
              {error}
            </div>
          ) : null}

          {backups.length === 0 ? (
            <p className="rounded border border-[#262C38] bg-[#0F1115] p-4 text-xs text-[#9CA3AF]">
              {loading
                ? "Loading backups..."
                : "No snapshots found in _editor_backups/ yet. A snapshot is created automatically before every apply."}
            </p>
          ) : (
            backups.map((b) => {
              const clubName = clubNamesByTag.get(b.tag);
              return (
                <div
                  key={b.backup_id}
                  className="rounded border border-[#262C38] bg-[#0F1115] p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#E5E7EB]">
                        {getModDisplayName(b.mod_kind)}
                        {clubName ? ` — ${clubName}` : ""}
                      </p>
                      <p className="font-mono-tabular mt-0.5 text-[11px] text-[#9CA3AF]">
                        {b.tag} · {b.created_at} · {b.diff_count} change(s)
                      </p>
                      <p className="font-mono-tabular mt-0.5 truncate text-[10px] text-[#9CA3AF]/70">
                        {b.backup_id}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-end gap-2">
                    {confirmId === b.backup_id ? (
                      <>
                        <span className="text-[11px] text-[#E3B261]">
                          Restore this backup and overwrite current save files?
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          disabled={restoringId !== null}
                          className="rounded border border-[#262C38] px-2 py-1 text-[11px] text-[#9CA3AF] hover:text-[#E5E7EB]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRestore(b)}
                          disabled={restoringId !== null}
                          className="rounded border border-[#B7791F] bg-[#B7791F]/25 px-2.5 py-1 text-[11px] font-medium text-[#E3B261] hover:bg-[#B7791F]/35"
                        >
                          {restoringId === b.backup_id ? "Restoring..." : "Confirm Restore"}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmId(b.backup_id)}
                        className="inline-flex items-center gap-1 rounded border border-[#262C38] bg-[#161920] px-2.5 py-1 text-[11px] font-medium text-[#E5E7EB] hover:border-[#3B6EA5]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Restore
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
