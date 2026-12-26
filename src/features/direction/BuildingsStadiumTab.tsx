import { AlertTriangle } from "lucide-react";
import { DIRECTION_ENUMS, getBuildingMeta } from "@/data/enums";
import {
  DIRECTION_FIELD_META,
  FACILITY_LABELS,
  getFacilityUpgradeTitle,
  getStadiumWorkTitle,
  humanizeKey,
  STADIUM_WORK_LABELS,
  STAND_LABELS,
} from "@/data/fieldMeta";
import {
  FieldRow,
  FmCommittedBadge,
  NumberInput,
  SectionCard,
  SelectInput,
  TextInput,
  ToggleInput,
  type EditorMode,
} from "@/components/ui/FormControls";
import type { DirtyStore } from "@/state/dirtyStore";
import { formatDayStamp } from "@/utils/dates";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asBool, asNumber, asRecord, asString } from "@/utils/safeJson";

const FACILITY_OPTIONS = Object.entries(FACILITY_LABELS).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

const STADIUM_WORK_OPTIONS = Object.entries(STADIUM_WORK_LABELS).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

const STAND_OPTIONS = STAND_LABELS.map((label, id) => ({
  value: id,
  label,
}));

function metaOf(key: string) {
  return (
    DIRECTION_FIELD_META[key] ?? {
      label: humanizeKey(key),
      group: "Buildings & Stadium",
      tooltip: "",
    }
  );
}

export function BuildingsStadiumTab({
  baseDoc,
  clubUid,
  mode,
  dirty,
}: {
  baseDoc: unknown;
  clubUid: string;
  mode: EditorMode;
  dirty: DirtyStore;
}) {
  const ptr = (...segs: (string | number)[]) => buildPointer(["Clubs", clubUid, ...segs]);
  const getVal = (p: string) => dirty.getEffective(baseDoc, p);
  const setVal = (p: string, v: unknown) => dirty.stageSet(p, getByPointer(baseDoc, p), v);

  const buildings = asArray(getVal(ptr("Buildings")));
  const upgrades = asArray(getVal(ptr("Upgrades")));
  const stadiumWorks = asArray(getVal(ptr("StadiumWorks")));
  const standAges = asArray(getVal(ptr("StandAges")));
  const standClosed = asArray(getVal(ptr("StandClosedUntil")));

  const standAgeMeta = metaOf("StandAges");
  const standClosedMeta = metaOf("StandClosedUntil");
  const maintPaidMeta = metaOf("MaintenancePaid");
  const homeCapMeta = metaOf("HomeStadiumCap");

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded border border-[#B7791F]/50 bg-[#B7791F]/15 px-3.5 py-2.5 text-xs text-[#E3B261]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Never enable Mark as Finished on active upgrades or stadium works — doing so skips
          Heffem&apos;s completion script that writes changes into FM27. Set Months Completed to
          one less than Total Duration (or use Finish Active Works Next Month) instead.
        </span>
      </div>

      {/* Buildings */}
      <SectionCard
        title={`Club Buildings (${buildings.length})`}
        description="Club infrastructure facilities (Levels 0–3). Set Months Completed to one less than Total Duration to finish active builds next month."
      >
        {buildings.length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">No buildings constructed or in progress.</p>
        ) : (
          <div className="space-y-3">
            {buildings.map((raw, idx) => {
              const rec = asRecord(raw) ?? {};
              const slug = asString(rec["Key"], `building-${idx}`);
              const meta = getBuildingMeta(slug);
              const bPtr = (k: string) => ptr("Buildings", idx, k);
              const level = asNumber(getVal(bPtr("Level")), 0);
              const buildingTarget = asNumber(getVal(bPtr("Building")), 0);
              const months = asNumber(getVal(bPtr("Months")), 0);
              const done = asNumber(getVal(bPtr("Done")), 0);
              const currentTierLabel = level > 0 ? meta.levels[level - 1] : undefined;

              return (
                <div
                  key={idx}
                  className="rounded border border-[#262C38] bg-[#0F1115] p-3"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#E5E7EB]">{meta.name}</span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      {currentTierLabel ? (
                        <span className="text-[#9CA3AF]">Current: {currentTierLabel}</span>
                      ) : null}
                      {buildingTarget > 0 ? (
                        <span className="font-mono-tabular rounded border border-[#3B6EA5]/60 bg-[#3B6EA5]/15 px-2 py-0.5 text-[10px] font-medium text-[#E5E7EB]">
                          Under Construction ({done}/{months} mo)
                        </span>
                      ) : !currentTierLabel ? (
                        <span className="text-[#9CA3AF]">Not yet built</span>
                      ) : null}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {(
                      [
                        ["Level", 0, 3],
                        ["Building", 0, 3],
                        ["Months", 0, 120],
                        ["Done", 0, 120],
                        ["Cost", 0, 999_999_999],
                      ] as const
                    ).map(([f, min, max]) => {
                      const fMeta = metaOf(`Buildings.${f}`);
                      return (
                        <FieldRow
                          key={f}
                          label={fMeta.label}
                          tooltip={fMeta.tooltip}
                          badge={
                            f === "Level" && level > 0 && buildingTarget === 0 ? (
                              <FmCommittedBadge />
                            ) : undefined
                          }
                          dirty={dirty.isDirty(bPtr(f))}
                          onRevert={() => dirty.revertPointer(bPtr(f))}
                        >
                          <NumberInput
                            value={asNumber(getVal(bPtr(f)), 0)}
                            min={min}
                            max={max}
                            ariaLabel={`${meta.name} ${fMeta.label}`}
                            onChange={(v) => setVal(bPtr(f), v)}
                          />
                        </FieldRow>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Facility Upgrades */}
      <SectionCard
        title={`Facility Upgrades (${upgrades.length})`}
        description={`Training, youth, and corporate facility projects (rating 0–${DIRECTION_ENUMS.limits.max_facility}).`}
      >
        {upgrades.length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">No facility upgrades recorded.</p>
        ) : (
          <div className="space-y-3">
            {upgrades.map((_, idx) => {
              const uPtr = (k: string) => ptr("Upgrades", idx, k);
              const finished = asBool(getVal(uPtr("Finished")), false);
              const facilityId = asNumber(getVal(uPtr("Facility")), 0);
              const upgradeTitle = getFacilityUpgradeTitle(facilityId);
              const facilityMeta = metaOf("Upgrades.Facility");
              const finishedMeta = metaOf("Upgrades.Finished");
              const insuredMeta = metaOf("Upgrades.Insured");

              return (
                <div
                  key={idx}
                  className="rounded border border-[#262C38] bg-[#0F1115] p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-medium text-[#E5E7EB]">{upgradeTitle}</span>
                    {finished ? <FmCommittedBadge /> : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                    <FieldRow
                      label={facilityMeta.label}
                      tooltip={facilityMeta.tooltip}
                      dirty={dirty.isDirty(uPtr("Facility"))}
                      onRevert={() => dirty.revertPointer(uPtr("Facility"))}
                    >
                      <SelectInput
                        value={facilityId}
                        numeric
                        options={FACILITY_OPTIONS}
                        ariaLabel={`${upgradeTitle} ${facilityMeta.label}`}
                        onChange={(v) => setVal(uPtr("Facility"), v)}
                      />
                    </FieldRow>

                    {(
                      [
                        ["From", 0, DIRECTION_ENUMS.limits.max_facility],
                        ["Steps", 0, DIRECTION_ENUMS.limits.max_facility],
                        ["Months", 0, 120],
                        ["Done", 0, 120],
                        ["Cost", 0, 999_999_999],
                        ["Paid", 0, 999_999_999],
                        ["Risk", 0, 100],
                      ] as const
                    ).map(([f, min, max]) => {
                      const fMeta = metaOf(`Upgrades.${f}`);
                      return (
                        <FieldRow
                          key={f}
                          label={fMeta.label}
                          tooltip={fMeta.tooltip}
                          dirty={dirty.isDirty(uPtr(f))}
                          onRevert={() => dirty.revertPointer(uPtr(f))}
                        >
                          <NumberInput
                            value={asNumber(getVal(uPtr(f)), 0)}
                            min={min}
                            max={max}
                            ariaLabel={`${upgradeTitle} ${fMeta.label}`}
                            onChange={(v) => setVal(uPtr(f), v)}
                          />
                        </FieldRow>
                      );
                    })}

                    <FieldRow
                      label={finishedMeta.label}
                      tooltip={finishedMeta.tooltip}
                      caution={!finished}
                      hint="Keep Off on active upgrades"
                      dirty={dirty.isDirty(uPtr("Finished"))}
                      onRevert={() => dirty.revertPointer(uPtr("Finished"))}
                    >
                      <ToggleInput
                        checked={finished}
                        onChange={(v) => setVal(uPtr("Finished"), v)}
                      />
                    </FieldRow>

                    {mode === "advanced" ? (
                      <FieldRow
                        label={insuredMeta.label}
                        tooltip={insuredMeta.tooltip}
                        dirty={dirty.isDirty(uPtr("Insured"))}
                        onRevert={() => dirty.revertPointer(uPtr("Insured"))}
                      >
                        <ToggleInput
                          checked={asBool(getVal(uPtr("Insured")), false)}
                          onChange={(v) => setVal(uPtr("Insured"), v)}
                        />
                      </FieldRow>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Stadium Works */}
      <SectionCard title={`Stadium Works (${stadiumWorks.length})`}>
        {stadiumWorks.length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">No stadium works recorded.</p>
        ) : (
          <div className="space-y-3">
            {stadiumWorks.map((_, idx) => {
              const sPtr = (k: string) => ptr("StadiumWorks", idx, k);
              const finished = asBool(getVal(sPtr("Finished")), false);
              const kindId = asNumber(getVal(sPtr("Kind")), 0);
              const standId = asNumber(getVal(sPtr("Stand")), 0);
              const workTitle = getStadiumWorkTitle(kindId, standId);
              const kindMeta = metaOf("StadiumWorks.Kind");
              const standMeta = metaOf("StadiumWorks.Stand");
              const finishedMeta = metaOf("StadiumWorks.Finished");

              return (
                <div
                  key={idx}
                  className="rounded border border-[#262C38] bg-[#0F1115] p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-medium text-[#E5E7EB]">{workTitle}</span>
                    {finished ? <FmCommittedBadge /> : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                    <FieldRow
                      label={kindMeta.label}
                      tooltip={kindMeta.tooltip}
                      dirty={dirty.isDirty(sPtr("Kind"))}
                      onRevert={() => dirty.revertPointer(sPtr("Kind"))}
                    >
                      <SelectInput
                        value={kindId}
                        numeric
                        options={STADIUM_WORK_OPTIONS}
                        ariaLabel={`${workTitle} ${kindMeta.label}`}
                        onChange={(v) => setVal(sPtr("Kind"), v)}
                      />
                    </FieldRow>

                    <FieldRow
                      label={standMeta.label}
                      tooltip={standMeta.tooltip}
                      dirty={dirty.isDirty(sPtr("Stand"))}
                      onRevert={() => dirty.revertPointer(sPtr("Stand"))}
                    >
                      <SelectInput
                        value={standId}
                        numeric
                        options={STAND_OPTIONS}
                        ariaLabel={`${workTitle} ${standMeta.label}`}
                        onChange={(v) => setVal(sPtr("Stand"), v)}
                      />
                    </FieldRow>

                    {(["Months", "Done", "Cost", "Paid"] as const).map((f) => {
                      const fMeta = metaOf(`StadiumWorks.${f}`);
                      return (
                        <FieldRow
                          key={f}
                          label={fMeta.label}
                          tooltip={fMeta.tooltip}
                          dirty={dirty.isDirty(sPtr(f))}
                          onRevert={() => dirty.revertPointer(sPtr(f))}
                        >
                          <NumberInput
                            value={asNumber(getVal(sPtr(f)), 0)}
                            min={0}
                            ariaLabel={`${workTitle} ${fMeta.label}`}
                            onChange={(v) => setVal(sPtr(f), v)}
                          />
                        </FieldRow>
                      );
                    })}

                    <FieldRow
                      label={finishedMeta.label}
                      tooltip={finishedMeta.tooltip}
                      caution={!finished}
                      dirty={dirty.isDirty(sPtr("Finished"))}
                      onRevert={() => dirty.revertPointer(sPtr("Finished"))}
                    >
                      <ToggleInput
                        checked={finished}
                        onChange={(v) => setVal(sPtr("Finished"), v)}
                      />
                    </FieldRow>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Stadium Stands — Age & Closure */}
      <SectionCard
        title="Stadium Stands — Age & Closure"
        description="Condition age and temporary safety closures across all eight stadium sectors."
      >
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {STAND_LABELS.map((standLabel, standId) => {
            const agePtr = ptr("StandAges", standId);
            const closedPtr = ptr("StandClosedUntil", standId);
            const closedVal = asNumber(standClosed[standId], 0);
            return (
              <div
                key={standId}
                className="space-y-2 rounded border border-[#262C38] bg-[#0F1115] p-2.5"
              >
                <p className="text-xs font-medium text-[#E5E7EB]">{standLabel}</p>
                <FieldRow
                  label={standAgeMeta.label}
                  tooltip={standAgeMeta.tooltip}
                  dirty={dirty.isDirty(agePtr)}
                  onRevert={() => dirty.revertPointer(agePtr)}
                >
                  <NumberInput
                    value={asNumber(standAges[standId], 0)}
                    min={0}
                    ariaLabel={`${standLabel} ${standAgeMeta.label}`}
                    onChange={(v) => setVal(agePtr, v)}
                  />
                </FieldRow>
                <FieldRow
                  label={standClosedMeta.label}
                  tooltip={standClosedMeta.tooltip}
                  hint={closedVal > 0 ? formatDayStamp(closedVal) : "Open"}
                  dirty={dirty.isDirty(closedPtr)}
                  onRevert={() => dirty.revertPointer(closedPtr)}
                >
                  <NumberInput
                    value={closedVal}
                    min={0}
                    ariaLabel={`${standLabel} ${standClosedMeta.label}`}
                    onChange={(v) => setVal(closedPtr, v)}
                  />
                </FieldRow>
              </div>
            );
          })}
        </div>
      </SectionCard>

      {mode === "advanced" ? (
        <SectionCard title="Advanced Ground & Insurance Settings">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(["StandsInsured", "Insured", "Maintenance"] as const).map((f) => {
              const p = ptr(f);
              const fMeta = metaOf(f);
              return (
                <FieldRow
                  key={f}
                  label={fMeta.label}
                  tooltip={fMeta.tooltip}
                  dirty={dirty.isDirty(p)}
                  onRevert={() => dirty.revertPointer(p)}
                >
                  <ToggleInput
                    checked={asBool(getVal(p), false)}
                    onChange={(v) => setVal(p, v)}
                  />
                </FieldRow>
              );
            })}

            <FieldRow
              label={maintPaidMeta.label}
              tooltip={maintPaidMeta.tooltip}
              dirty={dirty.isDirty(ptr("MaintenancePaid"))}
              onRevert={() => dirty.revertPointer(ptr("MaintenancePaid"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("MaintenancePaid")), 0)}
                min={0}
                ariaLabel={maintPaidMeta.label}
                onChange={(v) => setVal(ptr("MaintenancePaid"), v)}
              />
            </FieldRow>

            {(["StadiumName", "HomeStadiumName"] as const).map((f) => {
              const p = ptr(f);
              const fMeta = metaOf(f);
              const raw = getVal(p);
              return (
                <FieldRow
                  key={f}
                  label={fMeta.label}
                  tooltip={fMeta.tooltip}
                  dirty={dirty.isDirty(p)}
                  onRevert={() => dirty.revertPointer(p)}
                >
                  <TextInput
                    value={typeof raw === "string" ? raw : null}
                    nullable
                    ariaLabel={fMeta.label}
                    onChange={(v) => setVal(p, v)}
                  />
                </FieldRow>
              );
            })}

            <FieldRow
              label={homeCapMeta.label}
              tooltip={homeCapMeta.tooltip}
              badge={<FmCommittedBadge />}
              hint="Synced from FM27 stadium capacity"
              dirty={dirty.isDirty(ptr("HomeStadiumCap"))}
              onRevert={() => dirty.revertPointer(ptr("HomeStadiumCap"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("HomeStadiumCap")), 0)}
                min={0}
                ariaLabel={homeCapMeta.label}
                onChange={(v) => setVal(ptr("HomeStadiumCap"), v)}
              />
            </FieldRow>
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
}
