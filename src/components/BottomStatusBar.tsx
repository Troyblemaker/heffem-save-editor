import { useEffect, useRef, useState } from "react";
import {
  FolderOpen,
  Info,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { getModDisplayName } from "@/data/fieldMeta";
import type { FmStatus, LoadSaveResponse, ModKind, RootInfo } from "@/types/ipc";

export function BottomStatusBar({
  rootInfo,
  fmStatus,
  tauriAvailable,
  refreshing,
  stagedCount,
  selectedTag,
  selectedMod,
  sessionMeta,
  unsafeIntsCount,
  onRefresh,
  onSelectFolder,
  onRevertAll,
}: {
  rootInfo: RootInfo | null;
  fmStatus: FmStatus | null;
  tauriAvailable: boolean;
  refreshing: boolean;
  stagedCount: number;
  selectedTag: string | null;
  selectedMod: ModKind | null;
  sessionMeta: LoadSaveResponse | null;
  unsafeIntsCount: number;
  onRefresh: () => void;
  onSelectFolder: () => void;
  onRevertAll: () => void;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!detailsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDetailsOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (detailsRef.current && !detailsRef.current.contains(e.target as Node)) {
        setDetailsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onMouseDown);
    };
  }, [detailsOpen]);

  return (
    <footer className="flex h-[28px] shrink-0 items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-rail)] px-3 text-[11px]">
      {/* Left: Folder Mode Badge + Truncated Path + Change Folder */}
      <div className="flex min-w-0 items-center gap-2">
        {rootInfo ? (
          <span
            className={`inline-flex h-[18px] shrink-0 items-center gap-1 rounded-[2px] border px-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] ${
              rootInfo.is_sandbox
                ? "border-[var(--accent-turf)]/45 bg-[var(--accent-turf)]/12 text-[var(--accent-turf)]"
                : "border-[var(--accent-danger)]/55 bg-[var(--accent-danger)]/15 text-[var(--accent-danger)]"
            }`}
          >
            {rootInfo.is_sandbox ? (
              <ShieldCheck className="h-3 w-3" strokeWidth={1.7} />
            ) : (
              <ShieldAlert className="h-3 w-3" strokeWidth={1.7} />
            )}
            {rootInfo.is_sandbox ? "SANDBOX" : "LIVE HEFFEMMODS"}
          </span>
        ) : (
          <span className="inline-flex h-[18px] shrink-0 items-center rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            {tauriAvailable ? "LOADING ROOT" : "BROWSER PREVIEW"}
          </span>
        )}

        <span
          className="font-mono-tabular max-w-[420px] truncate text-[var(--ink-muted)]"
          title={rootInfo?.path ?? ""}
        >
          {rootInfo ? rootInfo.path : "Launch via `pnpm tauri dev` to connect Rust backend"}
        </span>

        <button
          type="button"
          onClick={onSelectFolder}
          disabled={!tauriAvailable}
          className="inline-flex h-[20px] shrink-0 items-center gap-1 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 text-[10px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <FolderOpen className="h-3 w-3" strokeWidth={1.6} />
          Change Folder
        </button>
      </div>

      {/* Right: fm.exe status, refresh, staged counter, Save Details popover */}
      <div className="flex shrink-0 items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              fmStatus === null
                ? "bg-[var(--ink-muted)]"
                : fmStatus.running
                  ? "bg-[var(--accent-danger)]"
                  : "bg-[var(--accent-turf)]"
            }`}
          />
          <span
            className={`font-mono-tabular ${
              fmStatus?.running
                ? "text-[var(--accent-danger)]"
                : fmStatus !== null
                  ? "text-[var(--accent-turf)]"
                  : "text-[var(--ink-muted)]"
            }`}
          >
            fm.exe:{" "}
            {fmStatus === null
              ? "—"
              : fmStatus.running
                ? `Running (${fmStatus.pids.join(", ")})`
                : "Closed"}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={!tauriAvailable || refreshing}
            className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-[2px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)] disabled:opacity-40"
            aria-label="Refresh FM27 process status"
          >
            <RefreshCw
              className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`}
              strokeWidth={1.6}
            />
          </button>
        </div>

        <span className="h-3.5 w-px bg-[var(--border-subtle)]" aria-hidden="true" />

        <div className="flex items-center gap-1.5">
          <span
            className={`font-mono-tabular ${
              stagedCount > 0 ? "font-medium text-[var(--accent-ochre)]" : "text-[var(--ink-muted)]"
            }`}
          >
            {stagedCount} staged
          </span>
          {stagedCount > 0 ? (
            <button
              type="button"
              onClick={onRevertAll}
              className="inline-flex h-[18px] items-center gap-1 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 text-[10px] text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-danger)]/60 hover:text-[var(--accent-danger)]"
            >
              <RotateCcw className="h-2.5 w-2.5" strokeWidth={1.6} />
              Discard
            </button>
          ) : null}
        </div>

        {sessionMeta && selectedTag && selectedMod ? (
          <>
            <span className="h-3.5 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
            <div className="relative" ref={detailsRef}>
              <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={detailsOpen}
                onClick={() => setDetailsOpen((prev) => !prev)}
                className={`inline-flex h-[20px] items-center gap-1 rounded-[2px] px-1.5 text-[11px] transition-colors ${
                  detailsOpen
                    ? "bg-[var(--bg-elevated)] text-[var(--accent-ochre)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <span>Save Details</span>
                <Info className="h-3 w-3" strokeWidth={1.6} />
              </button>

              {detailsOpen ? (
                <div
                  role="dialog"
                  aria-label="Technical save details"
                  className="absolute bottom-full right-0 z-40 mb-1.5 w-80 rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-xs shadow-2xl"
                >
                  <p className="mb-2 border-b border-[var(--border-subtle)] pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
                    Save Details
                  </p>
                  <dl className="font-mono-tabular space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="font-sans text-[var(--ink-muted)]">Mod</dt>
                      <dd className="font-sans text-[var(--ink-primary)]">
                        {getModDisplayName(selectedMod)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="font-sans text-[var(--ink-muted)]">File</dt>
                      <dd className="truncate text-[var(--ink-primary)]">tag-{selectedTag}.json</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="font-sans text-[var(--ink-muted)]">SHA-256</dt>
                      <dd
                        className="truncate text-[var(--ink-primary)]"
                        title={sessionMeta.sha256}
                      >
                        {sessionMeta.sha256.slice(0, 16)}…
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="font-sans text-[var(--ink-muted)]">Checkpoints</dt>
                      <dd className="text-[var(--ink-primary)]">{sessionMeta.checkpoints_count}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="font-sans text-[var(--ink-muted)]">Latest sequence</dt>
                      <dd className="text-[var(--ink-primary)]">{sessionMeta.latest_seq ?? "—"}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="font-sans text-[var(--ink-muted)]">Pinned sequences</dt>
                      <dd className="text-right text-[var(--ink-primary)]">
                        {sessionMeta.pinned_seqs.length > 0
                          ? sessionMeta.pinned_seqs.join(", ")
                          : "None"}
                      </dd>
                    </div>
                    {unsafeIntsCount > 0 ? (
                      <div className="flex items-center justify-between gap-2">
                        <dt className="font-sans text-[var(--ink-muted)]">64-bit protected</dt>
                        <dd className="text-[var(--accent-turf)]">{unsafeIntsCount}</dd>
                      </div>
                    ) : null}
                  </dl>
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </div>
    </footer>
  );
}
