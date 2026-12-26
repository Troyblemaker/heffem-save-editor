import { useState } from "react";
import { Code2, Globe, HeartHandshake, Home, Users } from "lucide-react";
import { ModeToggle, type EditorMode } from "@/components/ui/FormControls";
import { AcademyPresets } from "@/features/academy/AcademyPresets";
import { ClubCentreTab } from "@/features/academy/ClubCentreTab";
import { FamiliesTab } from "@/features/academy/FamiliesTab";
import { KidsTab } from "@/features/academy/KidsTab";
import { NetworkTab } from "@/features/academy/NetworkTab";
import type { DirtyStore } from "@/state/dirtyStore";
import { buildPointer } from "@/utils/jsonPointer";
import { asArray, asNumber, asRecord, asString } from "@/utils/safeJson";

export type AcademyTab = "club" | "network" | "kids" | "families" | "raw";

export function AcademyEditor({
  baseDoc,
  dirty,
  showRawJson = false,
  renderRawJson,
}: {
  baseDoc: unknown;
  dirty: DirtyStore;
  showRawJson?: boolean;
  renderRawJson?: () => React.ReactNode;
}) {
  const clubsObj = asRecord(asRecord(baseDoc)?.["Clubs"]) ?? {};
  const clubUids = Object.keys(clubsObj);

  const [selectedClubUid, setSelectedClubUid] = useState<string>(clubUids[0] ?? "");
  const activeClubUid = clubUids.includes(selectedClubUid)
    ? selectedClubUid
    : (clubUids[0] ?? "");

  const [tab, setTab] = useState<AcademyTab>("club");
  const activeTab: AcademyTab = !showRawJson && tab === "raw" ? "club" : tab;
  const [mode, setMode] = useState<EditorMode>("basic");
  const [selectedKidIndices, setSelectedKidIndices] = useState<ReadonlySet<number>>(
    () => new Set(),
  );
  const [activeKidIndex, setActiveKidIndex] = useState<number | null>(null);

  if (!activeClubUid) {
    return (
      <div className="p-6 text-sm text-[#9CA3AF]">
        No clubs found inside this Heffem Academy save file.
      </div>
    );
  }

  const handleOpenKidById = (kidId: number) => {
    const kids = asArray(
      dirty.getEffective(baseDoc, buildPointer(["Clubs", activeClubUid, "Kids"])),
    );
    const foundIdx = kids.findIndex((_, idx) => {
      const idVal = asNumber(
        dirty.getEffective(baseDoc, buildPointer(["Clubs", activeClubUid, "Kids", idx, "Id"])),
        idx,
      );
      return idVal === kidId;
    });
    if (foundIdx === -1) return;
    setActiveKidIndex(foundIdx);
    setTab("kids");
  };

  const tabs = [
    ["club", "Club & Centre", Home],
    ["network", "Network", Globe],
    ["kids", "Kids", Users],
    ["families", "Families & FMLife", HeartHandshake],
    ...(showRawJson ? ([["raw", "Raw JSON", Code2]] as const) : []),
  ] as const;

  const showPresets =
    activeTab === "club" ||
    activeTab === "network" ||
    (activeTab === "kids" && activeKidIndex === null);

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C38] bg-[#161920] px-4 py-2">
        <nav className="flex flex-wrap items-center gap-1" aria-label="Academy sections">
          {tabs.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (id === "kids" && activeKidIndex !== null) {
                  setActiveKidIndex(null);
                }
                setTab(id);
              }}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === id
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
              aria-label="Select Club"
              value={activeClubUid}
              onChange={(e) => {
                setSelectedClubUid(e.target.value);
                setSelectedKidIndices(new Set());
                setActiveKidIndex(null);
              }}
              className="rounded border border-[#262C38] bg-[#0F1115] px-2 py-1 text-xs text-[#E5E7EB]"
            >
              {clubUids.map((uid) => {
                const name = asString(asRecord(clubsObj[uid])?.["AcademyName"], "");
                return (
                  <option key={uid} value={uid}>
                    {name ? `${name} (#${uid})` : `Club #${uid}`}
                  </option>
                );
              })}
            </select>
          ) : null}
          {activeTab !== "raw" ? <ModeToggle mode={mode} onChange={setMode} /> : null}
        </div>
      </div>

      {showPresets ? (
        <AcademyPresets
          activeTab={activeTab}
          baseDoc={baseDoc}
          clubUid={activeClubUid}
          selectedKidIndices={selectedKidIndices}
          dirty={dirty}
        />
      ) : null}

      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "club" ? (
          <ClubCentreTab
            baseDoc={baseDoc}
            clubUid={activeClubUid}
            mode={mode}
            dirty={dirty}
          />
        ) : null}
        {activeTab === "network" ? (
          <NetworkTab
            baseDoc={baseDoc}
            clubUid={activeClubUid}
            mode={mode}
            dirty={dirty}
          />
        ) : null}
        {activeTab === "kids" ? (
          <KidsTab
            baseDoc={baseDoc}
            clubUid={activeClubUid}
            mode={mode}
            dirty={dirty}
            selectedKidIndices={selectedKidIndices}
            onSelectionChange={setSelectedKidIndices}
            activeKidIndex={activeKidIndex}
            onOpenKid={setActiveKidIndex}
          />
        ) : null}
        {activeTab === "families" ? (
          <FamiliesTab
            baseDoc={baseDoc}
            clubUid={activeClubUid}
            mode={mode}
            dirty={dirty}
            onOpenKidById={handleOpenKidById}
          />
        ) : null}
        {activeTab === "raw" ? (
          renderRawJson ? (
            renderRawJson()
          ) : (
            <div className="rounded border border-[#262C38] bg-[#161920] p-6 text-xs text-[#9CA3AF]">
              Raw JSON tree editor is unavailable.
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
