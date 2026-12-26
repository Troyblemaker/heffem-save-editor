import { useState } from "react";
import { DIRECTION_ENUMS } from "@/data/enums";
import { DIRECTION_FIELD_META, humanizeKey } from "@/data/fieldMeta";
import {
  FieldRow,
  NumberInput,
  SectionCard,
  TextInput,
  ToggleInput,
  type EditorMode,
} from "@/components/ui/FormControls";
import type { DirtyStore } from "@/state/dirtyStore";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asBool, asNumber, asRecord } from "@/utils/safeJson";

function metaOf(key: string) {
  return (
    DIRECTION_FIELD_META[key] ?? {
      label: humanizeKey(key),
      group: "Ownership & Wealth",
      tooltip: "",
    }
  );
}

export function OwnershipWealthTab({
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
  const coachesObj = asRecord(asRecord(baseDoc)?.["Coaches"]) ?? {};
  const coachIds = Object.keys(coachesObj);
  const [selectedCoachId, setSelectedCoachId] = useState<string>(coachIds[0] ?? "");
  const activeCoachId = coachIds.includes(selectedCoachId)
    ? selectedCoachId
    : (coachIds[0] ?? "");

  const ptr = (...segs: (string | number)[]) => buildPointer(["Clubs", clubUid, ...segs]);
  const coachPtr = (...segs: (string | number)[]) =>
    buildPointer(["Coaches", activeCoachId, ...segs]);

  const getVal = (p: string) => dirty.getEffective(baseDoc, p);
  const setVal = (p: string, v: unknown) => dirty.stageSet(p, getByPointer(baseDoc, p), v);

  const shares = asNumber(getVal(ptr("Shares")), 0);
  const president = asBool(getVal(ptr("President")), false);
  const limits = DIRECTION_ENUMS.limits;

  const shareTier =
    shares >= limits.majority_pct
      ? `Majority (${limits.majority_pct}%+ — grants unsackable protection)`
      : shares >= limits.block_pct
        ? `Blocking minority (${limits.block_pct}%+)`
        : shares >= limits.minority_pct
          ? `Minority stake (${limits.minority_pct}%+)`
          : shares >= limits.seat_pct
            ? `Board seat (${limits.seat_pct}%+)`
            : `Below board seat (under ${limits.seat_pct}%)`;

  const wealthMeta = metaOf("Coaches.Wealth");
  const rateMeta = metaOf("Coaches.Rate");
  const sharesMeta = metaOf("Shares");
  const legacyWealthMeta = metaOf("CoachWealth");

  return (
    <div className="space-y-4">
      <SectionCard
        title="Manager Personal Wealth"
        description="Personal wealth balance and salary savings rate tracked across your managerial career."
        actions={
          coachIds.length > 1 ? (
            <select
              aria-label="Select Manager Profile"
              value={activeCoachId}
              onChange={(e) => setSelectedCoachId(e.target.value)}
              className="font-mono-tabular rounded border border-[#262C38] bg-[#0F1115] px-2 py-1 text-xs text-[#E5E7EB]"
            >
              {coachIds.map((id) => (
                <option key={id} value={id}>
                  Manager #{id}
                </option>
              ))}
            </select>
          ) : null
        }
      >
        {activeCoachId ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FieldRow
              label={wealthMeta.label}
              tooltip={wealthMeta.tooltip}
              dirty={dirty.isDirty(coachPtr("Wealth"))}
              onRevert={() => dirty.revertPointer(coachPtr("Wealth"))}
            >
              <NumberInput
                value={asNumber(getVal(coachPtr("Wealth")), 0)}
                min={0}
                ariaLabel={wealthMeta.label}
                onChange={(v) => setVal(coachPtr("Wealth"), v)}
              />
            </FieldRow>

            <FieldRow
              label={rateMeta.label}
              tooltip={rateMeta.tooltip}
              dirty={dirty.isDirty(coachPtr("Rate"))}
              onRevert={() => dirty.revertPointer(coachPtr("Rate"))}
            >
              <NumberInput
                value={asNumber(getVal(coachPtr("Rate")), 100)}
                min={0}
                max={200}
                ariaLabel={rateMeta.label}
                onChange={(v) => setVal(coachPtr("Rate"), v)}
              />
            </FieldRow>
          </div>
        ) : (
          <p className="text-xs text-[#9CA3AF]">No manager wealth profile found in this save.</p>
        )}
      </SectionCard>

      <SectionCard
        title="Club Ownership & Job Security"
        description={`Shareholding milestones: Board Seat (${limits.seat_pct}%), Minority (${limits.minority_pct}%), Blocking (${limits.block_pct}%), Majority & Unsackable (${limits.majority_pct}%).`}
      >
        <div className="mb-3 rounded border border-[#262C38] bg-[#0F1115] px-3 py-2 text-xs">
          <span className="text-[#9CA3AF]">Current Stake Tier: </span>
          <span className="font-mono-tabular font-medium text-[#7AC79E]">
            {shares}% — {shareTier}
            {president ? " · President" : ""}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FieldRow
            label={sharesMeta.label}
            tooltip={sharesMeta.tooltip}
            dirty={dirty.isDirty(ptr("Shares"))}
            onRevert={() => dirty.revertPointer(ptr("Shares"))}
          >
            <NumberInput
              value={shares}
              min={0}
              max={100}
              ariaLabel={sharesMeta.label}
              onChange={(v) => setVal(ptr("Shares"), v)}
            />
          </FieldRow>

          {(["Members", "StockShares"] as const).map((field) => {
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
                  min={0}
                  ariaLabel={meta.label}
                  onChange={(v) => setVal(p, v)}
                />
              </FieldRow>
            );
          })}

          {(["KeepShares", "MadeUnsackable", "President", "SociosDeclared"] as const).map(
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
                  <ToggleInput
                    checked={asBool(getVal(p), false)}
                    onChange={(v) => setVal(p, v)}
                  />
                </FieldRow>
              );
            },
          )}
        </div>
      </SectionCard>

      {mode === "advanced" ? (
        <SectionCard
          title="Advanced Ownership & Protection Details"
          description="Legacy club wealth balance, sacking protection guards, and share history."
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <FieldRow
              label={legacyWealthMeta.label}
              tooltip={legacyWealthMeta.tooltip}
              dirty={dirty.isDirty(ptr("CoachWealth"))}
              onRevert={() => dirty.revertPointer(ptr("CoachWealth"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("CoachWealth")), 0)}
                min={0}
                ariaLabel={legacyWealthMeta.label}
                onChange={(v) => setVal(ptr("CoachWealth"), v)}
              />
            </FieldRow>

            {(
              [
                "GuardUntil",
                "SharesSeason",
                "SharesThisSeason",
                "SharesPaid",
                "MemberFee",
                "Sentiment",
              ] as const
            ).map((field) => {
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

            {(["UnsackableBy", "GuardBy"] as const).map((field) => {
              const p = ptr(field);
              const meta = metaOf(field);
              const raw = getVal(p);
              return (
                <FieldRow
                  key={field}
                  label={meta.label}
                  tooltip={meta.tooltip}
                  dirty={dirty.isDirty(p)}
                  onRevert={() => dirty.revertPointer(p)}
                >
                  <TextInput
                    value={
                      typeof raw === "string"
                        ? raw
                        : raw === null || raw === undefined
                          ? null
                          : String(raw)
                    }
                    nullable
                    ariaLabel={meta.label}
                    onChange={(v) => setVal(p, v)}
                  />
                </FieldRow>
              );
            })}

            {(["Listed", "WealthStarted", "WealthFromCareer"] as const).map((field) => {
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
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
}
