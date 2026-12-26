import {
  Briefcase,
  Crown,
  Hammer,
  Handshake,
  Heart,
  RotateCcw,
  Wrench,
} from "lucide-react";
import { DIRECTION_ENUMS } from "@/data/enums";
import type { DirectionTab } from "@/features/direction/DirectionEditor";
import type { DirtyPatch, DirtyStore } from "@/state/dirtyStore";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asBool, asNumber, asRecord } from "@/utils/safeJson";

export function DirectionPresets({
  activeTab,
  baseDoc,
  clubUid,
  dirty,
  onFeedback,
}: {
  activeTab: Exclude<DirectionTab, "raw">;
  baseDoc: unknown;
  clubUid: string;
  dirty: DirtyStore;
  onFeedback: (msg: string) => void;
}) {
  const stageAndAnnounce = (label: string, patches: DirtyPatch[]) => {
    const count = dirty.stageBatch(patches);
    onFeedback(
      count > 0
        ? `Staged ${count} change(s) from "${label}". Review & Apply to save.`
        : `No changes needed for "${label}".`,
    );
  };

  const makeSet = (segs: (string | number)[], nextVal: unknown): DirtyPatch => {
    const ptr = buildPointer(["Clubs", clubUid, ...segs]);
    return {
      pointer: ptr,
      op: "set",
      oldValue: getByPointer(baseDoc, ptr),
      newValue: nextVal,
    };
  };

  const handleMaxRelations = () => {
    const patches: DirtyPatch[] = [
      makeSet(["City"], 100),
      makeSet(["Trust"], 100),
      makeSet(["Fans"], 100),
      makeSet(["Region"], 100),
      makeSet(["Federation"], 100),
      makeSet(["Comfort"], 100),
      makeSet(["Atmosphere"], 100),
      makeSet(["InCrisis"], false),
    ];
    stageAndAnnounce("Max All Relations & Atmosphere", patches);
  };

  const handleResetCooldowns = () => {
    const patches: DirtyPatch[] = [];

    for (const dictKey of ["RequestSeason", "GestureSeason"] as const) {
      const dict = asRecord(
        dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, dictKey])),
      );
      if (dict) {
        for (const [k, raw] of Object.entries(dict)) {
          const cur = asNumber(raw, 0);
          if (cur > 0) {
            patches.push(makeSet([dictKey, k], cur - 1));
          }
        }
      }
    }

    const parentAskPtr = buildPointer(["Clubs", clubUid, "ParentAskSeason"]);
    const parentAsk = dirty.getEffective(baseDoc, parentAskPtr);
    if (typeof parentAsk === "number" && parentAsk > 0) {
      patches.push(makeSet(["ParentAskSeason"], parentAsk - 1));
    }

    const affRefusedPtr = buildPointer(["Clubs", clubUid, "AffRefused"]);
    if (Array.isArray(getByPointer(baseDoc, affRefusedPtr))) {
      patches.push(makeSet(["AffRefused"], []));
    }

    stageAndAnnounce("Reset Annual Cooldowns", patches);
  };

  const handleUnlockMajorityControl = () => {
    const currentShares = asNumber(
      dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Shares"])),
      0,
    );
    const patches: DirtyPatch[] = [
      makeSet(["Shares"], Math.max(currentShares, DIRECTION_ENUMS.limits.majority_pct)),
      makeSet(["MadeUnsackable"], true),
    ];
    stageAndAnnounce("Unlock Majority Control (51% + Unsackable)", patches);
  };

  const handleCompleteWorksNextMonth = () => {
    const patches: DirtyPatch[] = [];

    // Upgrades[]: active (!Finished) -> Done = max(0, Months - 1), keeping Finished = false.
    const upgrades = asArray(
      dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Upgrades"])),
    );
    upgrades.forEach((item, idx) => {
      const rec = asRecord(item);
      if (!rec) return;
      const finished = asBool(
        dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Upgrades", idx, "Finished"])),
        false,
      );
      const cancelled = asBool(
        dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Upgrades", idx, "Cancelled"])),
        false,
      );
      if (!finished && !cancelled) {
        const months = asNumber(rec["Months"], 1);
        patches.push(makeSet(["Upgrades", idx, "Done"], Math.max(0, months - 1)));
      }
    });

    // StadiumWorks[]: active (!Finished) -> Done = max(0, Months - 1), keeping Finished = false.
    const stadiumWorks = asArray(
      dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "StadiumWorks"])),
    );
    stadiumWorks.forEach((item, idx) => {
      const rec = asRecord(item);
      if (!rec) return;
      const finished = asBool(
        dirty.getEffective(
          baseDoc,
          buildPointer(["Clubs", clubUid, "StadiumWorks", idx, "Finished"]),
        ),
        false,
      );
      const cancelled = asBool(
        dirty.getEffective(
          baseDoc,
          buildPointer(["Clubs", clubUid, "StadiumWorks", idx, "Cancelled"]),
        ),
        false,
      );
      if (!finished && !cancelled) {
        const months = asNumber(rec["Months"], 1);
        patches.push(makeSet(["StadiumWorks", idx, "Done"], Math.max(0, months - 1)));
      }
    });

    // Buildings[]: active (Building > 0) -> Done = max(0, Months - 1)
    const buildings = asArray(
      dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Buildings"])),
    );
    buildings.forEach((item, idx) => {
      const rec = asRecord(item);
      if (!rec) return;
      const building = asNumber(rec["Building"], 0);
      if (building > 0) {
        const months = asNumber(rec["Months"], 1);
        patches.push(makeSet(["Buildings", idx, "Done"], Math.max(0, months - 1)));
      }
    });

    stageAndAnnounce("Finish Active Works Next Month", patches);
  };

  const handleReopenStands = () => {
    const patches: DirtyPatch[] = [];
    for (let i = 0; i < 8; i++) {
      patches.push(makeSet(["StandAges", i], 0));
      patches.push(makeSet(["StandClosedUntil", i], 0));
    }
    stageAndAnnounce("Reopen Closed Stands & Zero Age", patches);
  };

  const handleMaxDirectorsDigital = () => {
    const patches: DirtyPatch[] = [];
    for (let i = 0; i < DIRECTION_ENUMS.limits.staff_posts; i++) {
      patches.push(makeSet(["Staff", i], DIRECTION_ENUMS.limits.staff_max));
    }
    patches.push(makeSet(["DigitalTeam"], 2));
    patches.push(makeSet(["SocialBoost"], 100));
    for (const platform of DIRECTION_ENUMS.social_platforms.items) {
      patches.push(makeSet(["PlatformBoost", platform], 30));
    }
    stageAndAnnounce("Max All Directors & Digital Reach", patches);
  };

  const handleMaxPartnersFansAffiliates = () => {
    const patches: DirtyPatch[] = [];

    const partners = asRecord(
      dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Partners"])),
    );
    if (partners) {
      for (const key of Object.keys(partners)) {
        patches.push(makeSet(["Partners", key, "Satisfaction"], 100));
      }
    }

    const fanGroups = asArray(
      dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "FanGroups"])),
    );
    fanGroups.forEach((_, idx) => {
      patches.push(makeSet(["FanGroups", idx, "Mood"], 100));
      patches.push(makeSet(["FanGroups", idx, "Radical"], 0));
    });

    const parentRel = asRecord(
      dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "ParentRelation"])),
    );
    if (parentRel) {
      for (const k of Object.keys(parentRel)) {
        patches.push(makeSet(["ParentRelation", k], 100));
      }
    }

    const affSat = asRecord(
      dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "AffiliateSat"])),
    );
    if (affSat) {
      for (const k of Object.keys(affSat)) {
        patches.push(makeSet(["AffiliateSat", k], 100));
      }
    }

    stageAndAnnounce("Max Partner, Fan & Affiliate Standing", patches);
  };

  const btnCls =
    "inline-flex h-[28px] items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--accent-ochre)]";

  return (
    <>
      {activeTab === "board" ? (
        <>
          <button type="button" onClick={handleMaxRelations} className={btnCls}>
            <Heart className="h-3.5 w-3.5" strokeWidth={1.6} />
            Max Relations &amp; Atmosphere
          </button>
          <button type="button" onClick={handleResetCooldowns} className={btnCls}>
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
            Reset Cooldowns
          </button>
        </>
      ) : null}

      {activeTab === "ownership" ? (
        <button type="button" onClick={handleUnlockMajorityControl} className={btnCls}>
          <Crown className="h-3.5 w-3.5" strokeWidth={1.6} />
          Unlock Majority (51% + Unsackable)
        </button>
      ) : null}

      {activeTab === "buildings" ? (
        <>
          <button
            type="button"
            onClick={handleCompleteWorksNextMonth}
            title="Advances active projects to one month before completion so Heffem applies the changes cleanly in FM27 next month."
            className={btnCls}
          >
            <Hammer className="h-3.5 w-3.5" strokeWidth={1.6} />
            Finish Works Next Month
          </button>
          <button type="button" onClick={handleReopenStands} className={btnCls}>
            <Wrench className="h-3.5 w-3.5" strokeWidth={1.6} />
            Reopen Closed Stands
          </button>
        </>
      ) : null}

      {activeTab === "staff" ? (
        <button type="button" onClick={handleMaxDirectorsDigital} className={btnCls}>
          <Briefcase className="h-3.5 w-3.5" strokeWidth={1.6} />
          Max Directors &amp; Digital
        </button>
      ) : null}

      {activeTab === "partners" ? (
        <button
          type="button"
          onClick={handleMaxPartnersFansAffiliates}
          className={btnCls}
        >
          <Handshake className="h-3.5 w-3.5" strokeWidth={1.6} />
          Max Partners, Fans &amp; Affiliates
        </button>
      ) : null}
    </>
  );
}
