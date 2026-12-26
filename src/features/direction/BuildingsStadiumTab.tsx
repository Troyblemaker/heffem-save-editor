import { AlertTriangle, RotateCcw } from "lucide-react";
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
  EntityFrame,
  FieldLabel,
  FieldRow,
  FmCommittedBadge,
  LedgerGrid,
  NumberInput,
  SectionBlock,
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
    <div className="space-y-7">
      <div className="flex items-start gap-2 rounded-[2px] border border-[var(--accent-danger)]/40 border-l-2 border-l-[var(--accent-danger)] bg-[var(--accent-danger)]/8 px-3.5 py-2.5 text-xs text-[var(--accent-danger)]">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
        <span>
          Never enable Mark as Finished on active upgrades or stadium works — doing so skips
          Heffem&apos;s completion script that writes changes into FM27. Set Months Completed to
          one less than Total Duration (or use Finish Works Next Month) instead.
        </span>
      </div>

      {/* Buildings */}
      <SectionBlock
        title={`Club Buildings (${buildings.length})`}
        description="Club infrastructure facilities (Levels 0–3). Set Months Completed to one less than Total Duration to finish active builds next month."
      >
        {buildings.length === 0 ? (
          <p className="py-2 text-xs text-[var(--ink-muted)]">
            No buildings constructed or in progress.
          </p>
        ) : (
          <div className="space-y-2.5">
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

              const statusBadge =
                buildingTarget > 0 ? (
                  <span className="font-mono-tabular rounded-[2px] border border-[var(--accent-ochre)]/50 bg-[var(--accent-ochre-dim)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-ochre)]">
                    Under Construction ({done}/{months} mo)
                  </span>
                ) : level > 0 ? (
                  <FmCommittedBadge />
                ) : undefined;

              return (
                <EntityFrame
                  key={idx}
                  title={meta.name}
                  badge={statusBadge}
                  subtitle={
                    currentTierLabel
                      ? `Current: ${currentTierLabel}`
                      : buildingTarget === 0
                        ? "Not yet built"
                        : undefined
                  }
                >
                  <LedgerGrid columns={2}>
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
                  </LedgerGrid>
                </EntityFrame>
              );
            })}
          </div>
        )}
      </SectionBlock>

      {/* Facility Upgrades */}
      <SectionBlock
        title={`Facility Upgrades (${upgrades.length})`}
        description={`Training, youth, and corporate facility projects (rating 0–${DIRECTION_ENUMS.limits.max_facility}).`}
      >
        {upgrades.length === 0 ? (
          <p className="py-2 text-xs text-[var(--ink-muted)]">No facility upgrades recorded.</p>
        ) : (
          <div className="space-y-2.5">
            {upgrades.map((_, idx) => {
              const uPtr = (k: string) => ptr("Upgrades", idx, k);
              const finished = asBool(getVal(uPtr("Finished")), false);
              const facilityId = asNumber(getVal(uPtr("Facility")), 0);
              const upgradeTitle = getFacilityUpgradeTitle(facilityId);
              const facilityMeta = metaOf("Upgrades.Facility");
              const finishedMeta = metaOf("Upgrades.Finished");
              const insuredMeta = metaOf("Upgrades.Insured");

              return (
                <EntityFrame
                  key={idx}
                  title={upgradeTitle}
                  badge={finished ? <FmCommittedBadge /> : undefined}
                >
                  <LedgerGrid columns={2}>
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
                  </LedgerGrid>
                </EntityFrame>
              );
            })}
          </div>
        )}
      </SectionBlock>

      {/* Stadium Works */}
      <SectionBlock title={`Stadium Works (${stadiumWorks.length})`}>
        {stadiumWorks.length === 0 ? (
          <p className="py-2 text-xs text-[var(--ink-muted)]">No stadium works recorded.</p>
        ) : (
          <div className="space-y-2.5">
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
                <EntityFrame
                  key={idx}
                  title={workTitle}
                  badge={finished ? <FmCommittedBadge /> : undefined}
                >
                  <LedgerGrid columns={2}>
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
                  </LedgerGrid>
                </EntityFrame>
              );
            })}
          </div>
        )}
      </SectionBlock>

      {/* Stadium Stands — Age & Closure (8-row hairline ledger table) */}
      <SectionBlock
        title="Stadium Stands — Age & Closure"
        description="Condition age and temporary safety closures across all eight stadium sectors."
      >
        <div className="overflow-x-auto border-b border-[var(--border-subtle)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
              <tr>
                <th className="px-3 py-2">Stand</th>
                <th className="w-44 px-3 py-2">
                  <FieldLabel label={standAgeMeta.label} tooltip={standAgeMeta.tooltip} />
                </th>
                <th className="w-48 px-3 py-2">
                  <FieldLabel label={standClosedMeta.label} tooltip={standClosedMeta.tooltip} />
                </th>
                <th className="w-36 px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {STAND_LABELS.map((standLabel, standId) => {
                const agePtr = ptr("StandAges", standId);
                const closedPtr = ptr("StandClosedUntil", standId);
                const ageDirty = dirty.isDirty(agePtr);
                const closedDirty = dirty.isDirty(closedPtr);
                const rowDirty = ageDirty || closedDirty;
                const closedVal = asNumber(standClosed[standId], 0);
                return (
                  <tr
                    key={standId}
                    className={`border-l-2 transition-colors ${
                      rowDirty
                        ? "border-l-[var(--accent-ochre)] bg-[var(--accent-ochre-dim)]"
                        : "border-l-transparent hover:bg-[var(--bg-surface)]/70"
                    }`}
                  >
                    <td className="px-3 py-1.5 font-medium text-[var(--ink-primary)]">
                      {standLabel}
                    </td>
                    <td className="px-3 py-1.5">
                      <div className="flex items-center gap-1.5">
                        <NumberInput
                          value={asNumber(standAges[standId], 0)}
                          min={0}
                          ariaLabel={`${standLabel} ${standAgeMeta.label}`}
                          onChange={(v) => setVal(agePtr, v)}
                        />
                        {ageDirty ? (
                          <button
                            type="button"
                            onClick={() => dirty.revertPointer(agePtr)}
                            title="Revert age"
                            aria-label={`Revert ${standLabel} age`}
                            className="inline-flex h-[28px] w-[24px] shrink-0 items-center justify-center rounded-[2px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-ochre)]"
                          >
                            <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
                          </button>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-1.5">
                      <div className="flex items-center gap-1.5">
                        <NumberInput
                          value={closedVal}
                          min={0}
                          ariaLabel={`${standLabel} ${standClosedMeta.label}`}
                          onChange={(v) => setVal(closedPtr, v)}
                        />
                        {closedDirty ? (
                          <button
                            type="button"
                            onClick={() => dirty.revertPointer(closedPtr)}
                            title="Revert closure"
                            aria-label={`Revert ${standLabel} closure`}
                            className="inline-flex h-[28px] w-[24px] shrink-0 items-center justify-center rounded-[2px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-ochre)]"
                          >
                            <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
                          </button>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-1.5">
                      {closedVal > 0 ? (
                        <span className="font-mono-tabular text-[11px] text-[var(--accent-danger)]">
                          Closed until {formatDayStamp(closedVal)}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[var(--accent-turf)]">Open</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionBlock>

      {mode === "advanced" ? (
        <SectionBlock title="Advanced Ground & Insurance Settings">
          <LedgerGrid columns={2}>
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
          </LedgerGrid>
        </SectionBlock>
      ) : null}
    </div>
  );
}
