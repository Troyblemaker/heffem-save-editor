import { useState } from "react";
import {
  Briefcase,
  Building,
  Code2,
  Handshake,
  Landmark,
  Sliders,
} from "lucide-react";
import { ModeToggle, type EditorMode } from "@/components/ui/FormControls";
import { BoardRelationsTab } from "@/features/direction/BoardRelationsTab";
import { BuildingsStadiumTab } from "@/features/direction/BuildingsStadiumTab";
import { DirectionPresets } from "@/features/direction/DirectionPresets";
import { OwnershipWealthTab } from "@/features/direction/OwnershipWealthTab";
import { PartnersFansTab } from "@/features/direction/PartnersFansTab";
import { StaffCommercialTab } from "@/features/direction/StaffCommercialTab";
import type { DirtyStore } from "@/state/dirtyStore";
import { asRecord, asString } from "@/utils/safeJson";

export type DirectionTab = "board" | "ownership" | "buildings" | "staff" | "partners" | "raw";

export function DirectionEditor({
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

  const [tab, setTab] = useState<DirectionTab>("board");
  const activeTab: DirectionTab = !showRawJson && tab === "raw" ? "board" : tab;
  const [mode, setMode] = useState<EditorMode>("basic");

  if (!activeClubUid) {
    return (
      <div className="p-6 text-sm text-[#9CA3AF]">
        No clubs found inside this Heffem Front Office save file.
      </div>
    );
  }

  const tabs = [
    ["board", "Board & Relations", Sliders],
    ["ownership", "Ownership & Wealth", Landmark],
    ["buildings", "Buildings & Stadium", Building],
    ["staff", "Staff & Commercial", Briefcase],
    ["partners", "Partners & Fans", Handshake],
    ...(showRawJson ? ([["raw", "Raw JSON", Code2]] as const) : []),
  ] as const;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C38] bg-[#161920] px-4 py-2">
        <nav className="flex flex-wrap items-center gap-1" aria-label="Front Office sections">
          {tabs.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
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
              onChange={(e) => setSelectedClubUid(e.target.value)}
              className="font-mono-tabular rounded border border-[#262C38] bg-[#0F1115] px-2 py-1 text-xs text-[#E5E7EB]"
            >
              {clubUids.map((uid) => {
                const name = asString(asRecord(clubsObj[uid])?.["ActivatedClub"], uid);
                return (
                  <option key={uid} value={uid}>
                    {name} ({uid})
                  </option>
                );
              })}
            </select>
          ) : null}
          {activeTab !== "raw" ? <ModeToggle mode={mode} onChange={setMode} /> : null}
        </div>
      </div>

      {activeTab !== "raw" ? (
        <DirectionPresets
          activeTab={activeTab}
          baseDoc={baseDoc}
          clubUid={activeClubUid}
          dirty={dirty}
        />
      ) : null}

      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "board" ? (
          <BoardRelationsTab
            baseDoc={baseDoc}
            clubUid={activeClubUid}
            mode={mode}
            dirty={dirty}
          />
        ) : null}
        {activeTab === "ownership" ? (
          <OwnershipWealthTab
            baseDoc={baseDoc}
            clubUid={activeClubUid}
            mode={mode}
            dirty={dirty}
          />
        ) : null}
        {activeTab === "buildings" ? (
          <BuildingsStadiumTab
            baseDoc={baseDoc}
            clubUid={activeClubUid}
            mode={mode}
            dirty={dirty}
          />
        ) : null}
        {activeTab === "staff" ? (
          <StaffCommercialTab
            baseDoc={baseDoc}
            clubUid={activeClubUid}
            mode={mode}
            dirty={dirty}
          />
        ) : null}
        {activeTab === "partners" ? (
          <PartnersFansTab
            baseDoc={baseDoc}
            clubUid={activeClubUid}
            mode={mode}
            dirty={dirty}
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
