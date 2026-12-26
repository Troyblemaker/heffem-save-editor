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
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Archive className="h-4 w-4 text-[var(--ink-secondary)]" strokeWidth={1.6} />
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ink-primary)]">
              Backup Snapshots
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="rounded-[2px] p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
              aria-label="Refresh backups"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                strokeWidth={1.6}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-[2px] p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
              aria-label="Close backup panel"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {activeTag ? (
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-rail)]/60 px-4 py-2 text-xs">
            <span className="truncate text-[var(--ink-secondary)]">
              {activeClubName ? (
                <>
                  <span className="font-medium text-[var(--ink-primary)]">{activeClubName}</span>{" "}
                  <span className="font-mono-tabular text-[var(--ink-muted)]">({activeTag})</span>
                </>
              ) : (
                <span className="font-mono-tabular">Career: {activeTag}</span>
              )}
            </span>
            <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-[var(--ink-primary)]">
              <input
                type="checkbox"
                checked={filterActiveTag}
                onChange={(e) => setFilterActiveTag(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#CFA349]"
              />
              Current career only
            </label>
          </div>
        ) : null}

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {error ? (
            <div className="rounded-[2px] border border-[var(--accent-danger)]/45 border-l-2 border-l-[var(--accent-danger)] bg-[var(--accent-danger)]/10 px-3 py-2 text-xs text-[var(--accent-danger)]">
              {error}
            </div>
          ) : null}

          {backups.length === 0 ? (
            <p className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--ink-muted)]">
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
                  className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink-primary)]">
                      {getModDisplayName(b.mod_kind)}
                      {clubName ? ` — ${clubName}` : ""}
                    </p>
                    <p className="font-mono-tabular mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                      {b.tag} · {b.created_at} · {b.diff_count} change(s)
                    </p>
                    <p className="font-mono-tabular mt-0.5 truncate text-[10px] text-[var(--ink-muted)]">
                      {b.backup_id}
                    </p>
                  </div>

                  <div className="mt-2.5 flex items-center justify-end gap-2">
                    {confirmId === b.backup_id ? (
                      <>
                        <span className="text-[11px] text-[var(--accent-danger)]">
                          Overwrite current save files?
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          disabled={restoringId !== null}
                          className="h-[26px] rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRestore(b)}
                          disabled={restoringId !== null}
                          className="h-[26px] rounded-[2px] border border-[var(--accent-danger)]/60 bg-[var(--accent-danger)]/15 px-2.5 text-[11px] font-medium text-[var(--accent-danger)] transition-colors hover:bg-[var(--accent-danger)]/25"
                        >
                          {restoringId === b.backup_id ? "Restoring..." : "Confirm Restore"}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmId(b.backup_id)}
                        className="inline-flex h-[26px] items-center gap-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--accent-ochre)]"
                      >
                        <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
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
