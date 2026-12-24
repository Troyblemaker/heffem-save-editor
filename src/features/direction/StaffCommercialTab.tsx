import { DIRECTION_ENUMS } from "@/data/enums";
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

const STAFF_LEVEL_OPTIONS = DIRECTION_ENUMS.staff_posts.level_labels.map((label, idx) => ({
  value: idx,
  label: `${idx}: ${label}`,
}));

const DIGITAL_TEAM_OPTIONS = Object.entries(DIRECTION_ENUMS.digital_team.items).map(([k, v]) => ({
  value: Number(k),
  label: `${k}: ${v}`,
}));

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

  return (
    <div className="space-y-4">
      <SectionCard
        title="Executive Directors (Staff[0..5])"
        description="6 verified director posts (Level 0–5)."
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {DIRECTION_ENUMS.staff_posts.items.map((post) => {
            const lvlPtr = ptr("Staff", post.id);
            const payPtr = ptr("StaffPay", post.id);
            const namePtr = ptr("StaffName", post.id);
            const profPtr = ptr("StaffProfile", post.id);
            const sincePtr = ptr("StaffSince", post.id);

            return (
              <div
                key={post.id}
                className="space-y-2 rounded border border-[#262C38] bg-[#0F1115] p-3"
              >
                <p className="text-xs font-semibold text-[#E5E7EB]">
                  {post.id}: {post.label}
                </p>
                <FieldRow
                  label="Level (0–5)"
                  dirty={dirty.isDirty(lvlPtr)}
                  onRevert={() => dirty.revertPointer(lvlPtr)}
                >
                  <SelectInput
                    value={asNumber(staff[post.id], 0)}
                    numeric
                    options={STAFF_LEVEL_OPTIONS}
                    ariaLabel={`${post.label} level`}
                    onChange={(v) => setVal(lvlPtr, v)}
                  />
                </FieldRow>
                <FieldRow
                  label="Name"
                  dirty={dirty.isDirty(namePtr)}
                  onRevert={() => dirty.revertPointer(namePtr)}
                >
                  <TextInput
                    value={asString(staffName[post.id], "")}
                    ariaLabel={`${post.label} name`}
                    onChange={(v) => setVal(namePtr, v ?? "")}
                  />
                </FieldRow>
                <FieldRow
                  label="Pay"
                  dirty={dirty.isDirty(payPtr)}
                  onRevert={() => dirty.revertPointer(payPtr)}
                >
                  <NumberInput
                    value={asNumber(staffPay[post.id], 0)}
                    min={0}
                    ariaLabel={`${post.label} pay`}
                    onChange={(v) => setVal(payPtr, v)}
                  />
                </FieldRow>
                {mode === "advanced" ? (
                  <div className="grid grid-cols-2 gap-2">
                    <FieldRow
                      label="Profile"
                      dirty={dirty.isDirty(profPtr)}
                      onRevert={() => dirty.revertPointer(profPtr)}
                    >
                      <NumberInput
                        value={asNumber(staffProfile[post.id], 0)}
                        ariaLabel={`${post.label} profile`}
                        onChange={(v) => setVal(profPtr, v)}
                      />
                    </FieldRow>
                    <FieldRow
                      label="Since"
                      hint={formatDayStamp(asNumber(staffSince[post.id], 0))}
                      dirty={dirty.isDirty(sincePtr)}
                      onRevert={() => dirty.revertPointer(sincePtr)}
                    >
                      <NumberInput
                        value={asNumber(staffSince[post.id], 0)}
                        ariaLabel={`${post.label} since`}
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
            label="DigitalTeam (0–2)"
            dirty={dirty.isDirty(ptr("DigitalTeam"))}
            onRevert={() => dirty.revertPointer(ptr("DigitalTeam"))}
          >
            <SelectInput
              value={asNumber(getVal(ptr("DigitalTeam")), 0)}
              numeric
              options={DIGITAL_TEAM_OPTIONS}
              ariaLabel="DigitalTeam"
              onChange={(v) => setVal(ptr("DigitalTeam"), v)}
            />
          </FieldRow>
          <FieldRow
            label="SocialBoost (0–100)"
            dirty={dirty.isDirty(ptr("SocialBoost"))}
            onRevert={() => dirty.revertPointer(ptr("SocialBoost"))}
          >
            <SliderInput
              value={asNumber(getVal(ptr("SocialBoost")), 0)}
              min={0}
              max={100}
              ariaLabel="SocialBoost"
              onChange={(v) => setVal(ptr("SocialBoost"), Math.round(v))}
            />
          </FieldRow>
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-[#9CA3AF]">PlatformBoost.*</p>
          <RecordNumberGrid
            record={platformBoost}
            baseRecord={basePlatformBoost}
            basePointer={platformPtr}
            min={0}
            max={100}
            onChange={(p, o, n) => dirty.stageSet(p, o, n)}
            onRevert={(p) => dirty.revertPointer(p)}
            isDirty={(p) => dirty.isDirty(p)}
          />
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-[#9CA3AF]">
            Stores.* (opened day stamp, 0 = closed)
          </p>
          <RecordNumberGrid
            record={stores}
            baseRecord={baseStores}
            basePointer={storesPtr}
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
            label="Foundation (Tier)"
            dirty={dirty.isDirty(ptr("Foundation"))}
            onRevert={() => dirty.revertPointer(ptr("Foundation"))}
          >
            <NumberInput
              value={asNumber(getVal(ptr("Foundation")), 0)}
              min={0}
              ariaLabel="Foundation"
              onChange={(v) => setVal(ptr("Foundation"), v)}
            />
          </FieldRow>
          {mode === "advanced" ? (
            <>
              <FieldRow
                label="FoundationSpent"
                dirty={dirty.isDirty(ptr("FoundationSpent"))}
                onRevert={() => dirty.revertPointer(ptr("FoundationSpent"))}
              >
                <NumberInput
                  value={asNumber(getVal(ptr("FoundationSpent")), 0)}
                  min={0}
                  ariaLabel="FoundationSpent"
                  onChange={(v) => setVal(ptr("FoundationSpent"), v)}
                />
              </FieldRow>
              <FieldRow
                label="FoundationFund"
                dirty={dirty.isDirty(ptr("FoundationFund"))}
                onRevert={() => dirty.revertPointer(ptr("FoundationFund"))}
              >
                <NumberInput
                  value={asNumber(getVal(ptr("FoundationFund")), 0)}
                  min={0}
                  ariaLabel="FoundationFund"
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
              const label = DIRECTION_ENUMS.foundation_programs.items[key] ?? key;
              const fpPtr = (k: string) => ptr("FoundationPrograms", idx, k);
              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded border border-[#262C38] bg-[#0F1115] p-2.5 sm:grid-cols-3"
                >
                  <div className="flex flex-col justify-center">
                    <span className="text-xs font-medium text-[#E5E7EB]">{label}</span>
                    <span className="font-mono-tabular text-[11px] text-[#9CA3AF]">{key}</span>
                  </div>
                  <FieldRow
                    label="Level"
                    dirty={dirty.isDirty(fpPtr("Level"))}
                    onRevert={() => dirty.revertPointer(fpPtr("Level"))}
                  >
                    <NumberInput
                      value={asNumber(getVal(fpPtr("Level")), 0)}
                      min={0}
                      ariaLabel={`${key} Level`}
                      onChange={(v) => setVal(fpPtr("Level"), v)}
                    />
                  </FieldRow>
                  <FieldRow
                    label="Impact"
                    dirty={dirty.isDirty(fpPtr("Impact"))}
                    onRevert={() => dirty.revertPointer(fpPtr("Impact"))}
                  >
                    <NumberInput
                      value={asNumber(getVal(fpPtr("Impact")), 0)}
                      min={0}
                      ariaLabel={`${key} Impact`}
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
          <SectionCard title={`LocalAids[] (${localAids.length})`}>
            {localAids.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">No LocalAids entries.</p>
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
                        label="Enabled (En)"
                        dirty={dirty.isDirty(aPtr("En"))}
                        onRevert={() => dirty.revertPointer(aPtr("En"))}
                      >
                        <ToggleInput
                          checked={asBool(getVal(aPtr("En")), false)}
                          onChange={(v) => setVal(aPtr("En"), v)}
                        />
                      </FieldRow>
                      <FieldRow
                        label="Monthly"
                        dirty={dirty.isDirty(aPtr("Monthly"))}
                        onRevert={() => dirty.revertPointer(aPtr("Monthly"))}
                      >
                        <NumberInput
                          value={asNumber(getVal(aPtr("Monthly")), 0)}
                          min={0}
                          ariaLabel={`LocalAid ${idx} Monthly`}
                          onChange={(v) => setVal(aPtr("Monthly"), v)}
                        />
                      </FieldRow>
                      <FieldRow
                        label="Left (Months)"
                        dirty={dirty.isDirty(aPtr("Left"))}
                        onRevert={() => dirty.revertPointer(aPtr("Left"))}
                      >
                        <NumberInput
                          value={asNumber(getVal(aPtr("Left")), 0)}
                          min={0}
                          ariaLabel={`LocalAid ${idx} Left`}
                          onChange={(v) => setVal(aPtr("Left"), v)}
                        />
                      </FieldRow>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Content Strategy & CampaignsDone{}">
            <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldRow
                label="ContentLine"
                dirty={dirty.isDirty(ptr("ContentLine"))}
                onRevert={() => dirty.revertPointer(ptr("ContentLine"))}
              >
                <TextInput
                  value={asString(getVal(ptr("ContentLine")), "")}
                  ariaLabel="ContentLine"
                  onChange={(v) => setVal(ptr("ContentLine"), v ?? "")}
                />
              </FieldRow>
              <FieldRow
                label="ContentPlan[] (comma-separated)"
                dirty={dirty.isDirty(ptr("ContentPlan"))}
                onRevert={() => dirty.revertPointer(ptr("ContentPlan"))}
              >
                <TextInput
                  value={contentPlan.map((x) => String(x)).join(", ")}
                  ariaLabel="ContentPlan"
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
