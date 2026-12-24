import { DIRECTION_ENUMS, getPartnerLabel } from "@/data/enums";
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
  label: `${k}: ${v}`,
}));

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

  return (
    <div className="space-y-4">
      {/* Partners{} */}
      <SectionCard
        title={`Commercial Partners (${Object.keys(partners).length})`}
        description="Displays DealNames[key] alongside verified/numeric Type #N."
      >
        {Object.keys(partners).length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">No active sponsor partners.</p>
        ) : (
          <div className="space-y-3">
            {Object.entries(partners).map(([key, raw]) => {
              const rec = asRecord(raw) ?? {};
              const typeId = asNumber(rec["Type"], 0);
              const pPtr = (f: string) => ptr("Partners", key, f);
              return (
                <div
                  key={key}
                  className="rounded border border-[#262C38] bg-[#0F1115] p-3"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#E5E7EB]">
                      {getPartnerLabel(key, typeId, dealNames)}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#9CA3AF]">{key}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <FieldRow
                      label="Satisfaction (0–100)"
                      dirty={dirty.isDirty(pPtr("Satisfaction"))}
                      onRevert={() => dirty.revertPointer(pPtr("Satisfaction"))}
                    >
                      <SliderInput
                        value={asNumber(getVal(pPtr("Satisfaction")), 50)}
                        min={0}
                        max={100}
                        ariaLabel={`${key} Satisfaction`}
                        onChange={(v) => setVal(pPtr("Satisfaction"), Math.round(v))}
                      />
                    </FieldRow>
                    {(["GoalBonus", "Met", "Missed"] as const).map((f) => (
                      <FieldRow
                        key={f}
                        label={f}
                        dirty={dirty.isDirty(pPtr(f))}
                        onRevert={() => dirty.revertPointer(pPtr(f))}
                      >
                        <NumberInput
                          value={asNumber(getVal(pPtr(f)), 0)}
                          min={0}
                          ariaLabel={`${key} ${f}`}
                          onChange={(v) => setVal(pPtr(f), v)}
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

      {/* FanGroups[] */}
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
                      label="Name"
                      dirty={dirty.isDirty(fgPtr("Name"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Name"))}
                    >
                      <TextInput
                        value={asString(getVal(fgPtr("Name")), "")}
                        ariaLabel={`FanGroup ${idx} Name`}
                        onChange={(v) => setVal(fgPtr("Name"), v ?? "")}
                      />
                    </FieldRow>
                    <FieldRow
                      label="Kind"
                      dirty={dirty.isDirty(fgPtr("Kind"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Kind"))}
                    >
                      <SelectInput
                        value={asNumber(getVal(fgPtr("Kind")), 0)}
                        numeric
                        options={FAN_KIND_OPTIONS}
                        ariaLabel={`FanGroup ${idx} Kind`}
                        onChange={(v) => setVal(fgPtr("Kind"), v)}
                      />
                    </FieldRow>
                    <FieldRow
                      label="Mood (0–100)"
                      dirty={dirty.isDirty(fgPtr("Mood"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Mood"))}
                    >
                      <SliderInput
                        value={asNumber(getVal(fgPtr("Mood")), 50)}
                        min={0}
                        max={100}
                        ariaLabel={`FanGroup ${idx} Mood`}
                        onChange={(v) => setVal(fgPtr("Mood"), Math.round(v))}
                      />
                    </FieldRow>
                    <FieldRow
                      label="Radical (0–100)"
                      caution={asNumber(getVal(fgPtr("Radical")), 0) > 50}
                      dirty={dirty.isDirty(fgPtr("Radical"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Radical"))}
                    >
                      <NumberInput
                        value={asNumber(getVal(fgPtr("Radical")), 0)}
                        min={0}
                        max={100}
                        ariaLabel={`FanGroup ${idx} Radical`}
                        onChange={(v) => setVal(fgPtr("Radical"), v)}
                      />
                    </FieldRow>
                    <FieldRow
                      label="Size"
                      dirty={dirty.isDirty(fgPtr("Size"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Size"))}
                    >
                      <NumberInput
                        value={asNumber(getVal(fgPtr("Size")), 0)}
                        min={0}
                        ariaLabel={`FanGroup ${idx} Size`}
                        onChange={(v) => setVal(fgPtr("Size"), v)}
                      />
                    </FieldRow>
                    <FieldRow
                      label="Influence"
                      dirty={dirty.isDirty(fgPtr("Influence"))}
                      onRevert={() => dirty.revertPointer(fgPtr("Influence"))}
                    >
                      <NumberInput
                        value={asNumber(getVal(fgPtr("Influence")), 0)}
                        min={0}
                        max={100}
                        ariaLabel={`FanGroup ${idx} Influence`}
                        onChange={(v) => setVal(fgPtr("Influence"), v)}
                      />
                    </FieldRow>
                    {(["Charter", "SelfSteward", "Travel"] as const).map((flag) => (
                      <FieldRow
                        key={flag}
                        label={flag}
                        dirty={dirty.isDirty(fgPtr(flag))}
                        onRevert={() => dirty.revertPointer(fgPtr(flag))}
                      >
                        <ToggleInput
                          checked={asBool(getVal(fgPtr(flag)), false)}
                          onChange={(v) => setVal(fgPtr(flag), v)}
                        />
                      </FieldRow>
                    ))}
                  </div>
                  {promises.length > 0 ? (
                    <p className="font-mono-tabular mt-2 text-[11px] text-[#9CA3AF]">
                      Active Promises: {promises.length} (inspect in Raw JSON for full details)
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* ParentRelation & AffiliateSat */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="ParentRelation{} (0–100)">
          <RecordNumberGrid
            record={parentRel}
            baseRecord={baseParentRel}
            basePointer={parentRelPtr}
            min={0}
            max={100}
            onChange={(p, o, n) => dirty.stageSet(p, o, n)}
            onRevert={(p) => dirty.revertPointer(p)}
            isDirty={(p) => dirty.isDirty(p)}
          />
        </SectionCard>

        <SectionCard title="AffiliateSat{} (0–100)">
          <RecordNumberGrid
            record={affSat}
            baseRecord={baseAffSat}
            basePointer={affSatPtr}
            min={0}
            max={100}
            onChange={(p, o, n) => dirty.stageSet(p, o, n)}
            onRevert={(p) => dirty.revertPointer(p)}
            isDirty={(p) => dirty.isDirty(p)}
          />
        </SectionCard>
      </div>

      {/* Advanced: DefinitiveLinks bitmask + Affiliate lists */}
      {mode === "advanced" ? (
        <>
          <SectionCard
            title={`DefinitiveLinks{} Bitmask Editor (${Object.keys(defLinks).length})`}
            description="Entries are [kindFlags, perkBitmask]. Toggle verified affiliation flags below."
          >
            {Object.keys(defLinks).length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">No DefinitiveLinks entries.</p>
            ) : (
              <div className="space-y-3">
                {Object.keys(defLinks).map((clubKey) => {
                  const kindPtr = ptr("DefinitiveLinks", clubKey, 0);
                  const maskPtr = ptr("DefinitiveLinks", clubKey, 1);
                  const kindFlags = asNumber(getVal(kindPtr), 0);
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
                          Affiliate Club UID {clubKey} · kind={kindFlags} · mask={perkMask}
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
                                {presetName} ({presetVal})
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
                              <span className="truncate">{flag.name}</span>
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
                label="ParentAskSeason"
                dirty={dirty.isDirty(ptr("ParentAskSeason"))}
                onRevert={() => dirty.revertPointer(ptr("ParentAskSeason"))}
              >
                <NumberInput
                  value={asNumber(getVal(ptr("ParentAskSeason")), 0)}
                  min={0}
                  ariaLabel="ParentAskSeason"
                  onChange={(v) => setVal(ptr("ParentAskSeason"), v)}
                />
              </FieldRow>

              <FieldRow
                label={`AffRefused[] (${affRefused.length})`}
                hint="Comma-separated club UIDs (clear to reset refusals)"
                dirty={dirty.isDirty(affRefusedPtr)}
                onRevert={() => dirty.revertPointer(affRefusedPtr)}
              >
                <TextInput
                  value={affRefused.map((x) => String(x)).join(", ")}
                  ariaLabel="AffRefused"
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
                  ModAffiliates: {modAffiliates.length} · Refusals: {refusals.length} · FanLevers:{" "}
                  {fanLevers.length}
                </p>
                <p className="mt-1 text-[11px]">
                  Full array inspection available in the Raw JSON tab (M4).
                </p>
              </div>
            </div>
          </SectionCard>
        </>
      ) : null}
    </div>
  );
}
