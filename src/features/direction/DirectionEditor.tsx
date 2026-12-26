import { useEffect, useState } from "react";
import {
  Braces,
  Briefcase,
  Building2,
  Handshake,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";
import { LeftSectionRail, type RailSectionItem } from "@/components/LeftSectionRail";
import { WorkspaceSubheader } from "@/components/WorkspaceSubheader";
import { type EditorMode } from "@/components/ui/FormControls";
import { BoardRelationsTab } from "@/features/direction/BoardRelationsTab";
import { BuildingsStadiumTab } from "@/features/direction/BuildingsStadiumTab";
import { DirectionPresets } from "@/features/direction/DirectionPresets";
import { OwnershipWealthTab } from "@/features/direction/OwnershipWealthTab";
import { PartnersFansTab } from "@/features/direction/PartnersFansTab";
import { StaffCommercialTab } from "@/features/direction/StaffCommercialTab";
import type { DirtyStore } from "@/state/dirtyStore";
import { buildPointer } from "@/utils/jsonPointer";
import { asArray, asRecord, asString } from "@/utils/safeJson";

export type DirectionTab = "board" | "ownership" | "buildings" | "staff" | "partners" | "raw";

const SECTION_TITLES: Record<DirectionTab, string> = {
  board: "BOARD & RELATIONS",
  ownership: "OWNERSHIP & WEALTH",
  buildings: "BUILDINGS & STADIUM",
  staff: "STAFF & COMMERCIAL",
  partners: "PARTNERS & FANS",
  raw: "RAW JSON",
};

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
  const [presetToast, setPresetToast] = useState<string | null>(null);

  useEffect(() => {
    setPresetToast(null);
  }, [activeTab, activeClubUid]);

  if (!activeClubUid) {
    return (
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <LeftSectionRail emptyMessage="No clubs found inside this Heffem Front Office save file." />
        <div className="flex-1 p-6 text-sm text-[var(--ink-secondary)]">
          No clubs found inside this Heffem Front Office save file.
        </div>
      </div>
    );
  }

  const buildingsCount =
    asArray(dirty.getEffective(baseDoc, buildPointer(["Clubs", activeClubUid, "Buildings"])))
      .length +
    asArray(dirty.getEffective(baseDoc, buildPointer(["Clubs", activeClubUid, "Upgrades"])))
      .length +
    asArray(dirty.getEffective(baseDoc, buildPointer(["Clubs", activeClubUid, "StadiumWorks"])))
      .length;

  const partnersCount =
    Object.keys(
      asRecord(dirty.getEffective(baseDoc, buildPointer(["Clubs", activeClubUid, "Partners"]))) ??
        {},
    ).length +
    asArray(dirty.getEffective(baseDoc, buildPointer(["Clubs", activeClubUid, "FanGroups"])))
      .length;

  const railItems: RailSectionItem[] = [
    { id: "board", label: "Board & Relations", icon: SlidersHorizontal },
    { id: "ownership", label: "Ownership & Wealth", icon: Wallet },
    {
      id: "buildings",
      label: "Buildings & Stadium",
      icon: Building2,
      count: buildingsCount,
    },
    { id: "staff", label: "Staff & Commercial", icon: Briefcase },
    {
      id: "partners",
      label: "Partners & Fans",
      icon: Handshake,
      count: partnersCount,
    },
    ...(showRawJson
      ? [{ id: "raw", label: "Raw JSON", icon: Braces } satisfies RailSectionItem]
      : []),
  ];

  const clubSelector =
    clubUids.length > 1 ? (
      <select
        aria-label="Select Club"
        value={activeClubUid}
        onChange={(e) => setSelectedClubUid(e.target.value)}
        className="font-mono-tabular w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-ochre)] focus:outline-none"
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
    ) : undefined;

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <LeftSectionRail
        items={railItems}
        activeId={activeTab}
        ariaLabel="Front Office sections"
        onSelect={(id) => setTab(id as DirectionTab)}
        clubSelector={clubSelector}
        mode={mode}
        onModeChange={setMode}
        showModeToggle={activeTab !== "raw"}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-canvas)]">
        <WorkspaceSubheader
          title={SECTION_TITLES[activeTab]}
          actions={
            activeTab !== "raw" ? (
              <DirectionPresets
                activeTab={activeTab}
                baseDoc={baseDoc}
                clubUid={activeClubUid}
                dirty={dirty}
                onFeedback={setPresetToast}
              />
            ) : undefined
          }
        />

        {presetToast ? (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--accent-turf)]/10 px-5 py-1.5 text-[11px]">
            <p className="font-mono-tabular text-[var(--accent-turf)]">{presetToast}</p>
            <button
              type="button"
              onClick={() => setPresetToast(null)}
              className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        <div
          className={
            activeTab === "raw"
              ? "flex min-h-0 flex-1 flex-col overflow-hidden"
              : "min-h-0 flex-1 overflow-y-auto p-5"
          }
        >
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
              <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-xs text-[var(--ink-secondary)]">
                Raw JSON tree editor is unavailable.
              </div>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
