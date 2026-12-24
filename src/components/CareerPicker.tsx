import { Building2, GraduationCap, RefreshCw } from "lucide-react";
import type { CareerSummary, ModKind } from "@/types/ipc";
import { formatDayStamp } from "@/utils/dates";

export function CareerPicker({
  careers,
  loading,
  selectedTag,
  selectedMod,
  onSelect,
  onRefresh,
}: {
  careers: readonly CareerSummary[];
  loading: boolean;
  selectedTag: string | null;
  selectedMod: ModKind | null;
  onSelect: (tag: string, modKind: ModKind) => void;
  onRefresh: () => void;
}) {
  return (
    <aside className="flex w-72 shrink-0 flex-col border-r border-[#262C38] bg-[#161920]">
      <div className="flex items-center justify-between border-b border-[#262C38] px-3.5 py-2.5">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#E5E7EB]">
            Careers
          </h2>
          <p className="font-mono-tabular text-[11px] text-[#9CA3AF]">
            {careers.length} discovered
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="rounded border border-[#262C38] bg-[#1D222C] p-1.5 text-[#9CA3AF] hover:border-[#3B6EA5] hover:text-[#E5E7EB] disabled:opacity-40"
          aria-label="Rescan careers"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {careers.length === 0 ? (
          <p className="rounded border border-[#262C38] bg-[#0F1115] p-3 text-xs text-[#9CA3AF]">
            {loading
              ? "Scanning HeffemMods directory..."
              : "No Academy2 or Direction saves found in the active folder."}
          </p>
        ) : (
          careers.map((career) => {
            const isCareerActive = selectedTag === career.tag;
            return (
              <div
                key={career.tag}
                className={`rounded border p-2.5 transition-colors ${
                  isCareerActive
                    ? "border-[#3B6EA5]/70 bg-[#1D222C]"
                    : "border-[#262C38] bg-[#0F1115]/70 hover:border-[#364054]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#E5E7EB]">
                      {career.club_name ?? "Unnamed Career"}
                    </p>
                    <p className="font-mono-tabular truncate text-[11px] text-[#9CA3AF]">
                      {career.tag}
                      {career.hash ? ` · ${career.hash}` : ""}
                    </p>
                  </div>
                </div>

                <div className="font-mono-tabular mt-1.5 flex items-center justify-between text-[11px] text-[#9CA3AF]">
                  <span>Day: {formatDayStamp(career.latest_day_stamp)}</span>
                  {career.created_at ? <span>{career.created_at.slice(0, 10)}</span> : null}
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={!career.has_academy}
                    onClick={() => onSelect(career.tag, "Academy2")}
                    className={`inline-flex items-center justify-center gap-1 rounded border px-2 py-1 text-xs font-medium transition-colors ${
                      isCareerActive && selectedMod === "Academy2"
                        ? "border-[#3B6EA5] bg-[#3B6EA5] text-[#E5E7EB]"
                        : career.has_academy
                          ? "border-[#262C38] bg-[#161920] text-[#E5E7EB] hover:border-[#3B6EA5]"
                          : "cursor-not-allowed border-[#262C38]/50 bg-[#0F1115] text-[#9CA3AF]/40"
                    }`}
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    Academy2
                  </button>
                  <button
                    type="button"
                    disabled={!career.has_direction}
                    onClick={() => onSelect(career.tag, "Direction")}
                    className={`inline-flex items-center justify-center gap-1 rounded border px-2 py-1 text-xs font-medium transition-colors ${
                      isCareerActive && selectedMod === "Direction"
                        ? "border-[#3B6EA5] bg-[#3B6EA5] text-[#E5E7EB]"
                        : career.has_direction
                          ? "border-[#262C38] bg-[#161920] text-[#E5E7EB] hover:border-[#3B6EA5]"
                          : "cursor-not-allowed border-[#262C38]/50 bg-[#0F1115] text-[#9CA3AF]/40"
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Direction
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
