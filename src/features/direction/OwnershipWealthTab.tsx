import { useState } from "react";
import { DIRECTION_ENUMS } from "@/data/enums";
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
      ? `Majority (>= ${limits.majority_pct}% — triggers managerUnsackable)`
      : shares >= limits.block_pct
        ? `Blocking minority (>= ${limits.block_pct}%)`
        : shares >= limits.minority_pct
          ? `Minority stake (>= ${limits.minority_pct}%)`
          : shares >= limits.seat_pct
            ? `Board seat (>= ${limits.seat_pct}%)`
            : `Below board seat (< ${limits.seat_pct}%)`;

  return (
    <div className="space-y-4">
      <SectionCard
        title="Primary Manager Wealth (Coaches.<id>.*)"
        description="Active manager personal wealth stored at top-level Coaches.<id>.Wealth (separate from legacy Clubs.<id>.CoachWealth)."
        actions={
          coachIds.length > 1 ? (
            <select
              aria-label="Select Coach ID"
              value={activeCoachId}
              onChange={(e) => setSelectedCoachId(e.target.value)}
              className="font-mono-tabular rounded border border-[#262C38] bg-[#0F1115] px-2 py-1 text-xs text-[#E5E7EB]"
            >
              {coachIds.map((id) => (
                <option key={id} value={id}>
                  Coach {id}
                </option>
              ))}
            </select>
          ) : null
        }
      >
        {activeCoachId ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FieldRow
              label={`Coaches.${activeCoachId}.Wealth`}
              hint="Primary active personal wealth balance"
              dirty={dirty.isDirty(coachPtr("Wealth"))}
              onRevert={() => dirty.revertPointer(coachPtr("Wealth"))}
            >
              <NumberInput
                value={asNumber(getVal(coachPtr("Wealth")), 0)}
                min={0}
                ariaLabel="Coach Wealth"
                onChange={(v) => setVal(coachPtr("Wealth"), v)}
              />
            </FieldRow>

            <FieldRow
              label={`Coaches.${activeCoachId}.Rate`}
              hint="Savings/accumulation rate (%)"
              dirty={dirty.isDirty(coachPtr("Rate"))}
              onRevert={() => dirty.revertPointer(coachPtr("Rate"))}
            >
              <NumberInput
                value={asNumber(getVal(coachPtr("Rate")), 100)}
                min={0}
                max={200}
                ariaLabel="Coach Rate"
                onChange={(v) => setVal(coachPtr("Rate"), v)}
              />
            </FieldRow>
          </div>
        ) : (
          <p className="text-xs text-[#9CA3AF]">No top-level Coaches object found.</p>
        )}
      </SectionCard>

      <SectionCard
        title="Club Ownership, Shares & Job Security"
        description={`Thresholds: Seat ${limits.seat_pct}%, Minority ${limits.minority_pct}%, Block ${limits.block_pct}%, Majority ${limits.majority_pct}%.`}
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
            label="Shares (%)"
            dirty={dirty.isDirty(ptr("Shares"))}
            onRevert={() => dirty.revertPointer(ptr("Shares"))}
          >
            <NumberInput
              value={shares}
              min={0}
              max={100}
              ariaLabel="Shares"
              onChange={(v) => setVal(ptr("Shares"), v)}
            />
          </FieldRow>

          {(["Members", "StockShares"] as const).map((field) => {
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
                  min={0}
                  ariaLabel={field}
                  onChange={(v) => setVal(p, v)}
                />
              </FieldRow>
            );
          })}

          {(["KeepShares", "MadeUnsackable", "President", "SociosDeclared"] as const).map(
            (field) => {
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
            },
          )}
        </div>
      </SectionCard>

      {mode === "advanced" ? (
        <SectionCard
          title="Advanced Ownership, Guards & Legacy Wealth"
          description="Includes legacy Clubs.<id>.CoachWealth and share/IPO tracking."
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <FieldRow
              label={`Clubs.${clubUid}.CoachWealth`}
              hint="Secondary club-level wealth field (often 0)"
              dirty={dirty.isDirty(ptr("CoachWealth"))}
              onRevert={() => dirty.revertPointer(ptr("CoachWealth"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("CoachWealth")), 0)}
                min={0}
                ariaLabel="Club CoachWealth"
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

            {(["UnsackableBy", "GuardBy"] as const).map((field) => {
              const p = ptr(field);
              const raw = getVal(p);
              return (
                <FieldRow
                  key={field}
                  label={field}
                  dirty={dirty.isDirty(p)}
                  onRevert={() => dirty.revertPointer(p)}
                >
                  <TextInput
                    value={typeof raw === "string" ? raw : raw === null || raw === undefined ? null : String(raw)}
                    nullable
                    ariaLabel={field}
                    onChange={(v) => setVal(p, v)}
                  />
                </FieldRow>
              );
            })}

            {(["Listed", "WealthStarted", "WealthFromCareer"] as const).map((field) => {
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
        </SectionCard>
      ) : null}
    </div>
  );
}
