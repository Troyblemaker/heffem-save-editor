import { DIRECTION_ENUMS } from "@/data/enums";
import { DIRECTION_FIELD_META, humanizeKey } from "@/data/fieldMeta";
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

const RELATION_FIELDS = [
  "Trust",
  "City",
  "Region",
  "Fans",
  "Federation",
  "Comfort",
  "Atmosphere",
] as const;

const PRICING_FIELDS = [
  "CrowdBase",
  "CrowdWrote",
  "CrowdLift",
  "BaseMatchPrice",
  "BaseSeasonPrice",
  "NextMatchPrice",
] as const;

function metaOf(key: string) {
  return (
    DIRECTION_FIELD_META[key] ?? {
      label: humanizeKey(key),
      group: "Board & Relations",
      tooltip: "",
    }
  );
}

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

  const inCrisis = asBool(getVal(ptr("InCrisis")), false);
  const crisisMeta = metaOf("InCrisis");
  const pricesMeta = metaOf("Opt.Prices");
  const satLoanMeta = metaOf("Opt.SatLoanMax");
  const chairStatusMeta = metaOf("LastChairStatus");
  const chairSellingMeta = metaOf("LastChairSelling");
  const chairAttrMeta = metaOf("ChairAttrs");
  const boardAttrMeta = metaOf("BoardAttrs");

  return (
    <div className="space-y-4">
      <SectionCard
        title="Relations & Club Atmosphere"
        description="Standing with the board, local community, supporters, federation, and matchday atmosphere."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {RELATION_FIELDS.map((field) => {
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
                <SliderInput
                  value={asNumber(getVal(p), 50)}
                  min={0}
                  max={100}
                  step={1}
                  ariaLabel={meta.label}
                  onChange={(v) => setVal(p, Math.round(v))}
                />
              </FieldRow>
            );
          })}

          <FieldRow
            label={crisisMeta.label}
            tooltip={crisisMeta.tooltip}
            caution={inCrisis}
            dirty={dirty.isDirty(ptr("InCrisis"))}
            onRevert={() => dirty.revertPointer(ptr("InCrisis"))}
          >
            <ToggleInput
              checked={inCrisis}
              label={inCrisis ? "Crisis Active" : "Off"}
              onChange={(v) => setVal(ptr("InCrisis"), v)}
            />
          </FieldRow>
        </div>
      </SectionCard>

      <SectionCard
        title="Front Office Options"
        description={`Global pricing multiplier (${DIRECTION_ENUMS.limits.prices_min_pct}–${DIRECTION_ENUMS.limits.prices_max_pct}%) and active Front Office sub-modules.`}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldRow
            label={pricesMeta.label}
            tooltip={pricesMeta.tooltip}
            dirty={dirty.isDirty(optPtr("Prices"))}
            onRevert={() => dirty.revertPointer(optPtr("Prices"))}
          >
            <SliderInput
              value={asNumber(getVal(optPtr("Prices")), 100)}
              min={DIRECTION_ENUMS.limits.prices_min_pct}
              max={DIRECTION_ENUMS.limits.prices_max_pct}
              step={5}
              formatValue={(v) => `${v}%`}
              ariaLabel={pricesMeta.label}
              onChange={(v) => setVal(optPtr("Prices"), Math.round(v))}
            />
          </FieldRow>

          <FieldRow
            label={satLoanMeta.label}
            tooltip={satLoanMeta.tooltip}
            dirty={dirty.isDirty(optPtr("SatLoanMax"))}
            onRevert={() => dirty.revertPointer(optPtr("SatLoanMax"))}
          >
            <NumberInput
              value={asNumber(getVal(optPtr("SatLoanMax")), 5)}
              min={0}
              max={50}
              ariaLabel={satLoanMeta.label}
              onChange={(v) => setVal(optPtr("SatLoanMax"), v)}
            />
          </FieldRow>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {MODULE_TOGGLES.map((key) => {
            const p = optPtr(key);
            const meta = metaOf(`Opt.${key}`);
            return (
              <FieldRow
                key={key}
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
        </div>
      </SectionCard>

      {mode === "advanced" ? (
        <>
          <SectionCard title="Board Profile, Attendance & Ticket Pricing">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {PRICING_FIELDS.map((field) => {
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
                      ariaLabel={meta.label}
                      onChange={(v) => setVal(p, v)}
                    />
                  </FieldRow>
                );
              })}

              <FieldRow
                label={chairStatusMeta.label}
                tooltip={chairStatusMeta.tooltip}
                dirty={dirty.isDirty(ptr("LastChairStatus"))}
                onRevert={() => dirty.revertPointer(ptr("LastChairStatus"))}
              >
                <TextInput
                  value={asString(getVal(ptr("LastChairStatus")), "")}
                  ariaLabel={chairStatusMeta.label}
                  onChange={(v) => setVal(ptr("LastChairStatus"), v ?? "")}
                />
              </FieldRow>

              <FieldRow
                label={chairSellingMeta.label}
                tooltip={chairSellingMeta.tooltip}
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
                ["ChairAttrs", "Chairman Attributes", chairAttrMeta, chairAttrs],
                ["BoardAttrs", "Board Attributes", boardAttrMeta, boardAttrs],
              ] as const
            ).map(([name, heading, attrMeta, arr]) =>
              arr.length > 0 ? (
                <div key={name} className="mt-4">
                  <p className="mb-2 text-xs font-medium text-[#9CA3AF]">{heading}</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {arr.map((v, idx) => {
                      const p = ptr(name, idx);
                      const itemLabel = `${attrMeta.label} ${idx + 1}`;
                      return (
                        <FieldRow
                          key={idx}
                          label={itemLabel}
                          tooltip={attrMeta.tooltip}
                          dirty={dirty.isDirty(p)}
                          onRevert={() => dirty.revertPointer(p)}
                        >
                          <NumberInput
                            value={asNumber(v, 0)}
                            ariaLabel={itemLabel}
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

          <SectionCard
            title="Board Request Cooldowns"
            description="Last season year each board request was used. Lowering a year clears its cooldown."
          >
            <RecordNumberGrid
              record={reqSeason}
              baseRecord={baseReqSeason}
              basePointer={reqPtr}
              formatLabel={humanizeKey}
              tooltip={metaOf("RequestSeason").tooltip}
              onChange={(p, o, n) => dirty.stageSet(p, o, n)}
              onRevert={(p) => dirty.revertPointer(p)}
              isDirty={(p) => dirty.isDirty(p)}
            />
          </SectionCard>

          <SectionCard
            title="Goodwill Gesture Cooldowns"
            description="Last season year each community or supporter gesture was performed."
          >
            <RecordNumberGrid
              record={gestSeason}
              baseRecord={baseGestSeason}
              basePointer={gestPtr}
              formatLabel={humanizeKey}
              tooltip={metaOf("GestureSeason").tooltip}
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
