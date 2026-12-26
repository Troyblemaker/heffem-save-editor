import { DIRECTION_ENUMS } from "@/data/enums";
import {
  DIGITAL_TEAM_LABELS,
  DIRECTION_FIELD_META,
  DIRECTOR_ROLE_LABELS,
  humanizeKey,
  SOCIAL_PLATFORM_LABELS,
  STAFF_LEVEL_LABELS,
  STORE_LABELS,
} from "@/data/fieldMeta";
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

const STAFF_LEVEL_OPTIONS = STAFF_LEVEL_LABELS.map((label, idx) => ({
  value: idx,
  label,
}));

const DIGITAL_TEAM_OPTIONS = Object.entries(DIGITAL_TEAM_LABELS).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

function metaOf(key: string) {
  return (
    DIRECTION_FIELD_META[key] ?? {
      label: humanizeKey(key),
      group: "Staff & Commercial",
      tooltip: "",
    }
  );
}

export function StaffCommercialTab({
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

  const staff = asArray(getVal(ptr("Staff")));
  const staffPay = asArray(getVal(ptr("StaffPay")));
  const staffName = asArray(getVal(ptr("StaffName")));
  const staffProfile = asArray(getVal(ptr("StaffProfile")));
  const staffSince = asArray(getVal(ptr("StaffSince")));
  const foundationPrograms = asArray(getVal(ptr("FoundationPrograms")));
  const localAids = asArray(getVal(ptr("LocalAids")));
  const contentPlan = asArray(getVal(ptr("ContentPlan")));

  const platformPtr = ptr("PlatformBoost");
  const platformBoost = asRecord(getVal(platformPtr)) ?? {};
  const basePlatformBoost = asRecord(getByPointer(baseDoc, platformPtr)) ?? {};

  const storesPtr = ptr("Stores");
  const stores = asRecord(getVal(storesPtr)) ?? {};
  const baseStores = asRecord(getByPointer(baseDoc, storesPtr)) ?? {};

  const campaignsPtr = ptr("CampaignsDone");
  const campaignsDone = asRecord(getVal(campaignsPtr)) ?? {};
  const baseCampaignsDone = asRecord(getByPointer(baseDoc, campaignsPtr)) ?? {};

  const staffTierMeta = metaOf("Staff");
  const staffNameMeta = metaOf("StaffName");
  const staffPayMeta = metaOf("StaffPay");
  const staffProfileMeta = metaOf("StaffProfile");
  const staffSinceMeta = metaOf("StaffSince");
  const digitalTeamMeta = metaOf("DigitalTeam");
  const socialBoostMeta = metaOf("SocialBoost");
  const foundationMeta = metaOf("Foundation");
  const foundationSpentMeta = metaOf("FoundationSpent");
  const foundationFundMeta = metaOf("FoundationFund");
  const progLevelMeta = metaOf("FoundationPrograms.Level");
  const progImpactMeta = metaOf("FoundationPrograms.Impact");
  const aidEnMeta = metaOf("LocalAids.En");
  const aidMonthlyMeta = metaOf("LocalAids.Monthly");
  const aidLeftMeta = metaOf("LocalAids.Left");
  const contentLineMeta = metaOf("ContentLine");
  const contentPlanMeta = metaOf("ContentPlan");

  return (
    <div className="space-y-4">
      <SectionCard
        title="Executive Directors"
        description="Hire quality, names, and salaries for the six front-office director posts."
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {DIRECTOR_ROLE_LABELS.map((roleLabel, roleId) => {
            const lvlPtr = ptr("Staff", roleId);
            const payPtr = ptr("StaffPay", roleId);
            const namePtr = ptr("StaffName", roleId);
            const profPtr = ptr("StaffProfile", roleId);
            const sincePtr = ptr("StaffSince", roleId);

            return (
              <div
                key={roleId}
                className="space-y-2 rounded border border-[#262C38] bg-[#0F1115] p-3"
              >
                <p className="text-xs font-semibold text-[#E5E7EB]">{roleLabel}</p>
                <FieldRow
                  label={staffTierMeta.label}
                  tooltip={staffTierMeta.tooltip}
                  dirty={dirty.isDirty(lvlPtr)}
                  onRevert={() => dirty.revertPointer(lvlPtr)}
                >
                  <SelectInput
                    value={asNumber(staff[roleId], 0)}
                    numeric
                    options={STAFF_LEVEL_OPTIONS}
                    ariaLabel={`${roleLabel} ${staffTierMeta.label}`}
                    onChange={(v) => setVal(lvlPtr, v)}
                  />
                </FieldRow>
                <FieldRow
                  label={staffNameMeta.label}
                  tooltip={staffNameMeta.tooltip}
                  dirty={dirty.isDirty(namePtr)}
                  onRevert={() => dirty.revertPointer(namePtr)}
                >
                  <TextInput
                    value={asString(staffName[roleId], "")}
                    ariaLabel={`${roleLabel} ${staffNameMeta.label}`}
                    onChange={(v) => setVal(namePtr, v ?? "")}
                  />
                </FieldRow>
                <FieldRow
                  label={staffPayMeta.label}
                  tooltip={staffPayMeta.tooltip}
                  dirty={dirty.isDirty(payPtr)}
                  onRevert={() => dirty.revertPointer(payPtr)}
                >
                  <NumberInput
                    value={asNumber(staffPay[roleId], 0)}
                    min={0}
                    ariaLabel={`${roleLabel} ${staffPayMeta.label}`}
                    onChange={(v) => setVal(payPtr, v)}
                  />
                </FieldRow>
                {mode === "advanced" ? (
                  <div className="grid grid-cols-2 gap-2">
                    <FieldRow
                      label={staffProfileMeta.label}
                      tooltip={staffProfileMeta.tooltip}
                      dirty={dirty.isDirty(profPtr)}
                      onRevert={() => dirty.revertPointer(profPtr)}
                    >
                      <NumberInput
                        value={asNumber(staffProfile[roleId], 0)}
                        ariaLabel={`${roleLabel} ${staffProfileMeta.label}`}
                        onChange={(v) => setVal(profPtr, v)}
                      />
                    </FieldRow>
                    <FieldRow
                      label={staffSinceMeta.label}
                      tooltip={staffSinceMeta.tooltip}
                      hint={formatDayStamp(asNumber(staffSince[roleId], 0))}
                      dirty={dirty.isDirty(sincePtr)}
                      onRevert={() => dirty.revertPointer(sincePtr)}
                    >
                      <NumberInput
                        value={asNumber(staffSince[roleId], 0)}
                        ariaLabel={`${roleLabel} ${staffSinceMeta.label}`}
                        onChange={(v) => setVal(sincePtr, v)}
                      />
                    </FieldRow>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title="Digital Team, Social Platforms & Retail Stores">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldRow
            label={digitalTeamMeta.label}
            tooltip={digitalTeamMeta.tooltip}
            dirty={dirty.isDirty(ptr("DigitalTeam"))}
            onRevert={() => dirty.revertPointer(ptr("DigitalTeam"))}
          >
            <SelectInput
              value={asNumber(getVal(ptr("DigitalTeam")), 0)}
              numeric
              options={DIGITAL_TEAM_OPTIONS}
              ariaLabel={digitalTeamMeta.label}
              onChange={(v) => setVal(ptr("DigitalTeam"), v)}
            />
          </FieldRow>
          <FieldRow
            label={socialBoostMeta.label}
            tooltip={socialBoostMeta.tooltip}
            dirty={dirty.isDirty(ptr("SocialBoost"))}
            onRevert={() => dirty.revertPointer(ptr("SocialBoost"))}
          >
            <SliderInput
              value={asNumber(getVal(ptr("SocialBoost")), 0)}
              min={0}
              max={100}
              ariaLabel={socialBoostMeta.label}
              onChange={(v) => setVal(ptr("SocialBoost"), Math.round(v))}
            />
          </FieldRow>
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-[#9CA3AF]">Social Platform Boosts</p>
          <RecordNumberGrid
            record={platformBoost}
            baseRecord={basePlatformBoost}
            basePointer={platformPtr}
            labels={SOCIAL_PLATFORM_LABELS}
            formatLabel={humanizeKey}
            tooltip={metaOf("PlatformBoost").tooltip}
            min={0}
            max={100}
            onChange={(p, o, n) => dirty.stageSet(p, o, n)}
            onRevert={(p) => dirty.revertPointer(p)}
            isDirty={(p) => dirty.isDirty(p)}
          />
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-[#9CA3AF]">
            Official Club Stores (0 = closed)
          </p>
          <RecordNumberGrid
            record={stores}
            baseRecord={baseStores}
            basePointer={storesPtr}
            labels={STORE_LABELS}
            formatLabel={humanizeKey}
            tooltip={metaOf("Stores").tooltip}
            min={0}
            onChange={(p, o, n) => dirty.stageSet(p, o, n)}
            onRevert={(p) => dirty.revertPointer(p)}
            isDirty={(p) => dirty.isDirty(p)}
          />
        </div>
      </SectionCard>

      <SectionCard title="Club Foundation & Programs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FieldRow
            label={foundationMeta.label}
            tooltip={foundationMeta.tooltip}
            dirty={dirty.isDirty(ptr("Foundation"))}
            onRevert={() => dirty.revertPointer(ptr("Foundation"))}
          >
            <NumberInput
              value={asNumber(getVal(ptr("Foundation")), 0)}
              min={0}
              ariaLabel={foundationMeta.label}
              onChange={(v) => setVal(ptr("Foundation"), v)}
            />
          </FieldRow>
          {mode === "advanced" ? (
            <>
              <FieldRow
                label={foundationSpentMeta.label}
                tooltip={foundationSpentMeta.tooltip}
                dirty={dirty.isDirty(ptr("FoundationSpent"))}
                onRevert={() => dirty.revertPointer(ptr("FoundationSpent"))}
              >
                <NumberInput
                  value={asNumber(getVal(ptr("FoundationSpent")), 0)}
                  min={0}
                  ariaLabel={foundationSpentMeta.label}
                  onChange={(v) => setVal(ptr("FoundationSpent"), v)}
                />
              </FieldRow>
              <FieldRow
                label={foundationFundMeta.label}
                tooltip={foundationFundMeta.tooltip}
                dirty={dirty.isDirty(ptr("FoundationFund"))}
                onRevert={() => dirty.revertPointer(ptr("FoundationFund"))}
              >
                <NumberInput
                  value={asNumber(getVal(ptr("FoundationFund")), 0)}
                  min={0}
                  ariaLabel={foundationFundMeta.label}
                  onChange={(v) => setVal(ptr("FoundationFund"), v)}
                />
              </FieldRow>
            </>
          ) : null}
        </div>

        {foundationPrograms.length > 0 ? (
          <div className="mt-3 space-y-2">
            {foundationPrograms.map((raw, idx) => {
              const rec = asRecord(raw) ?? {};
              const key = asString(rec["Key"], `prog-${idx}`);
              const label =
                DIRECTION_ENUMS.foundation_programs.items[key] ?? humanizeKey(key);
              const fpPtr = (k: string) => ptr("FoundationPrograms", idx, k);
              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded border border-[#262C38] bg-[#0F1115] p-2.5 sm:grid-cols-3"
                >
                  <div className="flex flex-col justify-center">
                    <span className="text-xs font-medium text-[#E5E7EB]">{label}</span>
                  </div>
                  <FieldRow
                    label={progLevelMeta.label}
                    tooltip={progLevelMeta.tooltip}
                    dirty={dirty.isDirty(fpPtr("Level"))}
                    onRevert={() => dirty.revertPointer(fpPtr("Level"))}
                  >
                    <NumberInput
                      value={asNumber(getVal(fpPtr("Level")), 0)}
                      min={0}
                      ariaLabel={`${label} ${progLevelMeta.label}`}
                      onChange={(v) => setVal(fpPtr("Level"), v)}
                    />
                  </FieldRow>
                  <FieldRow
                    label={progImpactMeta.label}
                    tooltip={progImpactMeta.tooltip}
                    dirty={dirty.isDirty(fpPtr("Impact"))}
                    onRevert={() => dirty.revertPointer(fpPtr("Impact"))}
                  >
                    <NumberInput
                      value={asNumber(getVal(fpPtr("Impact")), 0)}
                      min={0}
                      ariaLabel={`${label} ${progImpactMeta.label}`}
                      onChange={(v) => setVal(fpPtr("Impact"), v)}
                    />
                  </FieldRow>
                </div>
              );
            })}
          </div>
        ) : null}
      </SectionCard>

      {mode === "advanced" ? (
        <>
          <SectionCard title={`Local Community Grants (${localAids.length})`}>
            {localAids.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">No local community grants recorded.</p>
            ) : (
              <div className="space-y-2">
                {localAids.map((_, idx) => {
                  const aPtr = (k: string) => ptr("LocalAids", idx, k);
                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 rounded border border-[#262C38] bg-[#0F1115] p-2.5 sm:grid-cols-3"
                    >
                      <FieldRow
                        label={aidEnMeta.label}
                        tooltip={aidEnMeta.tooltip}
                        dirty={dirty.isDirty(aPtr("En"))}
                        onRevert={() => dirty.revertPointer(aPtr("En"))}
                      >
                        <ToggleInput
                          checked={asBool(getVal(aPtr("En")), false)}
                          onChange={(v) => setVal(aPtr("En"), v)}
                        />
                      </FieldRow>
                      <FieldRow
                        label={aidMonthlyMeta.label}
                        tooltip={aidMonthlyMeta.tooltip}
                        dirty={dirty.isDirty(aPtr("Monthly"))}
                        onRevert={() => dirty.revertPointer(aPtr("Monthly"))}
                      >
                        <NumberInput
                          value={asNumber(getVal(aPtr("Monthly")), 0)}
                          min={0}
                          ariaLabel={`Local Grant ${idx + 1} ${aidMonthlyMeta.label}`}
                          onChange={(v) => setVal(aPtr("Monthly"), v)}
                        />
                      </FieldRow>
                      <FieldRow
                        label={aidLeftMeta.label}
                        tooltip={aidLeftMeta.tooltip}
                        dirty={dirty.isDirty(aPtr("Left"))}
                        onRevert={() => dirty.revertPointer(aPtr("Left"))}
                      >
                        <NumberInput
                          value={asNumber(getVal(aPtr("Left")), 0)}
                          min={0}
                          ariaLabel={`Local Grant ${idx + 1} ${aidLeftMeta.label}`}
                          onChange={(v) => setVal(aPtr("Left"), v)}
                        />
                      </FieldRow>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Content Strategy & Completed Campaigns">
            <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldRow
                label={contentLineMeta.label}
                tooltip={contentLineMeta.tooltip}
                dirty={dirty.isDirty(ptr("ContentLine"))}
                onRevert={() => dirty.revertPointer(ptr("ContentLine"))}
              >
                <TextInput
                  value={asString(getVal(ptr("ContentLine")), "")}
                  ariaLabel={contentLineMeta.label}
                  onChange={(v) => setVal(ptr("ContentLine"), v ?? "")}
                />
              </FieldRow>
              <FieldRow
                label={contentPlanMeta.label}
                tooltip={contentPlanMeta.tooltip}
                hint="Comma-separated topics"
                dirty={dirty.isDirty(ptr("ContentPlan"))}
                onRevert={() => dirty.revertPointer(ptr("ContentPlan"))}
              >
                <TextInput
                  value={contentPlan.map((x) => String(x)).join(", ")}
                  ariaLabel={contentPlanMeta.label}
                  onChange={(v) => {
                    const items = (v ?? "")
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    setVal(ptr("ContentPlan"), items);
                  }}
                />
              </FieldRow>
            </div>
            <RecordNumberGrid
              record={campaignsDone}
              baseRecord={baseCampaignsDone}
              basePointer={campaignsPtr}
              formatLabel={humanizeKey}
              tooltip={metaOf("CampaignsDone").tooltip}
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
