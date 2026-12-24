import { useState } from "react";
import { Award, Compass, Eye, RotateCcw, UserCheck } from "lucide-react";
import type { DirtyPatch, DirtyStore } from "@/state/dirtyStore";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asNumber, asRecord } from "@/utils/safeJson";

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

  // Hidden Character Hid[0..6] = 18.0, Hid[7] (Controversy) kept LOW at 2.0 (NEVER 20!).
  const curHid = asArray(dirty.getEffective(baseDoc, `${kidPtr}/Hid`));
  const hidLen = Math.max(8, curHid.length);
  for (let i = 0; i < hidLen; i++) {
    setField(["Hid", i], i === 7 ? 2.0 : 18.0);
  }

  return patches;
}

export function AcademyPresets({
  baseDoc,
  clubUid,
  selectedKidIndex,
  selectedKidLabel,
  dirty,
}: {
  baseDoc: unknown;
  clubUid: string;
  selectedKidIndex: number | null;
  selectedKidLabel: string | null;
  dirty: DirtyStore;
}) {
  const [toast, setToast] = useState<string | null>(null);

  const stageAndAnnounce = (label: string, patches: DirtyPatch[]) => {
    const count = dirty.stageBatch(patches);
    setToast(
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
    stageAndAnnounce("Reset Monthly Scouting Counters", patches);
  };

  const handleExtendNetwork = () => {
    const netPtr = buildPointer(["Clubs", clubUid, "Network"]);
    const network = asArray(dirty.getEffective(baseDoc, netPtr));
    const patches: DirtyPatch[] = [];
    network.forEach((item, idx) => {
      const rec = asRecord(item);
      if (!rec) return;
      const ptr = buildPointer(["Clubs", clubUid, "Network", idx, "Until"]);
      const currentUntil = asNumber(dirty.getEffective(baseDoc, ptr), asNumber(rec["Until"], 2026));
      patches.push({
        pointer: ptr,
        op: "set",
        oldValue: getByPointer(baseDoc, ptr),
        newValue: currentUntil + 5,
      });
    });
    stageAndAnnounce("Extend Partner Academies +5 Years", patches);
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

  const handleMaxSelectedKid = () => {
    if (selectedKidIndex === null) return;
    const patches = buildMaxKidPatches(baseDoc, dirty, clubUid, selectedKidIndex);
    stageAndAnnounce(
      `Max Selected Kid (${selectedKidLabel ?? `#${selectedKidIndex}`})`,
      patches,
    );
  };

  const btnCls =
    "inline-flex items-center gap-1.5 rounded border border-[#262C38] bg-[#161920] px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] transition-colors hover:border-[#3B6EA5] hover:bg-[#1D222C] disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="space-y-2 border-b border-[#262C38] bg-[#0F1115] px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
          Presets
        </span>
        <button type="button" onClick={handleMaxCentre} className={btnCls}>
          <Award className="h-3.5 w-3.5 text-[#3B6EA5]" />
          Max Centre &amp; Prestige
        </button>
        <button type="button" onClick={handleResetScouting} className={btnCls}>
          <RotateCcw className="h-3.5 w-3.5 text-[#3B6EA5]" />
          Reset Scouting Counters
        </button>
        <button type="button" onClick={handleExtendNetwork} className={btnCls}>
          <Compass className="h-3.5 w-3.5 text-[#3B6EA5]" />
          Extend Partners +5 Yrs
        </button>
        <button type="button" onClick={handleUnlockScouted} className={btnCls}>
          <Eye className="h-3.5 w-3.5 text-[#3B6EA5]" />
          Unlock Scouted Knowledge
        </button>
        <button
          type="button"
          onClick={handleMaxSelectedKid}
          disabled={selectedKidIndex === null}
          title={
            selectedKidIndex === null
              ? "Select a kid in the Kids tab first"
              : "Raises Talent/Det/Lead/Morale/Know/Hid[0..6] while keeping Hid[7] Controversy low (2.0)"
          }
          className={btnCls}
        >
          <UserCheck className="h-3.5 w-3.5 text-[#7AC79E]" />
          Max Selected Kid{selectedKidLabel ? `: ${selectedKidLabel}` : ""}
        </button>
      </div>
      {toast ? (
        <p className="font-mono-tabular text-[11px] text-[#7AC79E]">{toast}</p>
      ) : null}
    </div>
  );
}
