import { useEffect, useRef, useState } from "react";
import {
  Archive,
  ChevronDown,
  ExternalLink,
  GitCompare,
  GraduationCap,
  Landmark,
  RefreshCw,
  Settings,
} from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { getModDisplayName } from "@/data/fieldMeta";
import { formatSemver } from "@/lib/updateChecker";
import type { CareerSummary, ModKind } from "@/types/ipc";
import { formatDayStamp } from "@/utils/dates";

export interface ManualUpdateStatus {
  text: string;
  tone: "neutral" | "positive" | "ochre" | "muted";
}

const UPDATE_STATUS_TONE_CLASS: Record<ManualUpdateStatus["tone"], string> = {
  neutral: "text-[var(--ink-secondary)]",
  positive: "text-[var(--accent-turf)]",
  ochre: "text-[var(--accent-ochre)]",
  muted: "text-[var(--ink-muted)]",
};

export function TopHeaderBar({
  careers,
  loadingCareers,
  selectedTag,
  selectedMod,
  tauriAvailable,
  stagedCount,
  developerMode,
  appVersion,
  updateCheckOnStartup,
  checkingUpdates,
  manualUpdateStatus,
  onToggleDeveloperMode,
  onToggleUpdateCheckOnStartup,
  onCheckForUpdates,
  onOpenReleasesPage,
  onSelectCareer,
  onRefreshCareers,
  onOpenBackups,
  onOpenDiff,
}: {
  careers: readonly CareerSummary[];
  loadingCareers: boolean;
  selectedTag: string | null;
  selectedMod: ModKind | null;
  tauriAvailable: boolean;
  stagedCount: number;
  developerMode: boolean;
  appVersion: string;
  updateCheckOnStartup: boolean;
  checkingUpdates: boolean;
  manualUpdateStatus: ManualUpdateStatus | null;
  onToggleDeveloperMode: (next: boolean) => void;
  onToggleUpdateCheckOnStartup: (next: boolean) => void;
  onCheckForUpdates: () => void;
  onOpenReleasesPage: () => void;
  onSelectCareer: (tag: string, modKind: ModKind) => void;
  onRefreshCareers: () => void;
  onOpenBackups: () => void;
  onOpenDiff: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  const activeCareer =
    selectedTag !== null
      ? (careers.find((c) => c.tag === selectedTag) ?? null)
      : null;

  useEffect(() => {
    if (!menuOpen && !settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setSettingsOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (settingsOpen && settingsRef.current && !settingsRef.current.contains(target)) {
        setSettingsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onMouseDown);
    };
  }, [menuOpen, settingsOpen]);

  const handlePickCareer = (career: CareerSummary) => {
    setMenuOpen(false);
    let targetMod: ModKind;
    if (selectedMod === "Academy2" && career.has_academy) {
      targetMod = "Academy2";
    } else if (selectedMod === "Direction" && career.has_direction) {
      targetMod = "Direction";
    } else {
      targetMod = career.has_direction ? "Direction" : "Academy2";
    }
    onSelectCareer(career.tag, targetMod);
  };

  return (
    <header className="flex h-[44px] shrink-0 items-center border-b border-[var(--border-subtle)] bg-[var(--bg-rail)]">
      {/* Top-Left Brand Cell (196px × 44px flush over left rail) */}
      <div className="flex h-full w-[196px] shrink-0 items-center border-r border-[var(--border-subtle)] px-3">
        <AppLogo />
      </div>

      {/* Main Header Controls */}
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* Career Dropdown Switcher */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              onClick={() => {
                setSettingsOpen(false);
                setMenuOpen((prev) => !prev);
              }}
              className="inline-flex h-[30px] min-w-[210px] max-w-[380px] items-center justify-between gap-2.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-left text-xs transition-colors hover:border-[var(--accent-ochre)] focus:border-[var(--accent-ochre)] focus:outline-none"
            >
              {activeCareer ? (
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-medium text-[var(--ink-primary)]">
                    {activeCareer.club_name ?? "Unnamed Career"}
                  </span>
                  <span className="font-mono-tabular shrink-0 text-[11px] text-[var(--ink-secondary)]">
                    {formatDayStamp(activeCareer.latest_day_stamp)}
                  </span>
                  <span className="font-mono-tabular shrink-0 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                    {activeCareer.tag}
                  </span>
                </span>
              ) : selectedTag ? (
                <span className="font-mono-tabular truncate text-[var(--ink-primary)]">
                  {selectedTag}
                </span>
              ) : (
                <span className="text-[var(--ink-muted)]">
                  {loadingCareers ? "Scanning careers..." : "Select a career..."}
                </span>
              )}
              <ChevronDown
                className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]"
                strokeWidth={1.6}
              />
            </button>

            {menuOpen ? (
              <div
                role="listbox"
                aria-label="Discovered careers"
                className="absolute left-0 top-full z-40 mt-1.5 w-[380px] max-w-[calc(100vw-2rem)] rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
                  <span className="font-mono-tabular text-[11px] text-[var(--ink-secondary)]">
                    {careers.length} career(s) found
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshCareers}
                    disabled={loadingCareers}
                    className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] disabled:opacity-40"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${loadingCareers ? "animate-spin" : ""}`}
                      strokeWidth={1.6}
                    />
                    Rescan
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto p-1.5">
                  {careers.length === 0 ? (
                    <p className="px-2.5 py-3 text-xs text-[var(--ink-muted)]">
                      {loadingCareers
                        ? "Scanning folder..."
                        : "No Heffem Academy or Front Office saves found in this folder."}
                    </p>
                  ) : (
                    careers.map((career) => {
                      const isSelected = career.tag === selectedTag;
                      const disabled = !career.has_academy && !career.has_direction;
                      return (
                        <button
                          key={career.tag}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          disabled={disabled}
                          onClick={() => handlePickCareer(career)}
                          className={`flex w-full flex-col gap-1 rounded-[2px] border-l-2 px-2.5 py-2 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                            isSelected
                              ? "border-l-[var(--accent-ochre)] bg-[var(--accent-ochre-dim)] text-[var(--ink-primary)]"
                              : "border-l-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium">
                              {career.club_name ?? "Unnamed Career"}
                            </span>
                            <span className="font-mono-tabular shrink-0 text-[11px] text-[var(--ink-secondary)]">
                              {formatDayStamp(career.latest_day_stamp)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                            <span className="font-mono-tabular truncate">{career.tag}</span>
                            <span className="flex shrink-0 items-center gap-1">
                              {career.has_academy ? (
                                <span className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--ink-secondary)]">
                                  Academy
                                </span>
                              ) : null}
                              {career.has_direction ? (
                                <span className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--ink-secondary)]">
                                  Front Office
                                </span>
                              ) : null}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : null}
          </div>

          {/* Segmented Mod Switcher */}
          <div
            className="inline-flex h-[30px] shrink-0 items-center rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs"
            role="group"
            aria-label="Active mod"
          >
            <button
              type="button"
              disabled={!activeCareer?.has_academy}
              onClick={() => {
                if (activeCareer) onSelectCareer(activeCareer.tag, "Academy2");
              }}
              className={`inline-flex h-full items-center gap-1.5 rounded-[2px] px-2.5 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                selectedMod === "Academy2"
                  ? "bg-[var(--bg-elevated)] text-[var(--accent-ochre)] ring-1 ring-inset ring-[var(--accent-ochre)]/60"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <GraduationCap className="h-[15px] w-[15px]" strokeWidth={1.6} />
              <span>{getModDisplayName("Academy2")}</span>
            </button>
            <button
              type="button"
              disabled={!activeCareer?.has_direction}
              onClick={() => {
                if (activeCareer) onSelectCareer(activeCareer.tag, "Direction");
              }}
              className={`inline-flex h-full items-center gap-1.5 rounded-[2px] px-2.5 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                selectedMod === "Direction"
                  ? "bg-[var(--bg-elevated)] text-[var(--accent-ochre)] ring-1 ring-inset ring-[var(--accent-ochre)]/60"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Landmark className="h-[15px] w-[15px]" strokeWidth={1.6} />
              <span>{getModDisplayName("Direction")}</span>
            </button>
          </div>
        </div>

        {/* Right Actions: Backups, Settings, Review & Apply */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenBackups}
            disabled={!tauriAvailable}
            className="inline-flex h-[30px] items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--accent-ochre)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Archive className="h-[15px] w-[15px]" strokeWidth={1.6} />
            <span>Backups</span>
          </button>

          <div className="relative" ref={settingsRef}>
            <button
              type="button"
              aria-label="Editor settings"
              aria-haspopup="dialog"
              aria-expanded={settingsOpen}
              onClick={() => {
                setMenuOpen(false);
                setSettingsOpen((prev) => !prev);
              }}
              className={`inline-flex h-[30px] w-[30px] items-center justify-center rounded-[2px] border transition-colors ${
                settingsOpen || developerMode
                  ? "border-[var(--accent-ochre)] bg-[var(--bg-elevated)] text-[var(--accent-ochre)]"
                  : "border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--accent-ochre)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Settings className="h-[15px] w-[15px]" strokeWidth={1.6} />
            </button>

            {settingsOpen ? (
              <div
                role="dialog"
                aria-label="Editor settings"
                className="absolute right-0 top-full z-40 mt-1.5 w-80 rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-xs shadow-2xl"
              >
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
                  Settings
                </p>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 transition-colors hover:border-[var(--border-strong)]">
                  <input
                    type="checkbox"
                    checked={developerMode}
                    onChange={(e) => onToggleDeveloperMode(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#CFA349]"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="font-medium text-[var(--ink-primary)]">Developer Mode</span>
                    <span className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                      Reveal the Raw JSON tree tab for inspecting and editing unmapped save keys.
                    </span>
                  </span>
                </label>

                <div className="my-3 border-t border-[var(--border-subtle)]" />

                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
                    Updates
                  </p>
                  <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                    {formatSemver(appVersion)}
                  </span>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 transition-colors hover:border-[var(--border-strong)]">
                  <input
                    type="checkbox"
                    checked={updateCheckOnStartup}
                    onChange={(e) => onToggleUpdateCheckOnStartup(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#CFA349]"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="font-medium text-[var(--ink-primary)]">
                      Check for updates on startup
                    </span>
                    <span className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                      Read-only GitHub Releases check; turn off for strict offline mode.
                    </span>
                  </span>
                </label>

                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={checkingUpdates}
                    onClick={onCheckForUpdates}
                    className="inline-flex h-[28px] flex-1 items-center justify-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--accent-ochre)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${checkingUpdates ? "animate-spin" : ""}`}
                      strokeWidth={1.6}
                    />
                    <span>{checkingUpdates ? "Checking..." : "Check Now"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenReleasesPage}
                    className="inline-flex h-[28px] items-center justify-center gap-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-[11px] text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--ink-primary)]"
                  >
                    <span>GitHub Releases</span>
                    <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
                  </button>
                </div>

                {manualUpdateStatus ? (
                  <p
                    className={`font-mono-tabular mt-2 text-[11px] ${UPDATE_STATUS_TONE_CLASS[manualUpdateStatus.tone]}`}
                  >
                    {manualUpdateStatus.text}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onOpenDiff}
            disabled={!tauriAvailable || stagedCount === 0}
            className={`inline-flex h-[30px] items-center gap-1.5 rounded-[2px] border px-3 text-xs transition-colors disabled:cursor-not-allowed ${
              stagedCount > 0 && tauriAvailable
                ? "border-[var(--accent-ochre)] bg-[var(--accent-ochre)] font-semibold text-[#0E1411] hover:brightness-110"
                : "border-[var(--border-strong)] bg-[var(--bg-elevated)] font-medium text-[var(--ink-muted)]"
            }`}
          >
            <GitCompare className="h-[15px] w-[15px]" strokeWidth={1.6} />
            <span>Review &amp; Apply</span>
          </button>
        </div>
      </div>
    </header>
  );
}
