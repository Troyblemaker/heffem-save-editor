import { useEffect, useRef, useState } from "react";
import {
  Archive,
  FolderOpen,
  GitCompare,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { FmStatus, RootInfo } from "@/types/ipc";

export function SafetyBanner({
  rootInfo,
  fmStatus,
  tauriAvailable,
  refreshing,
  stagedCount,
  developerMode,
  onToggleDeveloperMode,
  onRefresh,
  onSelectFolder,
  onRevertAll,
  onOpenBackups,
  onOpenDiff,
}: {
  rootInfo: RootInfo | null;
  fmStatus: FmStatus | null;
  tauriAvailable: boolean;
  refreshing: boolean;
  stagedCount: number;
  developerMode: boolean;
  onToggleDeveloperMode: (next: boolean) => void;
  onRefresh: () => void;
  onSelectFolder: () => void;
  onRevertAll: () => void;
  onOpenBackups: () => void;
  onOpenDiff: () => void;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSettingsOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onMouseDown);
    };
  }, [settingsOpen]);
  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#262C38] bg-[#161920] px-4 py-2">
      <div className="flex min-w-0 items-center gap-2.5">
        {rootInfo ? (
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium tracking-wide ${
              rootInfo.is_sandbox
                ? "border-[#2F855A]/50 bg-[#2F855A]/15 text-[#7AC79E]"
                : "border-[#B7791F]/60 bg-[#B7791F]/20 text-[#E3B261]"
            }`}
          >
            {rootInfo.is_sandbox ? (
              <ShieldCheck className="h-3.5 w-3.5" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5" />
            )}
            {rootInfo.is_sandbox ? "SANDBOX" : "LIVE HEFFEMMODS"}
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[#262C38] bg-[#1D222C] px-2 py-0.5 text-xs font-medium text-[#9CA3AF]">
            {tauriAvailable ? "LOADING ROOT" : "BROWSER PREVIEW"}
          </span>
        )}

        <span
          className="font-mono-tabular max-w-md truncate text-xs text-[#9CA3AF]"
          title={rootInfo?.path ?? ""}
        >
          {rootInfo ? rootInfo.path : "Launch via `pnpm tauri dev` to connect Rust backend"}
        </span>

        <button
          type="button"
          onClick={onSelectFolder}
          disabled={!tauriAvailable}
          className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[#262C38] bg-[#1D222C] px-2.5 py-1 text-xs font-medium text-[#E5E7EB] transition-colors hover:border-[#3B6EA5] hover:bg-[#232936] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          Folder
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="flex items-center gap-1.5 rounded border border-[#262C38] bg-[#0F1115] px-2.5 py-1 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              fmStatus === null
                ? "bg-[#9CA3AF]"
                : fmStatus.running
                  ? "bg-[#B83232]"
                  : "bg-[#2F855A]"
            }`}
          />
          <span className="font-mono-tabular text-[#E5E7EB]">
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
            className="ml-1 rounded p-0.5 text-[#9CA3AF] hover:bg-[#1D222C] hover:text-[#E5E7EB] disabled:opacity-40"
            aria-label="Refresh FM27 process status"
          >
            <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>

        <span
          className={`font-mono-tabular rounded border px-2.5 py-1 text-xs ${
            stagedCount > 0
              ? "border-[#3B6EA5]/60 bg-[#3B6EA5]/15 text-[#E5E7EB]"
              : "border-[#262C38] bg-[#0F1115] text-[#9CA3AF]"
          }`}
        >
          {stagedCount} staged
        </span>

        {stagedCount > 0 ? (
          <button
            type="button"
            onClick={onRevertAll}
            className="inline-flex items-center gap-1 rounded border border-[#262C38] bg-[#1D222C] px-2 py-1 text-xs text-[#9CA3AF] hover:border-[#B83232]/60 hover:text-[#E5E7EB]"
          >
            <RotateCcw className="h-3 w-3" />
            Discard
          </button>
        ) : null}

        <button
          type="button"
          onClick={onOpenBackups}
          disabled={!tauriAvailable}
          className="inline-flex items-center gap-1.5 rounded border border-[#262C38] bg-[#1D222C] px-2.5 py-1 text-xs font-medium text-[#E5E7EB] hover:border-[#3B6EA5] disabled:opacity-45"
        >
          <Archive className="h-3.5 w-3.5" />
          Backups
        </button>

        <div className="relative" ref={settingsRef}>
          <button
            type="button"
            aria-label="Editor settings"
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen((prev) => !prev)}
            className={`inline-flex items-center justify-center rounded border p-1.5 transition-colors ${
              settingsOpen || developerMode
                ? "border-[#3B6EA5] bg-[#1D222C] text-[#E5E7EB]"
                : "border-[#262C38] bg-[#1D222C] text-[#9CA3AF] hover:border-[#3B6EA5] hover:text-[#E5E7EB]"
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
          </button>

          {settingsOpen ? (
            <div
              role="dialog"
              aria-label="Editor settings"
              className="absolute right-0 top-full z-40 mt-1.5 w-72 rounded border border-[#262C38] bg-[#161920] p-3 text-xs shadow-2xl"
            >
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Settings
              </p>
              <label className="flex cursor-pointer items-start gap-2.5 rounded border border-[#262C38] bg-[#0F1115] p-2.5 hover:border-[#364054]">
                <input
                  type="checkbox"
                  checked={developerMode}
                  onChange={(e) => onToggleDeveloperMode(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#3B6EA5]"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium text-[#E5E7EB]">Developer Mode</span>
                  <span className="text-[11px] leading-snug text-[#9CA3AF]">
                    Reveal the Raw JSON tree tab for inspecting and editing unmapped save keys.
                  </span>
                </span>
              </label>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onOpenDiff}
          disabled={!tauriAvailable || stagedCount === 0}
          className="inline-flex items-center gap-1.5 rounded border border-[#3B6EA5] bg-[#3B6EA5] px-3 py-1 text-xs font-medium text-[#E5E7EB] transition-colors hover:bg-[#467CB7] disabled:cursor-not-allowed disabled:border-[#262C38] disabled:bg-[#1D222C] disabled:text-[#9CA3AF]"
        >
          <GitCompare className="h-3.5 w-3.5" />
          Review &amp; Apply
        </button>
      </div>
    </header>
  );
}
