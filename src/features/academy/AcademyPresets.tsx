import { Award, Compass, Eye, RotateCcw, UserCheck } from "lucide-react";
import type { DirtyPatch, DirtyStore } from "@/state/dirtyStore";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asNumber, asRecord, asString } from "@/utils/safeJson";

export function buildMaxKidPatches(
  baseDoc: unknown,
  dirty: DirtyStore,
  clubUid: string,
  kidIndex: number,
): DirtyPatch[] {
  const kidPtr = buildPointer(["Clubs", clubUid, "Kids", kidIndex]);
  const patches: DirtyPatch[] = [];

  const setField = (sub: (string | number)[], nextVal: unknown) => {
    const ptr = `${kidPtr}${buildPointer(sub)}`;
    patches.push({
      pointer: ptr,
      op: "set",
      oldValue: getByPointer(baseDoc, ptr),
      newValue: nextVal,
    });
  };

  setField(["Talent"], 0.999);
  setField(["Det"], 20);
  setField(["Lead"], 20);
  setField(["Morale"], 95);
  setField(["Know"], 1.0);
  setField(["Strikes"], 0);
  setField(["Weak"], []);

  // Hidden Character: raise indices 0..6 to 18.0, keep index 7 (Controversy) LOW at 2.0.
  const curHid = asArray(dirty.getEffective(baseDoc, `${kidPtr}/Hid`));
  const hidLen = Math.max(8, curHid.length);
  for (let i = 0; i < hidLen; i++) {
    setField(["Hid", i], i === 7 ? 2.0 : 18.0);
  }

  return patches;
}

export function AcademyPresets({
  activeTab,
  baseDoc,
  clubUid,
  selectedKidIndices,
  dirty,
  onFeedback,
}: {
  activeTab: "club" | "network" | "kids";
  baseDoc: unknown;
  clubUid: string;
  selectedKidIndices: ReadonlySet<number>;
  dirty: DirtyStore;
  onFeedback: (msg: string) => void;
}) {
  const stageAndAnnounce = (label: string, patches: DirtyPatch[]) => {
    const count = dirty.stageBatch(patches);
    onFeedback(
      count > 0
        ? `Staged ${count} change(s) from "${label}". Review & Apply to save.`
        : `No changes needed for "${label}" (already at target values).`,
    );
  };

  const handleMaxCentre = () => {
    const patches: DirtyPatch[] = [];
    for (let i = 0; i < 5; i++) {
      const ptr = buildPointer(["Clubs", clubUid, "Poles", i]);
      patches.push({
        pointer: ptr,
        op: "set",
        oldValue: getByPointer(baseDoc, ptr),
        newValue: 4,
      });
    }
    const scalars: [string, unknown][] = [
      ["Prestige", 1.0],
      ["Works", 0],
      ["WorksDone", 0],
    ];
    for (const [key, val] of scalars) {
      const ptr = buildPointer(["Clubs", clubUid, key]);
      patches.push({
        pointer: ptr,
        op: "set",
        oldValue: getByPointer(baseDoc, ptr),
        newValue: val,
      });
    }
    stageAndAnnounce("Max Centre & Prestige", patches);
  };

  const handleResetScouting = () => {
    const patches: DirtyPatch[] = (["Used", "Watched"] as const).map((key) => {
      const ptr = buildPointer(["Clubs", clubUid, key]);
      return {
        pointer: ptr,
        op: "set" as const,
        oldValue: getByPointer(baseDoc, ptr),
        newValue: 0,
      };
    });
    stageAndAnnounce("Reset Scouting Counters", patches);
  };

  const handleExtendNetwork = () => {
    const netPtr = buildPointer(["Clubs", clubUid, "Network"]);
    const network = asArray(dirty.getEffective(baseDoc, netPtr));
    const patches: DirtyPatch[] = [];
    network.forEach((item, idx) => {
      const rec = asRecord(item);
      if (!rec) return;
      const ptr = buildPointer(["Clubs", clubUid, "Network", idx, "Until"]);
      const currentUntil = asNumber(
        dirty.getEffective(baseDoc, ptr),
        asNumber(rec["Until"], 2026),
      );
      patches.push({
        pointer: ptr,
        op: "set",
        oldValue: getByPointer(baseDoc, ptr),
        newValue: currentUntil + 5,
      });
    });
    stageAndAnnounce("Extend All Partners +5 Years", patches);
  };

  const handleUnlockScouted = () => {
    const kidsPtr = buildPointer(["Clubs", clubUid, "Kids"]);
    const kids = asArray(dirty.getEffective(baseDoc, kidsPtr));
    const patches: DirtyPatch[] = [];
    kids.forEach((kid, idx) => {
      const rec = asRecord(kid);
      if (!rec) return;
      const statePtr = buildPointer(["Clubs", clubUid, "Kids", idx, "State"]);
      const state = asNumber(dirty.getEffective(baseDoc, statePtr), asNumber(rec["State"], -1));
      if (state === 0) {
        const knowPtr = buildPointer(["Clubs", clubUid, "Kids", idx, "Know"]);
        patches.push({
          pointer: knowPtr,
          op: "set",
          oldValue: getByPointer(baseDoc, knowPtr),
          newValue: 1.0,
        });
      }
    });
    stageAndAnnounce("Unlock All Scouted Knowledge", patches);
  };

  const selectedCount = selectedKidIndices.size;
  const singleSelectedName = (() => {
    if (selectedCount !== 1) return null;
    const [idx] = Array.from(selectedKidIndices);
    if (idx === undefined) return null;
    const first = asString(
      dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Kids", idx, "First"])),
      "",
    );
    const last = asString(
      dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Kids", idx, "Last"])),
      "",
    );
    return `${first} ${last}`.trim() || `Kid #${idx + 1}`;
  })();

  const maxKidsButtonLabel =
    selectedCount === 1 && singleSelectedName
      ? `Max Selected: ${singleSelectedName}`
      : selectedCount > 1
        ? `Max Selected (${selectedCount})`
        : "Max Selected Kids";

  const handleMaxSelectedKids = () => {
    if (selectedCount === 0) return;
    const sorted = Array.from(selectedKidIndices).sort((a, b) => a - b);
    const patches: DirtyPatch[] = [];
    for (const idx of sorted) {
      patches.push(...buildMaxKidPatches(baseDoc, dirty, clubUid, idx));
    }
    const label =
      sorted.length === 1 && singleSelectedName
        ? `Max Selected Kid (${singleSelectedName})`
        : `Max Selected Kids (${sorted.length} players)`;
    stageAndAnnounce(label, patches);
  };

  const btnCls =
    "inline-flex h-[28px] items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--accent-ochre)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[var(--border-strong)] disabled:hover:text-[var(--ink-primary)]";

  return (
    <>
      {activeTab === "club" ? (
        <>
          <button type="button" onClick={handleMaxCentre} className={btnCls}>
            <Award className="h-3.5 w-3.5" strokeWidth={1.6} />
            Max Centre &amp; Prestige
          </button>
          <button type="button" onClick={handleResetScouting} className={btnCls}>
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
            Reset Scouting Counters
          </button>
        </>
      ) : null}

      {activeTab === "network" ? (
        <button type="button" onClick={handleExtendNetwork} className={btnCls}>
          <Compass className="h-3.5 w-3.5" strokeWidth={1.6} />
          Extend All Partners +5 Years
        </button>
      ) : null}

      {activeTab === "kids" ? (
        <>
          <button type="button" onClick={handleUnlockScouted} className={btnCls}>
            <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
            Unlock All Scouted
          </button>
          <button
            type="button"
            onClick={handleMaxSelectedKids}
            disabled={selectedCount === 0}
            title={
              selectedCount === 0
                ? "Select one or more players using the checkboxes in the Kids table first."
                : "Raises Talent, Determination, Leadership, Morale, Knowledge, and positive hidden traits while keeping Controversy low (2.0)."
            }
            className={btnCls}
          >
            <UserCheck className="h-3.5 w-3.5" strokeWidth={1.6} />
            {maxKidsButtonLabel}
          </button>
        </>
      ) : null}
    </>
  );
}
