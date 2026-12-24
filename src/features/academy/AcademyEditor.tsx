import { useState } from "react";
import { Code2, Globe, HeartHandshake, Home, Users } from "lucide-react";
import { ModeToggle, type EditorMode } from "@/components/ui/FormControls";
import { AcademyPresets } from "@/features/academy/AcademyPresets";
import { ClubCentreTab } from "@/features/academy/ClubCentreTab";
import { FamiliesTab } from "@/features/academy/FamiliesTab";
import { KidsTab } from "@/features/academy/KidsTab";
import { NetworkTab } from "@/features/academy/NetworkTab";
import type { DirtyStore } from "@/state/dirtyStore";
import { asRecord } from "@/utils/safeJson";

type AcademyTab = "club" | "network" | "kids" | "families" | "raw";

export function AcademyEditor({
  baseDoc,
  dirty,
  renderRawJson,
}: {
  baseDoc: unknown;
  dirty: DirtyStore;
  renderRawJson?: () => React.ReactNode;
}) {
  const clubsObj = asRecord(asRecord(baseDoc)?.["Clubs"]) ?? {};
  const clubUids = Object.keys(clubsObj);

  const [selectedClubUid, setSelectedClubUid] = useState<string>(clubUids[0] ?? "");
  const activeClubUid = clubUids.includes(selectedClubUid)
    ? selectedClubUid
    : (clubUids[0] ?? "");

  const [tab, setTab] = useState<AcademyTab>("club");
  const [mode, setMode] = useState<EditorMode>("basic");
  const [selectedKidIndex, setSelectedKidIndex] = useState<number | null>(null);
  const [selectedKidLabel, setSelectedKidLabel] = useState<string | null>(null);

  if (!activeClubUid) {
    return (
      <div className="p-6 text-sm text-[#9CA3AF]">
        No Clubs found inside this Academy2 save file.
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <AcademyPresets
        baseDoc={baseDoc}
        clubUid={activeClubUid}
        selectedKidIndex={selectedKidIndex}
        selectedKidLabel={selectedKidLabel}
        dirty={dirty}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C38] bg-[#161920] px-4 py-2">
        <nav className="flex flex-wrap items-center gap-1" aria-label="Academy sections">
          {(
            [
              ["club", "Club & Centre", Home],
              ["network", "Network", Globe],
              ["kids", "Kids", Users],
              ["families", "Families & FMLife", HeartHandshake],
              ["raw", "Raw JSON", Code2],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === id
                  ? "bg-[#1D222C] text-[#E5E7EB] ring-1 ring-[#3B6EA5]/60"
                  : "text-[#9CA3AF] hover:bg-[#1D222C]/50 hover:text-[#E5E7EB]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          {clubUids.length > 1 ? (
            <select
              aria-label="Select Club UID"
              value={activeClubUid}
              onChange={(e) => {
                setSelectedClubUid(e.target.value);
                setSelectedKidIndex(null);
                setSelectedKidLabel(null);
              }}
              className="font-mono-tabular rounded border border-[#262C38] bg-[#0F1115] px-2 py-1 text-xs text-[#E5E7EB]"
            >
              {clubUids.map((uid) => (
                <option key={uid} value={uid}>
                  Club {uid}
                </option>
              ))}
            </select>
          ) : null}
          {tab !== "raw" ? <ModeToggle mode={mode} onChange={setMode} /> : null}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === "club" ? (
          <ClubCentreTab
            baseDoc={baseDoc}
            clubUid={activeClubUid}
            mode={mode}
            dirty={dirty}
          />
        ) : null}
        {tab === "network" ? (
          <NetworkTab baseDoc={baseDoc} clubUid={activeClubUid} dirty={dirty} />
        ) : null}
        {tab === "kids" ? (
          <KidsTab
            baseDoc={baseDoc}
            clubUid={activeClubUid}
            mode={mode}
            onModeChange={setMode}
            dirty={dirty}
            selectedKidIndex={selectedKidIndex}
            onSelectKid={(idx, label) => {
              setSelectedKidIndex(idx);
              setSelectedKidLabel(label);
            }}
          />
        ) : null}
        {tab === "families" ? (
          <FamiliesTab baseDoc={baseDoc} dirty={dirty} />
        ) : null}
        {tab === "raw" ? (
          renderRawJson ? (
            renderRawJson()
          ) : (
            <div className="rounded border border-[#262C38] bg-[#161920] p-6 text-xs text-[#9CA3AF]">
              Tier 3 Raw Typed JSON Tree Editor is scheduled for Milestone M4.
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
