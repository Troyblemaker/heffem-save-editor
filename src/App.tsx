import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Building2, CheckCircle2, FileJson, GraduationCap } from "lucide-react";
import {
  checkFmRunning,
  discoverCareers,
  getActiveRoot,
  isTauriRuntime,
  loadSave,
  pickHeffemFolder,
  setActiveRoot,
} from "@/api/tauri";
import { BackupPanel } from "@/components/BackupPanel";
import { CareerBar } from "@/components/CareerBar";
import { DiffModal } from "@/components/DiffModal";
import { JsonTreeEditor } from "@/components/JsonTreeEditor";
import { SafetyBanner } from "@/components/SafetyBanner";
import { getModDisplayName } from "@/data/fieldMeta";
import { AcademyEditor } from "@/features/academy/AcademyEditor";
import { DirectionEditor } from "@/features/direction/DirectionEditor";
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

  const handleToggleDeveloperMode = useCallback((next: boolean) => {
    setDeveloperMode(next);
    try {
      window.localStorage.setItem("heffem.developerMode", String(next));
    } catch {
      // Ignore storage errors in restricted contexts.
    }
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
    <div className="flex h-screen flex-col bg-[#0F1115] text-[#E5E7EB]">
      <SafetyBanner
        rootInfo={rootInfo}
        fmStatus={fmStatus}
        tauriAvailable={tauriAvailable}
        refreshing={refreshingStatus}
        stagedCount={dirty.count}
        developerMode={developerMode}
        onToggleDeveloperMode={handleToggleDeveloperMode}
        onRefresh={() => void refreshRootAndCareers()}
        onSelectFolder={() => void handleSelectFolder()}
        onRevertAll={() => dirty.clearAll()}
        onOpenBackups={() => setBackupsOpen(true)}
        onOpenDiff={() => setDiffOpen(true)}
      />

      <CareerBar
        careers={careers}
        loading={loadingCareers}
        selectedTag={session?.tag ?? null}
        selectedMod={session?.modKind ?? null}
        sessionMeta={session?.meta ?? null}
        unsafeIntsCount={session?.unsafeInts.size ?? 0}
        onSelect={(tag, mod) => void openSave(tag, mod)}
        onRefresh={() => void refreshRootAndCareers()}
      />

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {statusError ? (
          <div className="border-b border-[#B83232]/50 bg-[#B83232]/15 px-4 py-2 text-xs text-[#F2A7A7]">
            {statusError}
          </div>
        ) : null}

        {bannerToast ? (
          <div className="flex items-center justify-between border-b border-[#2F855A]/50 bg-[#2F855A]/15 px-4 py-2 text-xs text-[#7AC79E]">
            <span className="inline-flex items-center gap-1.5 font-mono-tabular">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {bannerToast}
            </span>
            <button
              type="button"
              onClick={() => setBannerToast(null)}
              className="text-[11px] text-[#E5E7EB] hover:underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {session ? (
          <>
            {session.meta.schema_warnings.length > 0 ? (
              <div className="border-b border-[#B7791F]/50 bg-[#B7791F]/15 px-4 py-2 text-xs text-[#E3B261]">
                {session.meta.schema_warnings.map((w, idx) => (
                  <p key={idx} className="flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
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
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="flex flex-col items-center gap-2">
              <FileJson className="h-8 w-8 text-[#9CA3AF]/60" />
              <h1 className="text-base font-medium text-[#E5E7EB]">
                {loadingSave ? "Loading save file..." : "Select a Career to Begin"}
              </h1>
              <p className="max-w-md text-xs text-[#9CA3AF]">
                Choose a career and mod ({getModDisplayName("Academy2")} or{" "}
                {getModDisplayName("Direction")}) from the switcher bar above. All edits are
                staged as lossless patches and previewed before backup &amp; apply.
              </p>
            </div>

            {!loadingSave && careers.length > 0 ? (
              <div className="grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
                {careers.map((career) => (
                  <div
                    key={career.tag}
                    className="flex flex-col gap-2.5 rounded border border-[#262C38] bg-[#161920] p-3.5 text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#E5E7EB]">
                          {career.club_name ?? "Unnamed Career"}
                        </p>
                        <p className="font-mono-tabular mt-0.5 text-[11px] text-[#9CA3AF]">
                          {formatDayStamp(career.latest_day_stamp)} · {career.tag}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={!career.has_academy}
                        onClick={() => void openSave(career.tag, "Academy2")}
                        className="inline-flex items-center justify-center gap-1.5 rounded border border-[#262C38] bg-[#0F1115] px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] transition-colors hover:border-[#3B6EA5] hover:bg-[#1D222C] disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <GraduationCap className="h-3.5 w-3.5" />
                        Academy
                      </button>
                      <button
                        type="button"
                        disabled={!career.has_direction}
                        onClick={() => void openSave(career.tag, "Direction")}
                        className="inline-flex items-center justify-center gap-1.5 rounded border border-[#262C38] bg-[#0F1115] px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] transition-colors hover:border-[#3B6EA5] hover:bg-[#1D222C] disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Building2 className="h-3.5 w-3.5" />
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
