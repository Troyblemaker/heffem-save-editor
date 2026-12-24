import { ACADEMY_ENUMS } from "@/data/enums";
import {
  FieldRow,
  NumberInput,
  RecordNumberGrid,
  SectionCard,
  SelectInput,
  SliderInput,
  TextInput,
  ToggleInput,
  type EditorMode,
} from "@/components/ui/FormControls";
import type { DirtyStore } from "@/state/dirtyStore";
import { formatDayStamp } from "@/utils/dates";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asBool, asNumber, asRecord, asString } from "@/utils/safeJson";

const POLE_LEVEL_OPTIONS = [
  { value: 0, label: "0 — None" },
  { value: 1, label: "1 — Basic" },
  { value: 2, label: "2 — Standard" },
  { value: 3, label: "3 — Advanced" },
  { value: 4, label: "4 — Elite (Prestigious rank)" },
];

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

  return (
    <div className="space-y-4">
      <SectionCard
        title="Academy Identity & Reputation"
        description="Core centre parameters (AcademyName max 40 chars; Prestige 0.00–1.00)."
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <FieldRow
            label="AcademyName"
            hint={`Max ${ACADEMY_ENUMS.limits.academy_name_max_len} chars (empty = default club academy name)`}
            dirty={dirty.isDirty(academyNamePtr)}
            onRevert={() => dirty.revertPointer(academyNamePtr)}
          >
            <TextInput
              value={typeof academyName === "string" ? academyName : null}
              maxLength={ACADEMY_ENUMS.limits.academy_name_max_len}
              nullable
              placeholder="Default club name"
              ariaLabel="AcademyName"
              onChange={(v) => setVal(academyNamePtr, v)}
            />
          </FieldRow>

          <FieldRow
            label="Prestige"
            hint={`Tier: ${prestigeTierLabel(prestige)} (0.00–1.00)`}
            dirty={dirty.isDirty(prestigePtr)}
            onRevert={() => dirty.revertPointer(prestigePtr)}
          >
            <SliderInput
              value={prestige}
              min={0}
              max={1}
              step={0.01}
              ariaLabel="Prestige"
              formatValue={(v) => v.toFixed(2)}
              onChange={(v) => setVal(prestigePtr, Number(v.toFixed(3)))}
            />
          </FieldRow>

          {(
            [
              ["Lift", "Intake quality lift"],
              ["NfjEff", "Effective junior coaching"],
              ["NfjRaw", "Raw junior coaching"],
              ["ProgMax", "Max active development programs"],
              ["Works", "Pending centre upgrade days"],
              ["WorksDone", "Completed upgrade days"],
              ["Used", "Monthly scouting slots used"],
              ["Watched", "Monthly prospects watched"],
            ] as const
          ).map(([field, hint]) => {
            const p = ptr(field);
            return (
              <FieldRow
                key={field}
                label={field}
                hint={hint}
                dirty={dirty.isDirty(p)}
                onRevert={() => dirty.revertPointer(p)}
              >
                <NumberInput
                  value={asNumber(getVal(p), 0)}
                  min={0}
                  ariaLabel={field}
                  onChange={(v) => setVal(p, v)}
                />
              </FieldRow>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard
        title="Academy Poles (5 Specialist Units)"
        description="Level 4 (Elite) normally unlocks at Prestigious rank; offline editing allows setting 0–4 directly."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {ACADEMY_ENUMS.poles.items.map((pole) => {
            const p = ptr("Poles", pole.id);
            const cur = asNumber(poles[pole.id], 0);
            return (
              <FieldRow
                key={pole.id}
                label={`${pole.id}: ${pole.label}`}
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
        </div>
      </SectionCard>

      <SectionCard title="Global Academy Mod Options (Opt.*)">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {(["Talent", "Recruit", "Country"] as const).map((k) => {
            const p = optPtr(k);
            return (
              <FieldRow
                key={k}
                label={`Opt.${k}`}
                dirty={dirty.isDirty(p)}
                onRevert={() => dirty.revertPointer(p)}
              >
                <NumberInput
                  value={asNumber(getVal(p), 0)}
                  ariaLabel={`Opt.${k}`}
                  onChange={(v) => setVal(p, v)}
                />
              </FieldRow>
            );
          })}
          {(["Notify", "Pin"] as const).map((k) => {
            const p = optPtr(k);
            return (
              <FieldRow
                key={k}
                label={`Opt.${k}`}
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
        </div>
      </SectionCard>

      {mode === "advanced" ? (
        <>
          <SectionCard
            title="Advanced Club State"
            description="Internal pacing, style, intake timing, and one-time state flags."
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ["Style", "Club youth playing style index"],
                  ["NfjGiven", "Junior coaching bonus already granted"],
                  ["SetupTop", "Initial top setup threshold"],
                  ["IntakeDay", `Day stamp (${formatDayStamp(asNumber(getVal(ptr("IntakeDay")), 0))})`],
                ] as const
              ).map(([field, hint]) => {
                const p = ptr(field);
                return (
                  <FieldRow
                    key={field}
                    label={field}
                    hint={hint}
                    dirty={dirty.isDirty(p)}
                    onRevert={() => dirty.revertPointer(p)}
                  >
                    <NumberInput
                      value={asNumber(getVal(p), 0)}
                      ariaLabel={field}
                      onChange={(v) => setVal(p, v)}
                    />
                  </FieldRow>
                );
              })}

              {(["PrestigeSet", "UnpaidFixed"] as const).map((field) => {
                const p = ptr(field);
                return (
                  <FieldRow
                    key={field}
                    label={field}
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
            </div>

            {lines.length > 0 ? (
              <div className="mt-4">
                <p className="mb-2 text-xs font-medium text-[#9CA3AF]">
                  Lines[0..{lines.length - 1}]
                </p>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {lines.map((val, idx) => {
                    const p = ptr("Lines", idx);
                    return (
                      <FieldRow
                        key={idx}
                        label={`L${idx}`}
                        dirty={dirty.isDirty(p)}
                        onRevert={() => dirty.revertPointer(p)}
                      >
                        <NumberInput
                          value={asNumber(val, 0)}
                          ariaLabel={`Lines[${idx}]`}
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
                ["Scale", scale],
                ["Needs", needs],
                ["Done", done],
              ] as const
            ).map(([arrName, arrVal]) =>
              arrVal.length > 0 ? (
                <div key={arrName} className="mt-4">
                  <p className="mb-2 text-xs font-medium text-[#9CA3AF]">
                    {arrName}[0..{arrVal.length - 1}]
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-7">
                    {arrVal.map((val, idx) => {
                      const p = ptr(arrName, idx);
                      return (
                        <FieldRow
                          key={idx}
                          label={`${arrName}[${idx}]`}
                          dirty={dirty.isDirty(p)}
                          onRevert={() => dirty.revertPointer(p)}
                        >
                          <NumberInput
                            value={asNumber(val, 0)}
                            ariaLabel={`${arrName}[${idx}]`}
                            onChange={(v) => setVal(p, v)}
                          />
                        </FieldRow>
                      );
                    })}
                  </div>
                </div>
              ) : null,
            )}
          </SectionCard>

          <SectionCard title="Flags.*">
            <RecordNumberGrid
              record={flags}
              baseRecord={baseFlags}
              basePointer={flagsPtr}
              onChange={(p, oldV, nextV) => dirty.stageSet(p, oldV, nextV)}
              onRevert={(p) => dirty.revertPointer(p)}
              isDirty={(p) => dirty.isDirty(p)}
            />
          </SectionCard>
        </>
      ) : null}

      <p className="font-mono-tabular text-[11px] text-[#9CA3AF]">
        Club UID: {clubUid} · Season: {asNumber(getVal(ptr("Season")), 0)} · GapDay:{" "}
        {formatDayStamp(asNumber(getVal(ptr("GapDay")), 0))} (
        {asString(getVal(ptr("AcademyName")), "Unnamed")})
      </p>
    </div>
  );
}
