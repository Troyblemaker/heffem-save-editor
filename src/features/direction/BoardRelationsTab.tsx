import { DIRECTION_ENUMS } from "@/data/enums";
import {
  FieldRow,
  NumberInput,
  RecordNumberGrid,
  SectionCard,
  SliderInput,
  TextInput,
  ToggleInput,
  type EditorMode,
} from "@/components/ui/FormControls";
import type { DirtyStore } from "@/state/dirtyStore";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asBool, asNumber, asRecord, asString } from "@/utils/safeJson";

const MODULE_TOGGLES = [
  "MFinances",
  "MStadium",
  "MPartners",
  "MFans",
  "MClub",
  "MFacilities",
  "HideNativeRequest",
  "Events",
  "National",
  "Writes",
] as const;

export function BoardRelationsTab({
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

  const chairAttrs = asArray(getVal(ptr("ChairAttrs")));
  const boardAttrs = asArray(getVal(ptr("BoardAttrs")));

  const reqPtr = ptr("RequestSeason");
  const reqSeason = asRecord(getVal(reqPtr)) ?? {};
  const baseReqSeason = asRecord(getByPointer(baseDoc, reqPtr)) ?? {};

  const gestPtr = ptr("GestureSeason");
  const gestSeason = asRecord(getVal(gestPtr)) ?? {};
  const baseGestSeason = asRecord(getByPointer(baseDoc, gestPtr)) ?? {};

  return (
    <div className="space-y-4">
      <SectionCard
        title="Relations & Club Atmosphere (0–100)"
        description="Standing with board, city, region, supporters, federation, and ground experience."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(["Trust", "City", "Region", "Fans", "Federation", "Comfort", "Atmosphere"] as const).map(
            (field) => {
              const p = ptr(field);
              return (
                <FieldRow
                  key={field}
                  label={field}
                  dirty={dirty.isDirty(p)}
                  onRevert={() => dirty.revertPointer(p)}
                >
                  <SliderInput
                    value={asNumber(getVal(p), 50)}
                    min={0}
                    max={100}
                    step={1}
                    ariaLabel={field}
                    onChange={(v) => setVal(p, Math.round(v))}
                  />
                </FieldRow>
              );
            },
          )}

          <FieldRow
            label="InCrisis"
            caution={asBool(getVal(ptr("InCrisis")), false)}
            dirty={dirty.isDirty(ptr("InCrisis"))}
            onRevert={() => dirty.revertPointer(ptr("InCrisis"))}
          >
            <ToggleInput
              checked={asBool(getVal(ptr("InCrisis")), false)}
              label={asBool(getVal(ptr("InCrisis")), false) ? "Crisis Active" : "Stable"}
              onChange={(v) => setVal(ptr("InCrisis"), v)}
            />
          </FieldRow>
        </div>
      </SectionCard>

      <SectionCard
        title="Front Office Options (Opt.*)"
        description={`Opt.Prices multiplier (${DIRECTION_ENUMS.limits.prices_min_pct}–${DIRECTION_ENUMS.limits.prices_max_pct}%) and module toggles.`}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldRow
            label="Opt.Prices (%)"
            dirty={dirty.isDirty(optPtr("Prices"))}
            onRevert={() => dirty.revertPointer(optPtr("Prices"))}
          >
            <SliderInput
              value={asNumber(getVal(optPtr("Prices")), 100)}
              min={DIRECTION_ENUMS.limits.prices_min_pct}
              max={DIRECTION_ENUMS.limits.prices_max_pct}
              step={5}
              formatValue={(v) => `${v}%`}
              ariaLabel="Opt.Prices"
              onChange={(v) => setVal(optPtr("Prices"), Math.round(v))}
            />
          </FieldRow>

          <FieldRow
            label="Opt.SatLoanMax"
            dirty={dirty.isDirty(optPtr("SatLoanMax"))}
            onRevert={() => dirty.revertPointer(optPtr("SatLoanMax"))}
          >
            <NumberInput
              value={asNumber(getVal(optPtr("SatLoanMax")), 5)}
              min={0}
              max={50}
              ariaLabel="Opt.SatLoanMax"
              onChange={(v) => setVal(optPtr("SatLoanMax"), v)}
            />
          </FieldRow>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {MODULE_TOGGLES.map((key) => {
            const p = optPtr(key);
            return (
              <FieldRow
                key={key}
                label={key}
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
          <SectionCard title="Board Attributes, Crowd & Pricing">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  "CrowdBase",
                  "CrowdWrote",
                  "CrowdLift",
                  "BaseMatchPrice",
                  "BaseSeasonPrice",
                  "NextMatchPrice",
                ] as const
              ).map((field) => {
                const p = ptr(field);
                return (
                  <FieldRow
                    key={field}
                    label={field}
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

              <FieldRow
                label="LastChairStatus"
                dirty={dirty.isDirty(ptr("LastChairStatus"))}
                onRevert={() => dirty.revertPointer(ptr("LastChairStatus"))}
              >
                <TextInput
                  value={asString(getVal(ptr("LastChairStatus")), "")}
                  ariaLabel="LastChairStatus"
                  onChange={(v) => setVal(ptr("LastChairStatus"), v ?? "")}
                />
              </FieldRow>

              <FieldRow
                label="LastChairSelling"
                dirty={dirty.isDirty(ptr("LastChairSelling"))}
                onRevert={() => dirty.revertPointer(ptr("LastChairSelling"))}
              >
                <ToggleInput
                  checked={asBool(getVal(ptr("LastChairSelling")), false)}
                  onChange={(v) => setVal(ptr("LastChairSelling"), v)}
                />
              </FieldRow>
            </div>

            {(
              [
                ["ChairAttrs", chairAttrs],
                ["BoardAttrs", boardAttrs],
              ] as const
            ).map(([name, arr]) =>
              arr.length > 0 ? (
                <div key={name} className="mt-4">
                  <p className="mb-2 text-xs font-medium text-[#9CA3AF]">
                    {name}[0..{arr.length - 1}]
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {arr.map((v, idx) => {
                      const p = ptr(name, idx);
                      return (
                        <FieldRow
                          key={idx}
                          label={`${name}[${idx}]`}
                          dirty={dirty.isDirty(p)}
                          onRevert={() => dirty.revertPointer(p)}
                        >
                          <NumberInput
                            value={asNumber(v, 0)}
                            ariaLabel={`${name}[${idx}]`}
                            onChange={(nv) => setVal(p, nv)}
                          />
                        </FieldRow>
                      );
                    })}
                  </div>
                </div>
              ) : null,
            )}
          </SectionCard>

          <SectionCard title="RequestSeason{} Cooldowns">
            <RecordNumberGrid
              record={reqSeason}
              baseRecord={baseReqSeason}
              basePointer={reqPtr}
              onChange={(p, o, n) => dirty.stageSet(p, o, n)}
              onRevert={(p) => dirty.revertPointer(p)}
              isDirty={(p) => dirty.isDirty(p)}
            />
          </SectionCard>

          <SectionCard title="GestureSeason{} Cooldowns">
            <RecordNumberGrid
              record={gestSeason}
              baseRecord={baseGestSeason}
              basePointer={gestPtr}
              onChange={(p, o, n) => dirty.stageSet(p, o, n)}
              onRevert={(p) => dirty.revertPointer(p)}
              isDirty={(p) => dirty.isDirty(p)}
            />
          </SectionCard>
        </>
      ) : null}
    </div>
  );
}
