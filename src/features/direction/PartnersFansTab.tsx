import { DIRECTION_ENUMS, getPartnerLabel } from "@/data/enums";
import { DIRECTION_FIELD_META, humanizeKey } from "@/data/fieldMeta";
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
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asBool, asNumber, asRecord, asString } from "@/utils/safeJson";

const FAN_KIND_OPTIONS = Object.entries(DIRECTION_ENUMS.fan_groups_kind.items).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

function metaOf(key: string) {
  return (
    DIRECTION_FIELD_META[key] ?? {
      label: humanizeKey(key),
      group: "Partners & Fans",
      tooltip: "",
    }
  );
}

export function PartnersFansTab({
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

  const partners = asRecord(getVal(ptr("Partners"))) ?? {};
  const dealNamesRaw = asRecord(getVal(ptr("DealNames"))) ?? {};
  const dealNames: Record<string, string> = {};
  for (const [k, v] of Object.entries(dealNamesRaw)) {
    if (typeof v === "string") dealNames[k] = v;
  }

  const fanGroups = asArray(getVal(ptr("FanGroups")));

  const parentRelPtr = ptr("ParentRelation");
  const parentRel = asRecord(getVal(parentRelPtr)) ?? {};
  const baseParentRel = asRecord(getByPointer(baseDoc, parentRelPtr)) ?? {};

  const affSatPtr = ptr("AffiliateSat");
  const affSat = asRecord(getVal(affSatPtr)) ?? {};
  const baseAffSat = asRecord(getByPointer(baseDoc, affSatPtr)) ?? {};

  const defLinksPtr = ptr("DefinitiveLinks");
  const defLinks = asRecord(getVal(defLinksPtr)) ?? {};

  const affRefusedPtr = ptr("AffRefused");
  const affRefused = asArray(getVal(affRefusedPtr));
  const modAffiliates = asArray(getVal(ptr("ModAffiliates")));
  const refusals = asArray(getVal(ptr("Refusals")));
  const fanLevers = asArray(getVal(ptr("FanLevers")));

  const partnerSatMeta = metaOf("Partners.Satisfaction");
  const fgNameMeta = metaOf("FanGroups.Name");
  const fgKindMeta = metaOf("FanGroups.Kind");
  const fgMoodMeta = metaOf("FanGroups.Mood");
  const fgRadicalMeta = metaOf("FanGroups.Radical");
  const fgSizeMeta = metaOf("FanGroups.Size");
  const fgInfluenceMeta = metaOf("FanGroups.Influence");
  const parentAskMeta = metaOf("ParentAskSeason");
  const affRefusedMeta = metaOf("AffRefused");

  return (
    <div className="space-y-4">
      {/* Commercial Partners */}
      <SectionCard
        title={`Commercial Partners (${Object.keys(partners).length})`}
        description="Active sponsorship agreements, satisfaction levels, and objective bonus tracking."
      >
        {Object.keys(partners).length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">No active sponsor partners.</p>
        ) : (
          <div className="space-y-3">
            {Object.entries(partners).map(([key, raw]) => {
              const rec = asRecord(raw) ?? {};
              const typeId = asNumber(rec["Type"], 0);
              const partnerLabel = getPartnerLabel(key, typeId, dealNames);
              const pPtr = (f: string) => ptr("Partners", key, f);
              return (
                <div
                  key={key}
                  className="rounded border border-[#262C38] bg-[#0F1115] p-3"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#E5E7EB]">{partnerLabel}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <FieldRow
                      label={partnerSatMeta.label}
                      tooltip={partnerSatMeta.tooltip}
                      dirty={dirty.isDirty(pPtr("Satisfaction"))}
                      onRevert={() => dirty.revertPointer(pPtr("Satisfaction"))}
                    >
                      <SliderInput
                        value={asNumber(getVal(pPtr("Satisfaction")), 50)}
                        min={0}
                        max={100}
                        ariaLabel={`${partnerLabel} ${partnerSatMeta.label}`}
                        onChange={(v) => setVal(pPtr("Satisfaction"), Math.round(v))}
                      />
                    </FieldRow>
                    {(["GoalBonus", "Met", "Missed"] as const).map((f) => {
                      const fMeta = metaOf(`Partners.${f}`);
                      return (
                        <FieldRow
                          key={f}
                          label={fMeta.label}
                          tooltip={fMeta.tooltip}
                          dirty={dirty.isDirty(pPtr(f))}
                          onRevert={() => dirty.revertPointer(pPtr(f))}
                        >
                          <NumberInput
                            value={asNumber(getVal(pPtr(f)), 0)}
                            min={0}
                            ariaLabel={`${partnerLabel} ${fMeta.label}`}
                            onChange={(v) => setVal(pPtr(f), v)}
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

      {/* Fan Groups */}
      <SectionCard title={`Fan Groups (${fanGroups.length})`}>
        {fanGroups.length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">No fan groups recorded.</p>
        ) : (
          <div className="space-y-3">
            {fanGroups.map((raw, idx) => {
              const rec = asRecord(raw) ?? {};
              const fgPtr = (f: string) => ptr("FanGroups", idx, f);
              const promises = asArray(rec["Promises"]);
              return (
                <div
                  key={idx}
                  className="rounded border border-[#262C38] bg-[#0F1115] p-3"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                    <FieldRow
                      label={fgNameMeta.label}
                      tooltip={fgNameMeta.tooltip}
                      dirty={dirty.isDirty(fgPtr("Name"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Name"))}
                    >
                      <TextInput
                        value={asString(getVal(fgPtr("Name")), "")}
                        ariaLabel={`Fan Group ${idx + 1} ${fgNameMeta.label}`}
                        onChange={(v) => setVal(fgPtr("Name"), v ?? "")}
                      />
                    </FieldRow>
                    <FieldRow
                      label={fgKindMeta.label}
                      tooltip={fgKindMeta.tooltip}
                      dirty={dirty.isDirty(fgPtr("Kind"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Kind"))}
                    >
                      <SelectInput
                        value={asNumber(getVal(fgPtr("Kind")), 0)}
                        numeric
                        options={FAN_KIND_OPTIONS}
                        ariaLabel={`Fan Group ${idx + 1} ${fgKindMeta.label}`}
                        onChange={(v) => setVal(fgPtr("Kind"), v)}
                      />
                    </FieldRow>
                    <FieldRow
                      label={fgMoodMeta.label}
                      tooltip={fgMoodMeta.tooltip}
                      dirty={dirty.isDirty(fgPtr("Mood"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Mood"))}
                    >
                      <SliderInput
                        value={asNumber(getVal(fgPtr("Mood")), 50)}
                        min={0}
                        max={100}
                        ariaLabel={`Fan Group ${idx + 1} ${fgMoodMeta.label}`}
                        onChange={(v) => setVal(fgPtr("Mood"), Math.round(v))}
                      />
                    </FieldRow>
                    <FieldRow
                      label={fgRadicalMeta.label}
                      tooltip={fgRadicalMeta.tooltip}
                      caution={asNumber(getVal(fgPtr("Radical")), 0) > 50}
                      dirty={dirty.isDirty(fgPtr("Radical"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Radical"))}
                    >
                      <NumberInput
                        value={asNumber(getVal(fgPtr("Radical")), 0)}
                        min={0}
                        max={100}
                        ariaLabel={`Fan Group ${idx + 1} ${fgRadicalMeta.label}`}
                        onChange={(v) => setVal(fgPtr("Radical"), v)}
                      />
                    </FieldRow>
                    <FieldRow
                      label={fgSizeMeta.label}
                      tooltip={fgSizeMeta.tooltip}
                      dirty={dirty.isDirty(fgPtr("Size"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Size"))}
                    >
                      <NumberInput
                        value={asNumber(getVal(fgPtr("Size")), 0)}
                        min={0}
                        ariaLabel={`Fan Group ${idx + 1} ${fgSizeMeta.label}`}
                        onChange={(v) => setVal(fgPtr("Size"), v)}
                      />
                    </FieldRow>
                    <FieldRow
                      label={fgInfluenceMeta.label}
                      tooltip={fgInfluenceMeta.tooltip}
                      dirty={dirty.isDirty(fgPtr("Influence"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Influence"))}
                    >
                      <NumberInput
                        value={asNumber(getVal(fgPtr("Influence")), 0)}
                        min={0}
                        max={100}
                        ariaLabel={`Fan Group ${idx + 1} ${fgInfluenceMeta.label}`}
                        onChange={(v) => setVal(fgPtr("Influence"), v)}
                      />
                    </FieldRow>
                    {(["Charter", "SelfSteward", "Travel"] as const).map((flag) => {
                      const flagMeta = metaOf(`FanGroups.${flag}`);
                      return (
                        <FieldRow
                          key={flag}
                          label={flagMeta.label}
                          tooltip={flagMeta.tooltip}
                          dirty={dirty.isDirty(fgPtr(flag))}
                          onRevert={() => dirty.revertPointer(fgPtr(flag))}
                        >
                          <ToggleInput
                            checked={asBool(getVal(fgPtr(flag)), false)}
                            onChange={(v) => setVal(fgPtr(flag), v)}
                          />
                        </FieldRow>
                      );
                    })}
                  </div>
                  {promises.length > 0 ? (
                    <p className="mt-2 text-[11px] text-[#9CA3AF]">
                      Active Promises: {promises.length} (enable Developer Mode in Settings to
                      inspect in Raw JSON)
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Parent & Affiliate Standing */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Parent Club Standing">
          <RecordNumberGrid
            record={parentRel}
            baseRecord={baseParentRel}
            basePointer={parentRelPtr}
            formatLabel={(id) => `Club #${id}`}
            tooltip={metaOf("ParentRelation").tooltip}
            min={0}
            max={100}
            onChange={(p, o, n) => dirty.stageSet(p, o, n)}
            onRevert={(p) => dirty.revertPointer(p)}
            isDirty={(p) => dirty.isDirty(p)}
          />
        </SectionCard>

        <SectionCard title="Affiliate Club Satisfaction">
          <RecordNumberGrid
            record={affSat}
            baseRecord={baseAffSat}
            basePointer={affSatPtr}
            formatLabel={(id) => `Club #${id}`}
            tooltip={metaOf("AffiliateSat").tooltip}
            min={0}
            max={100}
            onChange={(p, o, n) => dirty.stageSet(p, o, n)}
            onRevert={(p) => dirty.revertPointer(p)}
            isDirty={(p) => dirty.isDirty(p)}
          />
        </SectionCard>
      </div>

      {/* Advanced: Affiliate Link Agreements & Refusals */}
      {mode === "advanced" ? (
        <>
          <SectionCard
            title={`Affiliate Link Agreements (${Object.keys(defLinks).length})`}
            description="Toggle individual partnership perks or apply a standard affiliation preset."
          >
            {Object.keys(defLinks).length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">No affiliate link agreements recorded.</p>
            ) : (
              <div className="space-y-3">
                {Object.keys(defLinks).map((clubKey) => {
                  const maskPtr = ptr("DefinitiveLinks", clubKey, 1);
                  const perkMask = asNumber(getVal(maskPtr), 0);

                  const toggleBit = (bit: number) => {
                    const nextMask = (perkMask & bit) !== 0 ? perkMask & ~bit : perkMask | bit;
                    setVal(maskPtr, nextMask);
                  };

                  return (
                    <div
                      key={clubKey}
                      className="space-y-2.5 rounded border border-[#262C38] bg-[#0F1115] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs font-medium text-[#E5E7EB]">
                          Affiliate Club #{clubKey}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {Object.entries(DIRECTION_ENUMS.affiliations_bitmask.presets).map(
                            ([presetName, presetVal]) => (
                              <button
                                key={presetName}
                                type="button"
                                onClick={() => setVal(maskPtr, presetVal)}
                                className="rounded border border-[#262C38] bg-[#161920] px-2 py-0.5 text-[11px] text-[#9CA3AF] hover:border-[#3B6EA5] hover:text-[#E5E7EB]"
                              >
                                {presetName}
                              </button>
                            ),
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
                        {DIRECTION_ENUMS.affiliations_bitmask.flags.map((flag) => {
                          const active = (perkMask & flag.bit) !== 0;
                          return (
                            <label
                              key={flag.bit}
                              className={`flex cursor-pointer items-center gap-1.5 rounded border px-2 py-1 text-[11px] ${
                                active
                                  ? "border-[#3B6EA5]/60 bg-[#3B6EA5]/15 text-[#E5E7EB]"
                                  : "border-[#262C38]/70 bg-[#161920] text-[#9CA3AF]"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={active}
                                onChange={() => toggleBit(flag.bit)}
                                className="accent-[#3B6EA5]"
                              />
                              <span className="truncate">{humanizeKey(flag.name)}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Affiliate Cooldowns & Refusals">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <FieldRow
                label={parentAskMeta.label}
                tooltip={parentAskMeta.tooltip}
                dirty={dirty.isDirty(ptr("ParentAskSeason"))}
                onRevert={() => dirty.revertPointer(ptr("ParentAskSeason"))}
              >
                <NumberInput
                  value={asNumber(getVal(ptr("ParentAskSeason")), 0)}
                  min={0}
                  ariaLabel={parentAskMeta.label}
                  onChange={(v) => setVal(ptr("ParentAskSeason"), v)}
                />
              </FieldRow>

              <FieldRow
                label={`${affRefusedMeta.label} (${affRefused.length})`}
                tooltip={affRefusedMeta.tooltip}
                hint="Comma-separated club IDs — clear to reset refusals"
                dirty={dirty.isDirty(affRefusedPtr)}
                onRevert={() => dirty.revertPointer(affRefusedPtr)}
              >
                <TextInput
                  value={affRefused.map((x) => String(x)).join(", ")}
                  ariaLabel={affRefusedMeta.label}
                  onChange={(v) => {
                    const nums = (v ?? "")
                      .split(",")
                      .map((s) => parseInt(s.trim(), 10))
                      .filter((n) => Number.isFinite(n));
                    setVal(affRefusedPtr, nums);
                  }}
                />
              </FieldRow>

              <div className="rounded border border-[#262C38]/70 bg-[#0F1115]/60 p-2.5 text-xs text-[#9CA3AF]">
                <p className="font-mono-tabular">
                  Mod Affiliates: {modAffiliates.length} · Recorded Refusals: {refusals.length} ·
                  Fan Levers: {fanLevers.length}
                </p>
                <p className="mt-1 text-[11px]">
                  Enable Developer Mode in Settings to inspect these arrays in Raw JSON.
                </p>
              </div>
            </div>
          </SectionCard>
        </>
      ) : null}
    </div>
  );
}
