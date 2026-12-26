import { useEffect, useRef, useState } from "react";
import {
  Building2,
  ChevronDown,
  GraduationCap,
  Info,
  RefreshCw,
} from "lucide-react";
import { getModDisplayName } from "@/data/fieldMeta";
import type { CareerSummary, LoadSaveResponse, ModKind } from "@/types/ipc";
import { formatDayStamp } from "@/utils/dates";

export function CareerBar({
  careers,
  loading,
  selectedTag,
  selectedMod,
  sessionMeta,
  unsafeIntsCount,
  onSelect,
  onRefresh,
}: {
  careers: readonly CareerSummary[];
  loading: boolean;
  selectedTag: string | null;
  selectedMod: ModKind | null;
  sessionMeta: LoadSaveResponse | null;
  unsafeIntsCount: number;
  onSelect: (tag: string, modKind: ModKind) => void;
  onRefresh: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);

  const activeCareer =
    selectedTag !== null
      ? (careers.find((c) => c.tag === selectedTag) ?? null)
      : null;

  useEffect(() => {
    if (!menuOpen && !detailsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setDetailsOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (detailsOpen && detailsRef.current && !detailsRef.current.contains(target)) {
        setDetailsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onMouseDown);
    };
  }, [menuOpen, detailsOpen]);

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
    onSelect(career.tag, targetMod);
  };

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#262C38] bg-[#161920] px-4 py-2">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {/* Career Dropdown Switcher */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            onClick={() => {
              setDetailsOpen(false);
              setMenuOpen((prev) => !prev);
            }}
            className="inline-flex min-w-[240px] max-w-[440px] items-center justify-between gap-3 rounded border border-[#262C38] bg-[#0F1115] px-3 py-1.5 text-left text-xs transition-colors hover:border-[#3B6EA5] focus:border-[#3B6EA5] focus:outline-none"
          >
            {activeCareer ? (
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate font-semibold text-[#E5E7EB]">
                  {activeCareer.club_name ?? "Unnamed Career"}
                </span>
                <span className="font-mono-tabular shrink-0 text-[#9CA3AF]">
                  {formatDayStamp(activeCareer.latest_day_stamp)}
                </span>
                <span className="font-mono-tabular shrink-0 rounded border border-[#262C38] bg-[#161920] px-1.5 py-0.5 text-[10px] text-[#9CA3AF]">
                  {activeCareer.tag}
                </span>
              </span>
            ) : selectedTag ? (
              <span className="font-mono-tabular truncate text-[#E5E7EB]">{selectedTag}</span>
            ) : (
              <span className="text-[#9CA3AF]">
                {loading ? "Scanning careers..." : "Select a career..."}
              </span>
            )}
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
          </button>

          {menuOpen ? (
            <div
              role="listbox"
              aria-label="Discovered careers"
              className="absolute left-0 top-full z-40 mt-1.5 w-[380px] max-w-[calc(100vw-2rem)] rounded border border-[#262C38] bg-[#161920] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#262C38] px-3 py-2">
                <span className="font-mono-tabular text-[11px] text-[#9CA3AF]">
                  {careers.length} career(s) found
                </span>
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={loading}
                  className="inline-flex items-center gap-1 rounded border border-[#262C38] bg-[#1D222C] px-2 py-0.5 text-[11px] text-[#E5E7EB] hover:border-[#3B6EA5] disabled:opacity-40"
                >
                  <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
                  Rescan
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto p-1.5">
                {careers.length === 0 ? (
                  <p className="px-2.5 py-3 text-xs text-[#9CA3AF]">
                    {loading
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
                        className={`flex w-full flex-col gap-1 rounded px-2.5 py-2 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          isSelected
                            ? "bg-[#3B6EA5]/20 text-[#E5E7EB] ring-1 ring-[#3B6EA5]/50"
                            : "text-[#E5E7EB] hover:bg-[#1D222C]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium">
                            {career.club_name ?? "Unnamed Career"}
                          </span>
                          <span className="font-mono-tabular shrink-0 text-[11px] text-[#9CA3AF]">
                            {formatDayStamp(career.latest_day_stamp)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
                          <span className="font-mono-tabular truncate">{career.tag}</span>
                          <span className="flex shrink-0 items-center gap-1">
                            {career.has_academy ? (
                              <span className="rounded border border-[#262C38] bg-[#0F1115] px-1.5 py-0.5 text-[10px]">
                                Academy
                              </span>
                            ) : null}
                            {career.has_direction ? (
                              <span className="rounded border border-[#262C38] bg-[#0F1115] px-1.5 py-0.5 text-[10px]">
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

        {/* Segmented Mod Toggle */}
        <div
          className="inline-flex rounded border border-[#262C38] bg-[#0F1115] p-0.5 text-xs"
          role="group"
          aria-label="Active mod"
        >
          <button
            type="button"
            disabled={!activeCareer?.has_academy}
            onClick={() => {
              if (activeCareer) onSelect(activeCareer.tag, "Academy2");
            }}
            className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
              selectedMod === "Academy2"
                ? "bg-[#3B6EA5] text-[#E5E7EB]"
                : "text-[#9CA3AF] hover:text-[#E5E7EB]"
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            {getModDisplayName("Academy2")}
          </button>
          <button
            type="button"
            disabled={!activeCareer?.has_direction}
            onClick={() => {
              if (activeCareer) onSelect(activeCareer.tag, "Direction");
            }}
            className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
              selectedMod === "Direction"
                ? "bg-[#3B6EA5] text-[#E5E7EB]"
                : "text-[#9CA3AF] hover:text-[#E5E7EB]"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            {getModDisplayName("Direction")}
          </button>
        </div>
      </div>

      {/* Save Details Popover */}
      {sessionMeta && selectedTag && selectedMod ? (
        <div className="relative" ref={detailsRef}>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={detailsOpen}
            onClick={() => {
              setMenuOpen(false);
              setDetailsOpen((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs transition-colors ${
              detailsOpen
                ? "border-[#3B6EA5] bg-[#1D222C] text-[#E5E7EB]"
                : "border-[#262C38] bg-[#0F1115] text-[#9CA3AF] hover:border-[#364054] hover:text-[#E5E7EB]"
            }`}
          >
            <Info className="h-3.5 w-3.5" />
            Save Details
          </button>

          {detailsOpen ? (
            <div
              role="dialog"
              aria-label="Technical save details"
              className="absolute right-0 top-full z-40 mt-1.5 w-80 rounded border border-[#262C38] bg-[#161920] p-3 text-xs shadow-2xl"
            >
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Save Details
              </p>
              <dl className="font-mono-tabular space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-sans text-[#9CA3AF]">Mod</dt>
                  <dd className="font-sans text-[#E5E7EB]">
                    {getModDisplayName(selectedMod)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-sans text-[#9CA3AF]">File</dt>
                  <dd className="truncate text-[#E5E7EB]">tag-{selectedTag}.json</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-sans text-[#9CA3AF]">SHA-256</dt>
                  <dd className="truncate text-[#E5E7EB]" title={sessionMeta.sha256}>
                    {sessionMeta.sha256.slice(0, 16)}…
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-sans text-[#9CA3AF]">Checkpoints</dt>
                  <dd className="text-[#E5E7EB]">{sessionMeta.checkpoints_count}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-sans text-[#9CA3AF]">Latest sequence</dt>
                  <dd className="text-[#E5E7EB]">{sessionMeta.latest_seq ?? "—"}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-sans text-[#9CA3AF]">Pinned sequences</dt>
                  <dd className="text-right text-[#E5E7EB]">
                    {sessionMeta.pinned_seqs.length > 0
                      ? sessionMeta.pinned_seqs.join(", ")
                      : "None"}
                  </dd>
                </div>
                {unsafeIntsCount > 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-sans text-[#9CA3AF]">64-bit protected</dt>
                    <dd className="text-[#7AC79E]">{unsafeIntsCount}</dd>
                  </div>
                ) : null}
              </dl>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
