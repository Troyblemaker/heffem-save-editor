import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, FileJson, GraduationCap, Landmark } from "lucide-react";
import {
  checkFmRunning,
  discoverCareers,
  getActiveRoot,
  isTauriRuntime,
  loadSave,
  openExternalReleaseUrl,
  pickHeffemFolder,
  setActiveRoot,
} from "@/api/tauri";
import { BackupPanel } from "@/components/BackupPanel";
import { BottomStatusBar } from "@/components/BottomStatusBar";
import { DiffModal } from "@/components/DiffModal";
import { JsonTreeEditor } from "@/components/JsonTreeEditor";
import { TopHeaderBar, type ManualUpdateStatus } from "@/components/TopHeaderBar";
import { UpdateBanner } from "@/components/UpdateBanner";
import { FALLBACK_APP_VERSION, getAppVersion, RELEASES_URL } from "@/config/release";
import { getModDisplayName } from "@/data/fieldMeta";
import { AcademyEditor } from "@/features/academy/AcademyEditor";
import { DirectionEditor } from "@/features/direction/DirectionEditor";
import {
  checkForUpdates,
  formatManualUpdateStatus,
  getDismissedUpdateVersion,
  getUpdateCheckOnStartup,
  setDismissedUpdateVersion,
  setUpdateCheckOnStartup,
  shouldShowUpdateBanner,
  type ReleaseInfo,
} from "@/lib/updateChecker";
import { useDirtyStore } from "@/state/dirtyStore";
import type {
  ApplyPatchesResponse,
  BackupEntry,
  CareerSummary,
  FmStatus,
  LoadSaveResponse,
  ModKind,
  RootInfo,
} from "@/types/ipc";
import { formatDayStamp } from "@/utils/dates";
import { scanUnsafeIntegers } from "@/utils/safeJson";

interface LoadedSession {
  tag: string;
  modKind: ModKind;
  meta: LoadSaveResponse;
  baseDoc: unknown;
  unsafeInts: Map<string, string>;
}

function formatError(err: unknown): string {
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

export function App() {
  const tauriAvailable = isTauriRuntime();
  const dirty = useDirtyStore();

  const [rootInfo, setRootInfo] = useState<RootInfo | null>(null);
  const [fmStatus, setFmStatus] = useState<FmStatus | null>(null);
  const [careers, setCareers] = useState<CareerSummary[]>([]);
  const [loadingCareers, setLoadingCareers] = useState(false);
  const [loadingSave, setLoadingSave] = useState(false);
  const [refreshingStatus, setRefreshingStatus] = useState(false);

  const [session, setSession] = useState<LoadedSession | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [bannerToast, setBannerToast] = useState<string | null>(null);

  const [diffOpen, setDiffOpen] = useState(false);
  const [backupsOpen, setBackupsOpen] = useState(false);
  const [developerMode, setDeveloperMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("heffem.developerMode") === "true";
    } catch {
      return false;
    }
  });
  const [appVersion, setAppVersion] = useState<string>(FALLBACK_APP_VERSION);
  const [updateCheckOnStartup, setUpdateCheckOnStartupState] = useState<boolean>(() =>
    getUpdateCheckOnStartup(),
  );
  const [dismissedUpdateVersion, setDismissedUpdateVersionState] = useState<string | null>(() =>
    getDismissedUpdateVersion(),
  );
  const [availableRelease, setAvailableRelease] = useState<ReleaseInfo | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [manualUpdateStatus, setManualUpdateStatus] = useState<ManualUpdateStatus | null>(null);

  const handleToggleDeveloperMode = useCallback((next: boolean) => {
    setDeveloperMode(next);
    try {
      window.localStorage.setItem("heffem.developerMode", String(next));
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }, []);

  const handleToggleUpdateCheckOnStartup = useCallback((next: boolean) => {
    setUpdateCheckOnStartupState(next);
    setUpdateCheckOnStartup(next);
  }, []);

  const handleDismissUpdateBanner = useCallback(() => {
    if (!availableRelease) return;
    setDismissedUpdateVersion(availableRelease.version);
    setDismissedUpdateVersionState(availableRelease.version);
  }, [availableRelease]);

  const handleManualCheckForUpdates = useCallback(async () => {
    setCheckingUpdates(true);
    try {
      const result = await checkForUpdates(appVersion);
      const text = formatManualUpdateStatus(result);
      if (result.status === "update_available") {
        setAvailableRelease(result.release);
        setDismissedUpdateVersion(null);
        setDismissedUpdateVersionState(null);
        setManualUpdateStatus({ text, tone: "ochre" });
      } else if (result.status === "up_to_date") {
        setAvailableRelease(null);
        setManualUpdateStatus({ text, tone: "positive" });
      } else {
        setManualUpdateStatus({ text, tone: "muted" });
      }
    } finally {
      setCheckingUpdates(false);
    }
  }, [appVersion]);

  const handleOpenReleaseUrl = useCallback((url: string) => {
    void openExternalReleaseUrl(url).catch((err) => {
      setStatusError(formatError(err));
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const version = await getAppVersion();
      if (cancelled) return;
      setAppVersion(version);
      if (!getUpdateCheckOnStartup()) return;
      const result = await checkForUpdates(version);
      if (cancelled) return;
      if (result.status === "update_available") {
        setAvailableRelease(result.release);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshRootAndCareers = useCallback(async () => {
    if (!tauriAvailable) return;
    setRefreshingStatus(true);
    setLoadingCareers(true);
    setStatusError(null);
    try {
      const [root, fm] = await Promise.all([getActiveRoot(), checkFmRunning()]);
      setRootInfo(root);
      setFmStatus(fm);
      if (root.exists) {
        const list = await discoverCareers();
        setCareers(list);
      } else {
        setCareers([]);
      }
    } catch (err) {
      setStatusError(formatError(err));
    } finally {
      setRefreshingStatus(false);
      setLoadingCareers(false);
    }
  }, [tauriAvailable]);

  useEffect(() => {
    void refreshRootAndCareers();
  }, [refreshRootAndCareers]);

  const openSave = useCallback(
    async (tag: string, modKind: ModKind, skipDirtyPrompt = false) => {
      if (!tauriAvailable) return;
      const clubLabel = careers.find((c) => c.tag === tag)?.club_name ?? tag;
      if (
        !skipDirtyPrompt &&
        dirty.count > 0 &&
        !window.confirm(
          `You have ${dirty.count} staged edit(s) pending. Discard them and load ${getModDisplayName(modKind)} (${clubLabel})?`,
        )
      ) {
        return;
      }

      setLoadingSave(true);
      setStatusError(null);
      try {
        const meta = await loadSave(modKind, tag);
        const baseDoc: unknown = JSON.parse(meta.raw_json);
        const unsafeInts = scanUnsafeIntegers(meta.raw_json);
        dirty.clearAll();
        setSession({ tag, modKind, meta, baseDoc, unsafeInts });
      } catch (err) {
        setStatusError(formatError(err));
      } finally {
        setLoadingSave(false);
      }
    },
    [tauriAvailable, dirty, careers],
  );

  const handleSelectFolder = useCallback(async () => {
    if (!tauriAvailable) return;
    try {
      const picked = await pickHeffemFolder();
      if (!picked) return;
      if (
        dirty.count > 0 &&
        !window.confirm(
          `Switch folder and discard ${dirty.count} staged edit(s)?`,
        )
      ) {
        return;
      }
      const updated = await setActiveRoot(picked);
      setRootInfo(updated);
      setSession(null);
      dirty.clearAll();
      setStatusError(null);
      if (updated.exists) {
        setLoadingCareers(true);
        const list = await discoverCareers();
        setCareers(list);
        setLoadingCareers(false);
      } else {
        setCareers([]);
      }
    } catch (err) {
      setStatusError(formatError(err));
      setLoadingCareers(false);
    }
  }, [tauriAvailable, dirty]);

  const handleApplied = useCallback(
    (result: ApplyPatchesResponse) => {
      setDiffOpen(false);
      setBannerToast(
        `Applied ${result.diffs.length} patch(es) to ${result.patched_files.length} file(s). Backup: ${result.backup_id}`,
      );
      if (session) {
        void openSave(session.tag, session.modKind, true);
      }
    },
    [session, openSave],
  );

  const handleRestored = useCallback(
    (entry: BackupEntry) => {
      setBackupsOpen(false);
      setBannerToast(
        `Restored backup ${entry.backup_id} (${getModDisplayName(entry.mod_kind)} · ${entry.tag}).`,
      );
      if (session && session.tag === entry.tag && session.modKind === entry.mod_kind) {
        void openSave(session.tag, session.modKind, true);
      } else {
        void refreshRootAndCareers();
      }
    },
    [session, openSave, refreshRootAndCareers],
  );

  const activeCareer =
    session !== null
      ? (careers.find((c) => c.tag === session.tag) ?? null)
      : null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <TopHeaderBar
        careers={careers}
        loadingCareers={loadingCareers}
        selectedTag={session?.tag ?? null}
        selectedMod={session?.modKind ?? null}
        tauriAvailable={tauriAvailable}
        stagedCount={dirty.count}
        developerMode={developerMode}
        appVersion={appVersion}
        updateCheckOnStartup={updateCheckOnStartup}
        checkingUpdates={checkingUpdates}
        manualUpdateStatus={manualUpdateStatus}
        onToggleDeveloperMode={handleToggleDeveloperMode}
        onToggleUpdateCheckOnStartup={handleToggleUpdateCheckOnStartup}
        onCheckForUpdates={() => void handleManualCheckForUpdates()}
        onOpenReleasesPage={() => handleOpenReleaseUrl(RELEASES_URL)}
        onSelectCareer={(tag, mod) => void openSave(tag, mod)}
        onRefreshCareers={() => void refreshRootAndCareers()}
        onOpenBackups={() => setBackupsOpen(true)}
        onOpenDiff={() => setDiffOpen(true)}
      />

      {availableRelease !== null &&
      shouldShowUpdateBanner(availableRelease.version, dismissedUpdateVersion) ? (
        <UpdateBanner
          currentVersion={appVersion}
          latestVersion={availableRelease.version}
          releaseUrl={availableRelease.htmlUrl}
          onViewRelease={handleOpenReleaseUrl}
          onDismiss={handleDismissUpdateBanner}
        />
      ) : null}

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {statusError ? (
          <div className="shrink-0 border-b border-[var(--accent-danger)]/50 bg-[var(--accent-danger)]/15 px-4 py-1.5 text-xs text-[var(--accent-danger)]">
            {statusError}
          </div>
        ) : null}

        {bannerToast ? (
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--accent-turf)]/45 bg-[var(--accent-turf)]/12 px-4 py-1.5 text-xs text-[var(--accent-turf)]">
            <span className="font-mono-tabular inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              {bannerToast}
            </span>
            <button
              type="button"
              onClick={() => setBannerToast(null)}
              className="text-[11px] text-[var(--ink-primary)] hover:underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {session ? (
          <>
            {session.meta.schema_warnings.length > 0 ? (
              <div className="shrink-0 border-b border-[var(--accent-ochre)]/45 bg-[var(--accent-ochre-dim)] px-4 py-1.5 text-xs text-[var(--accent-ochre)]">
                {session.meta.schema_warnings.map((w, idx) => (
                  <p key={idx} className="flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                    {w}
                  </p>
                ))}
              </div>
            ) : null}

            {session.modKind === "Academy2" ? (
              <AcademyEditor
                key={`${session.tag}-Academy2-${session.meta.sha256}`}
                baseDoc={session.baseDoc}
                dirty={dirty}
                showRawJson={developerMode}
                renderRawJson={() => (
                  <JsonTreeEditor
                    baseDoc={session.baseDoc}
                    unsafeInts={session.unsafeInts}
                    dirty={dirty}
                  />
                )}
              />
            ) : (
              <DirectionEditor
                key={`${session.tag}-Direction-${session.meta.sha256}`}
                baseDoc={session.baseDoc}
                dirty={dirty}
                showRawJson={developerMode}
                renderRawJson={() => (
                  <JsonTreeEditor
                    baseDoc={session.baseDoc}
                    unsafeInts={session.unsafeInts}
                    dirty={dirty}
                  />
                )}
              />
            )}
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 overflow-y-auto p-8 text-center">
              <div className="flex flex-col items-center gap-2">
                <FileJson className="h-8 w-8 text-[var(--ink-muted)]" strokeWidth={1.4} />
                <h1 className="text-sm font-semibold uppercase tracking-[0.06em] text-[var(--ink-primary)]">
                  {loadingSave ? "Loading save file..." : "Select a Career to Begin"}
                </h1>
                <p className="max-w-md text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Choose a career and mod ({getModDisplayName("Academy2")} or{" "}
                  {getModDisplayName("Direction")}) from the top header bar or below. All edits
                  are staged as lossless patches and previewed before backup &amp; apply.
                </p>
              </div>

              {!loadingSave && careers.length > 0 ? (
                <div className="grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {careers.map((career) => (
                    <div
                      key={career.tag}
                      className="flex flex-col gap-3 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-left"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                          {career.club_name ?? "Unnamed Career"}
                        </p>
                        <p className="font-mono-tabular mt-0.5 text-[11px] text-[var(--ink-muted)]">
                          {formatDayStamp(career.latest_day_stamp)} · {career.tag}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={!career.has_academy}
                          onClick={() => void openSave(career.tag, "Academy2")}
                          className="inline-flex h-[30px] items-center justify-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--accent-ochre)] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <GraduationCap className="h-[15px] w-[15px]" strokeWidth={1.6} />
                          Academy
                        </button>
                        <button
                          type="button"
                          disabled={!career.has_direction}
                          onClick={() => void openSave(career.tag, "Direction")}
                          className="inline-flex h-[30px] items-center justify-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--accent-ochre)] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Landmark className="h-[15px] w-[15px]" strokeWidth={1.6} />
                          Front Office
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
          </div>
        )}
      </main>

      <BottomStatusBar
        rootInfo={rootInfo}
        fmStatus={fmStatus}
        tauriAvailable={tauriAvailable}
        refreshing={refreshingStatus}
        stagedCount={dirty.count}
        selectedTag={session?.tag ?? null}
        selectedMod={session?.modKind ?? null}
        sessionMeta={session?.meta ?? null}
        unsafeIntsCount={session?.unsafeInts.size ?? 0}
        onRefresh={() => void refreshRootAndCareers()}
        onSelectFolder={() => void handleSelectFolder()}
        onRevertAll={() => dirty.clearAll()}
      />

      {session ? (
        <DiffModal
          open={diffOpen}
          modKind={session.modKind}
          tag={session.tag}
          clubName={activeCareer?.club_name ?? null}
          baseDoc={session.baseDoc}
          expectedSha256={session.meta.sha256}
          ops={dirty.ops}
          onClose={() => setDiffOpen(false)}
          onApplied={handleApplied}
        />
      ) : null}

      <BackupPanel
        open={backupsOpen}
        activeTag={session?.tag ?? null}
        careers={careers}
        onClose={() => setBackupsOpen(false)}
        onRestored={handleRestored}
      />
    </div>
  );
}
