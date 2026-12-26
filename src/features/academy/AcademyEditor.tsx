import { useEffect, useState } from "react";
import { Braces, Globe, HeartHandshake, Shield, Users } from "lucide-react";
import { LeftSectionRail, type RailSectionItem } from "@/components/LeftSectionRail";
import { WorkspaceSubheader } from "@/components/WorkspaceSubheader";
import { type EditorMode } from "@/components/ui/FormControls";
import { AcademyPresets } from "@/features/academy/AcademyPresets";
import { ClubCentreTab } from "@/features/academy/ClubCentreTab";
import { FamiliesTab } from "@/features/academy/FamiliesTab";
import { KidsTab } from "@/features/academy/KidsTab";
import { NetworkTab } from "@/features/academy/NetworkTab";
import type { DirtyStore } from "@/state/dirtyStore";
import { buildPointer } from "@/utils/jsonPointer";
import { asArray, asNumber, asRecord, asString } from "@/utils/safeJson";

export type AcademyTab = "club" | "network" | "kids" | "families" | "raw";

const SECTION_TITLES: Record<AcademyTab, string> = {
  club: "CLUB & CENTRE",
  network: "NETWORK",
  kids: "KIDS",
  families: "FAMILIES & FMLIFE",
  raw: "RAW JSON",
};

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
  const [presetToast, setPresetToast] = useState<string | null>(null);

  useEffect(() => {
    setPresetToast(null);
  }, [activeTab, activeClubUid]);

  if (!activeClubUid) {
    return (
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <LeftSectionRail emptyMessage="No clubs found inside this Heffem Academy save file." />
        <div className="flex-1 p-6 text-sm text-[var(--ink-secondary)]">
          No clubs found inside this Heffem Academy save file.
        </div>
      </div>
    );
  }

  const networkCount = asArray(
    dirty.getEffective(baseDoc, buildPointer(["Clubs", activeClubUid, "Network"])),
  ).length;
  const kidsCount = asArray(
    dirty.getEffective(baseDoc, buildPointer(["Clubs", activeClubUid, "Kids"])),
  ).length;
  const lifeRequestsCount = asArray(
    dirty.getEffective(baseDoc, buildPointer(["LifeRequests"])),
  ).length;

  const railItems: RailSectionItem[] = [
    { id: "club", label: "Club & Centre", icon: Shield },
    { id: "network", label: "Network", icon: Globe, count: networkCount },
    { id: "kids", label: "Kids", icon: Users, count: kidsCount },
    {
      id: "families",
      label: "Families & FMLife",
      icon: HeartHandshake,
      count: lifeRequestsCount > 0 ? lifeRequestsCount : undefined,
    },
    ...(showRawJson
      ? [{ id: "raw", label: "Raw JSON", icon: Braces } satisfies RailSectionItem]
      : []),
  ];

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

  const showPresets =
    activeTab === "club" ||
    activeTab === "network" ||
    (activeTab === "kids" && activeKidIndex === null);

  const subheaderTitle =
    activeTab === "kids" && activeKidIndex !== null
      ? "KIDS · PLAYER DETAIL"
      : SECTION_TITLES[activeTab];

  const clubSelector =
    clubUids.length > 1 ? (
      <select
        aria-label="Select Club"
        value={activeClubUid}
        onChange={(e) => {
          setSelectedClubUid(e.target.value);
          setSelectedKidIndices(new Set());
          setActiveKidIndex(null);
        }}
        className="w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-ochre)] focus:outline-none"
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
    ) : undefined;

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <LeftSectionRail
        items={railItems}
        activeId={activeTab}
        ariaLabel="Academy sections"
        onSelect={(id) => {
          const next = id as AcademyTab;
          if (next === "kids" && activeKidIndex !== null) {
            setActiveKidIndex(null);
          }
          setTab(next);
        }}
        clubSelector={clubSelector}
        mode={mode}
        onModeChange={setMode}
        showModeToggle={activeTab !== "raw"}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-canvas)]">
        <WorkspaceSubheader
          title={subheaderTitle}
          actions={
            showPresets ? (
              <AcademyPresets
                activeTab={activeTab}
                baseDoc={baseDoc}
                clubUid={activeClubUid}
                selectedKidIndices={selectedKidIndices}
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
            (activeTab === "kids" && activeKidIndex === null) || activeTab === "raw"
              ? "flex min-h-0 flex-1 flex-col overflow-hidden"
              : "min-h-0 flex-1 overflow-y-auto p-5"
          }
        >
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
