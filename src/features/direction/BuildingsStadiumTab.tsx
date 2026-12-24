import { AlertTriangle } from "lucide-react";
import { DIRECTION_ENUMS, getBuildingMeta } from "@/data/enums";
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

const FACILITY_OPTIONS = Object.entries(DIRECTION_ENUMS.upgrade_facilities.items).map(
  ([k, v]) => ({ value: Number(k), label: `${k}: ${v}` }),
);

const STADIUM_WORK_OPTIONS = Object.entries(DIRECTION_ENUMS.stadium_work_kinds.items).map(
  ([k, v]) => ({ value: Number(k), label: `${k}: ${v}` }),
);

const STAND_OPTIONS = DIRECTION_ENUMS.stands.items.map((s) => ({
  value: s.id,
  label: `${s.id}: ${s.label}`,
}));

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

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded border border-[#B7791F]/50 bg-[#B7791F]/15 px-3.5 py-2.5 text-xs text-[#E3B261]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Never force <code className="font-mono-tabular">Finished = true</code> on active
          Upgrades or StadiumWorks — doing so skips Heffem&apos;s completion hook that writes
          changes into FM27. Set <code className="font-mono-tabular">Done = Months - 1</code> (or
          use the Complete Active Works Next Month preset) instead.
        </span>
      </div>

      {/* Buildings[] */}
      <SectionCard
        title={`Club Buildings (${buildings.length})`}
        description="10 verified building slugs (Levels 0–3; set Done = Months - 1 to finish active builds next month)."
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
              return (
                <div
                  key={idx}
                  className="rounded border border-[#262C38] bg-[#0F1115] p-3"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#E5E7EB]">
                      {meta.name}{" "}
                      <span className="font-mono-tabular text-[#9CA3AF]">({slug})</span>
                    </span>
                    <span className="text-[11px] text-[#9CA3AF]">
                      {level > 0 && meta.levels[level - 1]
                        ? `Current: ${meta.levels[level - 1]}`
                        : "Not yet built"}
                    </span>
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
                    ).map(([f, min, max]) => (
                      <FieldRow
                        key={f}
                        label={f}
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
                          ariaLabel={`${slug} ${f}`}
                          onChange={(v) => setVal(bPtr(f), v)}
                        />
                      </FieldRow>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Upgrades[] */}
      <SectionCard
        title={`Facility Upgrades (${upgrades.length})`}
        description={`Max facility rating: 0–${DIRECTION_ENUMS.limits.max_facility}.`}
      >
        {upgrades.length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">No facility upgrades recorded.</p>
        ) : (
          <div className="space-y-3">
            {upgrades.map((_, idx) => {
              const uPtr = (k: string) => ptr("Upgrades", idx, k);
              const finished = asBool(getVal(uPtr("Finished")), false);
              return (
                <div
                  key={idx}
                  className="rounded border border-[#262C38] bg-[#0F1115] p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-medium text-[#E5E7EB]">
                      Upgrade #{idx}
                    </span>
                    {finished ? <FmCommittedBadge /> : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                    <FieldRow
                      label="Facility"
                      dirty={dirty.isDirty(uPtr("Facility"))}
                      onRevert={() => dirty.revertPointer(uPtr("Facility"))}
                    >
                      <SelectInput
                        value={asNumber(getVal(uPtr("Facility")), 0)}
                        numeric
                        options={FACILITY_OPTIONS}
                        ariaLabel={`Upgrade ${idx} Facility`}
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
                    ).map(([f, min, max]) => (
                      <FieldRow
                        key={f}
                        label={f}
                        dirty={dirty.isDirty(uPtr(f))}
                        onRevert={() => dirty.revertPointer(uPtr(f))}
                      >
                        <NumberInput
                          value={asNumber(getVal(uPtr(f)), 0)}
                          min={min}
                          max={max}
                          ariaLabel={`Upgrade ${idx} ${f}`}
                          onChange={(v) => setVal(uPtr(f), v)}
                        />
                      </FieldRow>
                    ))}

                    <FieldRow
                      label="Finished"
                      caution={!finished}
                      hint="Keep false on active upgrades"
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
                        label="Insured"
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

      {/* StadiumWorks[] */}
      <SectionCard title={`Stadium Works (${stadiumWorks.length})`}>
        {stadiumWorks.length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">No stadium works recorded.</p>
        ) : (
          <div className="space-y-3">
            {stadiumWorks.map((_, idx) => {
              const sPtr = (k: string) => ptr("StadiumWorks", idx, k);
              const finished = asBool(getVal(sPtr("Finished")), false);
              return (
                <div
                  key={idx}
                  className="rounded border border-[#262C38] bg-[#0F1115] p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-medium text-[#E5E7EB]">
                      Stadium Work #{idx}
                    </span>
                    {finished ? <FmCommittedBadge /> : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                    <FieldRow
                      label="Kind"
                      dirty={dirty.isDirty(sPtr("Kind"))}
                      onRevert={() => dirty.revertPointer(sPtr("Kind"))}
                    >
                      <SelectInput
                        value={asNumber(getVal(sPtr("Kind")), 0)}
                        numeric
                        options={STADIUM_WORK_OPTIONS}
                        ariaLabel={`StadiumWork ${idx} Kind`}
                        onChange={(v) => setVal(sPtr("Kind"), v)}
                      />
                    </FieldRow>

                    <FieldRow
                      label="Stand"
                      dirty={dirty.isDirty(sPtr("Stand"))}
                      onRevert={() => dirty.revertPointer(sPtr("Stand"))}
                    >
                      <SelectInput
                        value={asNumber(getVal(sPtr("Stand")), 0)}
                        numeric
                        options={STAND_OPTIONS}
                        ariaLabel={`StadiumWork ${idx} Stand`}
                        onChange={(v) => setVal(sPtr("Stand"), v)}
                      />
                    </FieldRow>

                    {(["Months", "Done", "Cost", "Paid"] as const).map((f) => (
                      <FieldRow
                        key={f}
                        label={f}
                        dirty={dirty.isDirty(sPtr(f))}
                        onRevert={() => dirty.revertPointer(sPtr(f))}
                      >
                        <NumberInput
                          value={asNumber(getVal(sPtr(f)), 0)}
                          min={0}
                          ariaLabel={`StadiumWork ${idx} ${f}`}
                          onChange={(v) => setVal(sPtr(f), v)}
                        />
                      </FieldRow>
                    ))}

                    <FieldRow
                      label="Finished"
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

      {/* StandAges & StandClosedUntil */}
      <SectionCard
        title="Stadium Stands — Age & Closure"
        description="8 verified stand sectors (0 = Top stand through 7 = Top-left corner)."
      >
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {DIRECTION_ENUMS.stands.items.map((stand) => {
            const agePtr = ptr("StandAges", stand.id);
            const closedPtr = ptr("StandClosedUntil", stand.id);
            const closedVal = asNumber(standClosed[stand.id], 0);
            return (
              <div
                key={stand.id}
                className="space-y-2 rounded border border-[#262C38] bg-[#0F1115] p-2.5"
              >
                <p className="text-xs font-medium text-[#E5E7EB]">
                  {stand.id}: {stand.label}
                </p>
                <FieldRow
                  label="Age"
                  dirty={dirty.isDirty(agePtr)}
                  onRevert={() => dirty.revertPointer(agePtr)}
                >
                  <NumberInput
                    value={asNumber(standAges[stand.id], 0)}
                    min={0}
                    ariaLabel={`${stand.label} Age`}
                    onChange={(v) => setVal(agePtr, v)}
                  />
                </FieldRow>
                <FieldRow
                  label="ClosedUntil"
                  hint={closedVal > 0 ? formatDayStamp(closedVal) : "Open (0)"}
                  dirty={dirty.isDirty(closedPtr)}
                  onRevert={() => dirty.revertPointer(closedPtr)}
                >
                  <NumberInput
                    value={closedVal}
                    min={0}
                    ariaLabel={`${stand.label} ClosedUntil`}
                    onChange={(v) => setVal(closedPtr, v)}
                  />
                </FieldRow>
              </div>
            );
          })}
        </div>
      </SectionCard>

      {mode === "advanced" ? (
        <SectionCard title="Advanced Ground & Insurance Fields">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(["StandsInsured", "Insured", "Maintenance"] as const).map((f) => {
              const p = ptr(f);
              return (
                <FieldRow
                  key={f}
                  label={f === "Insured" ? "Insured / InjuryInsured" : f}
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
              label="MaintenancePaid"
              dirty={dirty.isDirty(ptr("MaintenancePaid"))}
              onRevert={() => dirty.revertPointer(ptr("MaintenancePaid"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("MaintenancePaid")), 0)}
                min={0}
                ariaLabel="MaintenancePaid"
                onChange={(v) => setVal(ptr("MaintenancePaid"), v)}
              />
            </FieldRow>

            {(["StadiumName", "HomeStadiumName"] as const).map((f) => {
              const p = ptr(f);
              const raw = getVal(p);
              return (
                <FieldRow
                  key={f}
                  label={f}
                  dirty={dirty.isDirty(p)}
                  onRevert={() => dirty.revertPointer(p)}
                >
                  <TextInput
                    value={typeof raw === "string" ? raw : null}
                    nullable
                    ariaLabel={f}
                    onChange={(v) => setVal(p, v)}
                  />
                </FieldRow>
              );
            })}

            <FieldRow
              label="HomeStadiumCap"
              badge={<FmCommittedBadge />}
              hint="Cached from FM27 stadium capacity"
              dirty={dirty.isDirty(ptr("HomeStadiumCap"))}
              onRevert={() => dirty.revertPointer(ptr("HomeStadiumCap"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("HomeStadiumCap")), 0)}
                min={0}
                ariaLabel="HomeStadiumCap"
                onChange={(v) => setVal(ptr("HomeStadiumCap"), v)}
              />
            </FieldRow>
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
}
