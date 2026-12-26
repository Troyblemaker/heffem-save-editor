import { useState } from "react";
import { DIRECTION_ENUMS } from "@/data/enums";
import { DIRECTION_FIELD_META, humanizeKey } from "@/data/fieldMeta";
import {
  FieldRow,
  LedgerGrid,
  NumberInput,
  SectionBlock,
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
    <div className="space-y-7">
      <SectionBlock
        title="Manager Personal Wealth"
        description="Personal wealth balance and salary savings rate tracked across your managerial career."
        actions={
          coachIds.length > 1 ? (
            <select
              aria-label="Select Manager Profile"
              value={activeCoachId}
              onChange={(e) => setSelectedCoachId(e.target.value)}
              className="font-mono-tabular h-[26px] rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-ochre)] focus:outline-none"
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
          <LedgerGrid columns={2}>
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
          </LedgerGrid>
        ) : (
          <p className="py-2 text-xs text-[var(--ink-muted)]">
            No manager wealth profile found in this save.
          </p>
        )}
      </SectionBlock>

      <SectionBlock
        title="Club Ownership & Job Security"
        description={`Shareholding milestones: Board Seat (${limits.seat_pct}%), Minority (${limits.minority_pct}%), Blocking (${limits.block_pct}%), Majority & Unsackable (${limits.majority_pct}%).`}
      >
        <div
          className={`mb-3 border-b border-l-2 border-b-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs ${
            shares >= limits.majority_pct || president
              ? "border-l-[var(--accent-turf)]"
              : "border-l-[var(--accent-ochre)]"
          }`}
        >
          <span className="text-[var(--ink-secondary)]">Current Stake Tier: </span>
          <span
            className={`font-mono-tabular font-medium ${
              shares >= limits.majority_pct || president
                ? "text-[var(--accent-turf)]"
                : "text-[var(--accent-ochre)]"
            }`}
          >
            {shares}% — {shareTier}
            {president ? " · President" : ""}
          </span>
        </div>

        <LedgerGrid columns={2}>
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
        </LedgerGrid>
      </SectionBlock>

      {mode === "advanced" ? (
        <SectionBlock
          title="Advanced Ownership & Protection Details"
          description="Legacy club wealth balance, sacking protection guards, and share history."
        >
          <LedgerGrid columns={2}>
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
          </LedgerGrid>
        </SectionBlock>
      ) : null}
    </div>
  );
}
