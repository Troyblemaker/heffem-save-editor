import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, FileCode2, ShieldAlert, X } from "lucide-react";
import { applyPatches, checkFmRunning, previewPatches } from "@/api/tauri";
import { formatDiffValue, getModDisplayName, resolvePointerMeta } from "@/data/fieldMeta";
import type {
  ApplyPatchesResponse,
  FmStatus,
  ModKind,
  PatchOp,
  PreviewPatchesResponse,
  SyncMode,
} from "@/types/ipc";

const SYNC_MODES: readonly { value: SyncMode; label: string; desc: string }[] = [
  {
    value: "LatestAndPinned",
    label: "Latest & Pinned Checkpoints (Recommended)",
    desc: "Updates the active save along with the latest and pinned history checkpoints so edits persist when reloading FM27.",
  },
  {
    value: "ActiveDayAndPinned",
    label: "All Checkpoints on Active In-Game Day",
    desc: "Updates the active save, every checkpoint from the current in-game day, and the latest pinned checkpoint.",
  },
  {
    value: "MainAndBakOnly",
    label: "Main Save File Only (Skip Checkpoints)",
    desc: "Updates only the main save and .bak file. Use only if you will not reload an existing FM27 save.",
  },
];

export function DiffModal({
  open,
  modKind,
  tag,
  clubName,
  baseDoc,
  expectedSha256,
  ops,
  onClose,
  onApplied,
}: {
  open: boolean;
  modKind: ModKind;
  tag: string;
  clubName?: string | null;
  baseDoc: unknown;
  expectedSha256: string;
  ops: PatchOp[];
  onClose: () => void;
  onApplied: (result: ApplyPatchesResponse) => void;
}) {
  const [syncMode, setSyncMode] = useState<SyncMode>("LatestAndPinned");
  const [preview, setPreview] = useState<PreviewPatchesResponse | null>(null);
  const [fmStatus, setFmStatus] = useState<FmStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runPreview = useCallback(async () => {
    if (!open || ops.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const [fm, prev] = await Promise.all([
        checkFmRunning(),
        previewPatches({
          mod_kind: modKind,
          tag,
          expected_sha256: expectedSha256,
          ops,
          sync_mode: syncMode,
        }),
      ]);
      setFmStatus(fm);
      setPreview(prev);
    } catch (err) {
      setError(formatError(err));
      setPreview(null);
    } finally {
      setLoading(false);
    }
  }, [open, modKind, tag, expectedSha256, ops, syncMode]);

  useEffect(() => {
    void runPreview();
  }, [runPreview]);

  if (!open) return null;

  const handleApply = async () => {
    setApplying(true);
    setError(null);
    try {
      const fm = await checkFmRunning();
      setFmStatus(fm);
      if (fm.running) {
        setError(
          `Football Manager 27 (fm.exe) is running (PID ${fm.pids.join(", ")}). Close FM27 first.`,
        );
        return;
      }
      const res = await applyPatches({
        mod_kind: modKind,
        tag,
        expected_sha256: expectedSha256,
        ops,
        sync_mode: syncMode,
      });
      onApplied(res);
    } catch (err) {
      setError(formatError(err));
    } finally {
      setApplying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Review and apply staged changes"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Review &amp; Apply Changes — {getModDisplayName(modKind)}
            </h2>
            <p className="font-mono-tabular text-xs text-[var(--ink-muted)]">
              {clubName ? `${clubName} · ` : ""}
              {tag} · {ops.length} staged change(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
            aria-label="Close diff modal"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {fmStatus?.running ? (
            <div className="flex items-start gap-2 rounded-[2px] border border-[var(--accent-danger)]/45 border-l-2 border-l-[var(--accent-danger)] bg-[var(--accent-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--accent-danger)]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} />
              <div>
                <p className="font-medium">FM27 is running (PID {fmStatus.pids.join(", ")})</p>
                <p className="mt-0.5 opacity-90">
                  Writes are blocked while fm.exe is open. Close FM27 and click Re-check.
                </p>
              </div>
            </div>
          ) : null}

          {error ? (
            <div className="rounded-[2px] border border-[var(--accent-danger)]/45 border-l-2 border-l-[var(--accent-danger)] bg-[var(--accent-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--accent-danger)]">
              {error}
            </div>
          ) : null}

          <fieldset className="space-y-1.5">
            <legend className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
              Checkpoint Sync Mode
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {SYNC_MODES.map((m) => (
                <label
                  key={m.value}
                  className={`flex cursor-pointer flex-col gap-1 rounded-[2px] border p-2.5 text-xs transition-colors ${
                    syncMode === m.value
                      ? "border-[var(--accent-ochre)] bg-[var(--accent-ochre-dim)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium text-[var(--ink-primary)]">
                    <input
                      type="radio"
                      name="sync_mode"
                      checked={syncMode === m.value}
                      onChange={() => setSyncMode(m.value)}
                      className="accent-[#CFA349]"
                    />
                    {m.label}
                  </div>
                  <span className="text-[11px] text-[var(--ink-secondary)]">{m.desc}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {preview?.warnings && preview.warnings.length > 0 ? (
            <div className="space-y-1 rounded-[2px] border border-[var(--accent-ochre)]/45 border-l-2 border-l-[var(--accent-ochre)] bg-[var(--accent-ochre-dim)] px-3.5 py-2.5 text-xs text-[var(--accent-ochre)]">
              <div className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.6} />
                Warnings ({preview.warnings.length})
              </div>
              <ul className="list-disc space-y-0.5 pl-4 text-[11px]">
                {preview.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div>
            <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
              Staged Changes ({preview?.diffs.length ?? ops.length})
            </h3>
            <div className="max-h-64 overflow-auto rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
                  <tr>
                    <th className="px-3 py-2">Field</th>
                    <th className="px-2 py-2">Op</th>
                    <th className="px-3 py-2">Old</th>
                    <th className="px-3 py-2">New</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-5 text-center text-[var(--ink-muted)]">
                        Running dry-run preview against disk...
                      </td>
                    </tr>
                  ) : preview ? (
                    preview.diffs.map((d, idx) => {
                      const resolved = resolvePointerMeta(modKind, d.pointer, baseDoc);
                      return (
                        <tr
                          key={`${d.pointer}-${idx}`}
                          className="transition-colors hover:bg-[var(--bg-surface)]/70"
                        >
                          <td className="max-w-md px-3 py-1.5" title={d.pointer}>
                            <div className="text-[var(--ink-primary)]">
                              <span className="text-[var(--ink-secondary)]">{resolved.group} → </span>
                              <span className="font-medium">{resolved.label}</span>
                            </div>
                            <div className="font-mono-tabular truncate text-[10px] text-[var(--ink-muted)]">
                              {d.pointer}
                            </div>
                          </td>
                          <td className="font-mono-tabular px-2 py-1.5 uppercase text-[var(--ink-muted)]">
                            {d.op}
                          </td>
                          <td className="font-mono-tabular px-3 py-1.5 text-[var(--ink-muted)]">
                            {formatDiffValue(modKind, d.pointer, d.old_value)}
                          </td>
                          <td className="font-mono-tabular px-3 py-1.5 text-[var(--accent-turf)]">
                            {formatDiffValue(modKind, d.pointer, d.new_value)}
                          </td>
                        </tr>
                      );
                    })
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          {preview ? (
            <div>
              <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
                Files to Update ({preview.target_files.length}) — Automatic Backup Created First
              </h3>
              <ul className="font-mono-tabular space-y-1 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-[11px] text-[var(--ink-secondary)]">
                {preview.target_files.map((f) => (
                  <li key={f} className="flex items-center gap-2 truncate">
                    <FileCode2
                      className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ochre)]"
                      strokeWidth={1.6}
                    />
                    <span className="truncate">{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-5 py-3">
          <button
            type="button"
            onClick={() => void runPreview()}
            disabled={loading || applying}
            className="h-[30px] rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--accent-ochre)] disabled:opacity-45"
          >
            Re-check
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={applying}
              className="h-[30px] rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] disabled:opacity-45"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleApply()}
              disabled={loading || applying || !preview || Boolean(fmStatus?.running)}
              className="inline-flex h-[30px] items-center gap-1.5 rounded-[2px] border border-[var(--accent-ochre)] bg-[var(--accent-ochre)] px-3.5 text-xs font-semibold text-[#0E1411] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:border-[var(--border-strong)] disabled:bg-[var(--bg-elevated)] disabled:font-medium disabled:text-[var(--ink-muted)]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.7} />
              {applying ? "Backing up & Applying..." : "Backup & Apply"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatError(err: unknown): string {
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}
