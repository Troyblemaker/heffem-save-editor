import { ACADEMY_ENUMS } from "@/data/enums";
import {
  ACADEMY_FIELD_META,
  humanizeKey,
  POLE_LEVEL_LABELS,
  POLE_UNIT_META,
} from "@/data/fieldMeta";
import {
  FieldRow,
  LedgerGrid,
  NumberInput,
  RecordNumberGrid,
  SectionBlock,
  SelectInput,
  SliderInput,
  TextInput,
  ToggleInput,
  type EditorMode,
} from "@/components/ui/FormControls";
import type { DirtyStore } from "@/state/dirtyStore";
import { formatDayStamp } from "@/utils/dates";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asBool, asNumber, asRecord } from "@/utils/safeJson";

const POLE_LEVEL_OPTIONS = POLE_LEVEL_LABELS.map((label, value) => ({
  value,
  label,
}));

function metaOf(key: string) {
  return (
    ACADEMY_FIELD_META[key] ?? {
      label: humanizeKey(key),
      group: "Club & Centre",
      tooltip: "",
    }
  );
}

function prestigeTierLabel(val: number): string {
  const tiers = ACADEMY_ENUMS.prestige_tiers.items;
  const idx = Math.min(tiers.length - 1, Math.max(0, Math.floor(val * tiers.length)));
  return tiers[idx] ?? "Unknown";
}

export function ClubCentreTab({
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
  const optPtr = (k: string) => buildPointer(["Opt", k]);

  const getVal = (p: string) => dirty.getEffective(baseDoc, p);
  const setVal = (p: string, v: unknown) => dirty.stageSet(p, getByPointer(baseDoc, p), v);

  const academyNamePtr = ptr("AcademyName");
  const academyName = getVal(academyNamePtr);

  const prestigePtr = ptr("Prestige");
  const prestige = asNumber(getVal(prestigePtr), 0);

  const polesPtr = ptr("Poles");
  const poles = asArray(getVal(polesPtr));

  const lines = asArray(getVal(ptr("Lines")));
  const scale = asArray(getVal(ptr("Scale")));
  const needs = asArray(getVal(ptr("Needs")));
  const done = asArray(getVal(ptr("Done")));
  const flagsPtr = ptr("Flags");
  const flags = asRecord(getVal(flagsPtr)) ?? {};
  const baseFlags = asRecord(getByPointer(baseDoc, flagsPtr)) ?? {};

  const nameMeta = metaOf("AcademyName");
  const prestigeMeta = metaOf("Prestige");
  const nfjRawMeta = metaOf("NfjRaw");
  const intakeDayMeta = metaOf("IntakeDay");

  const basicMetrics: { key: string; max?: number }[] = [
    { key: "Lift" },
    { key: "NfjEff", max: 200 },
    { key: "ProgMax" },
    { key: "Used" },
    { key: "Watched" },
  ];

  const season = asNumber(getVal(ptr("Season")), 0);
  const gapDay = asNumber(getVal(ptr("GapDay")), 0);

  return (
    <div className="space-y-7">
      <SectionBlock
        title="Academy Identity & Reputation"
        description="Core academy identity, reputation tier, intake quality, and monthly scouting activity."
      >
        <LedgerGrid columns={2}>
          <FieldRow
            label={nameMeta.label}
            tooltip={nameMeta.tooltip}
            hint="Leave blank to use default club academy name"
            dirty={dirty.isDirty(academyNamePtr)}
            onRevert={() => dirty.revertPointer(academyNamePtr)}
          >
            <TextInput
              value={typeof academyName === "string" ? academyName : null}
              maxLength={ACADEMY_ENUMS.limits.academy_name_max_len}
              nullable
              placeholder="Default club name"
              ariaLabel={nameMeta.label}
              onChange={(v) => setVal(academyNamePtr, v)}
            />
          </FieldRow>

          <FieldRow
            label={prestigeMeta.label}
            tooltip={prestigeMeta.tooltip}
            hint={`Tier: ${prestigeTierLabel(prestige)}`}
            dirty={dirty.isDirty(prestigePtr)}
            onRevert={() => dirty.revertPointer(prestigePtr)}
          >
            <SliderInput
              value={prestige}
              min={0}
              max={1}
              step={0.01}
              ariaLabel={prestigeMeta.label}
              formatValue={(v) => v.toFixed(2)}
              onChange={(v) => setVal(prestigePtr, Number(v.toFixed(3)))}
            />
          </FieldRow>

          {basicMetrics.map(({ key, max }) => {
            const p = ptr(key);
            const meta = metaOf(key);
            return (
              <FieldRow
                key={key}
                label={meta.label}
                tooltip={meta.tooltip}
                dirty={dirty.isDirty(p)}
                onRevert={() => dirty.revertPointer(p)}
              >
                <NumberInput
                  value={asNumber(getVal(p), 0)}
                  min={0}
                  max={max}
                  ariaLabel={meta.label}
                  onChange={(v) => setVal(p, v)}
                />
              </FieldRow>
            );
          })}
        </LedgerGrid>
      </SectionBlock>

      <SectionBlock
        title="Specialist Units"
        description="Five academy departments (Levels 0–4). Level 4 (Elite) normally unlocks at Prestigious rank; offline editing allows setting any level directly."
      >
        <LedgerGrid columns={2}>
          {POLE_UNIT_META.map((pole) => {
            const p = ptr("Poles", pole.id);
            const cur = asNumber(poles[pole.id], 0);
            return (
              <FieldRow
                key={pole.id}
                label={pole.label}
                tooltip={pole.tooltip}
                dirty={dirty.isDirty(p)}
                onRevert={() => dirty.revertPointer(p)}
              >
                <SelectInput
                  value={cur}
                  numeric
                  options={POLE_LEVEL_OPTIONS}
                  ariaLabel={pole.label}
                  onChange={(v) => setVal(p, v)}
                />
              </FieldRow>
            );
          })}
        </LedgerGrid>
      </SectionBlock>

      <SectionBlock title="Global Academy Options">
        <LedgerGrid columns={2}>
          {(["Talent", "Recruit", "Country"] as const).map((k) => {
            const p = optPtr(k);
            const meta = metaOf(`Opt.${k}`);
            return (
              <FieldRow
                key={k}
                label={meta.label}
                tooltip={meta.tooltip}
                dirty={dirty.isDirty(p)}
                onRevert={() => dirty.revertPointer(p)}
              >
                <NumberInput
                  value={asNumber(getVal(p), 0)}
                  ariaLabel={meta.label}
                  onChange={(v) => setVal(p, v)}
                />
              </FieldRow>
            );
          })}
          {(["Notify", "Pin"] as const).map((k) => {
            const p = optPtr(k);
            const meta = metaOf(`Opt.${k}`);
            return (
              <FieldRow
                key={k}
                label={meta.label}
                tooltip={meta.tooltip}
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
        </LedgerGrid>
      </SectionBlock>

      {mode === "advanced" ? (
        <>
          <SectionBlock
            title="Advanced Club State"
            description="Underlying country youth rating, active unit construction timers, intake pacing, and one-time flags."
          >
            <LedgerGrid columns={2}>
              <FieldRow
                label={nfjRawMeta.label}
                tooltip={nfjRawMeta.tooltip}
                dirty={dirty.isDirty(ptr("NfjRaw"))}
                onRevert={() => dirty.revertPointer(ptr("NfjRaw"))}
              >
                <NumberInput
                  value={asNumber(getVal(ptr("NfjRaw")), 0)}
                  min={0}
                  max={200}
                  ariaLabel={nfjRawMeta.label}
                  onChange={(v) => setVal(ptr("NfjRaw"), v)}
                />
              </FieldRow>

              {(["Works", "WorksDone", "Style", "NfjGiven", "SetupTop"] as const).map(
                (field) => {
                  const p = ptr(field);
                  const meta = metaOf(field);
                  return (
                    <FieldRow
                      key={field}
                      label={meta.label}
                      tooltip={meta.tooltip}
                      dirty={dirty.isDirty(p)}
                      onRevert={() => dirty.revertPointer(p)}
                    >
                      <NumberInput
                        value={asNumber(getVal(p), 0)}
                        min={field === "Works" || field === "WorksDone" ? 0 : undefined}
                        ariaLabel={meta.label}
                        onChange={(v) => setVal(p, v)}
                      />
                    </FieldRow>
                  );
                },
              )}

              <FieldRow
                label={intakeDayMeta.label}
                tooltip={intakeDayMeta.tooltip}
                hint={formatDayStamp(asNumber(getVal(ptr("IntakeDay")), 0))}
                dirty={dirty.isDirty(ptr("IntakeDay"))}
                onRevert={() => dirty.revertPointer(ptr("IntakeDay"))}
              >
                <NumberInput
                  value={asNumber(getVal(ptr("IntakeDay")), 0)}
                  ariaLabel={intakeDayMeta.label}
                  onChange={(v) => setVal(ptr("IntakeDay"), v)}
                />
              </FieldRow>

              {(["PrestigeSet", "UnpaidFixed"] as const).map((field) => {
                const p = ptr(field);
                const meta = metaOf(field);
                return (
                  <FieldRow
                    key={field}
                    label={meta.label}
                    tooltip={meta.tooltip}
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
            </LedgerGrid>

            {lines.length > 0 ? (
              <div className="mt-5">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Position Line Weights
                </p>
                <div className="grid grid-cols-4 gap-x-4 sm:grid-cols-8">
                  {lines.map((val, idx) => {
                    const p = ptr("Lines", idx);
                    const linesMeta = metaOf("Lines");
                    return (
                      <FieldRow
                        key={idx}
                        layout="stacked"
                        label={`Line ${idx + 1}`}
                        tooltip={linesMeta.tooltip}
                        dirty={dirty.isDirty(p)}
                        onRevert={() => dirty.revertPointer(p)}
                      >
                        <NumberInput
                          value={asNumber(val, 0)}
                          ariaLabel={`Position Line ${idx + 1}`}
                          onChange={(v) => setVal(p, v)}
                        />
                      </FieldRow>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {(
              [
                ["Scale", "Intake Scale Weights", scale],
                ["Needs", "Positional Needs", needs],
                ["Done", "Completed Intake Slots", done],
              ] as const
            ).map(([arrName, heading, arrVal]) =>
              arrVal.length > 0 ? (
                <div key={arrName} className="mt-5">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    {heading}
                  </p>
                  <div className="grid grid-cols-3 gap-x-4 sm:grid-cols-7">
                    {arrVal.map((val, idx) => {
                      const p = ptr(arrName, idx);
                      const arrMeta = metaOf(arrName);
                      return (
                        <FieldRow
                          key={idx}
                          layout="stacked"
                          label={`Slot ${idx + 1}`}
                          tooltip={arrMeta.tooltip}
                          dirty={dirty.isDirty(p)}
                          onRevert={() => dirty.revertPointer(p)}
                        >
                          <NumberInput
                            value={asNumber(val, 0)}
                            ariaLabel={`${heading} Slot ${idx + 1}`}
                            onChange={(v) => setVal(p, v)}
                          />
                        </FieldRow>
                      );
                    })}
                  </div>
                </div>
              ) : null,
            )}
          </SectionBlock>

          <SectionBlock title="Internal Club Flags">
            <RecordNumberGrid
              record={flags}
              baseRecord={baseFlags}
              basePointer={flagsPtr}
              formatLabel={humanizeKey}
              tooltip={metaOf("Flags").tooltip}
              onChange={(p, oldV, nextV) => dirty.stageSet(p, oldV, nextV)}
              onRevert={(p) => dirty.revertPointer(p)}
              isDirty={(p) => dirty.isDirty(p)}
            />
          </SectionBlock>
        </>
      ) : null}

      <p className="font-mono-tabular pt-1 text-[11px] text-[var(--ink-muted)]">
        Club #{clubUid} · Season {season} · Save Date: {formatDayStamp(gapDay)}
      </p>
    </div>
  );
}
