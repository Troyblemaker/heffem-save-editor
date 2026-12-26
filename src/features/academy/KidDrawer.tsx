import { useState } from "react";
import { AlertTriangle, ArrowLeft, Check, UserCheck } from "lucide-react";
import { ACADEMY_ENUMS, getRoleLabel } from "@/data/enums";
import { ACADEMY_FIELD_META, humanizeKey } from "@/data/fieldMeta";
import {
  FieldRow,
  FmCommittedBadge,
  LedgerGrid,
  NumberInput,
  SectionBlock,
  SelectInput,
  SliderInput,
  TextInput,
  ToggleInput,
  type EditorMode,
} from "@/components/ui/FormControls";
import { buildMaxKidPatches } from "@/features/academy/AcademyPresets";
import type { DirtyStore } from "@/state/dirtyStore";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asBool, asNumber, asString } from "@/utils/safeJson";

const POSITION_OPTIONS = Object.entries(ACADEMY_ENUMS.positions.items).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

const ROLE_OPTIONS = Array.from({ length: 40 }, (_, i) => ({
  value: i,
  label: getRoleLabel(i),
}));

const FOOT_OPTIONS = Object.entries(ACADEMY_ENUMS.foot.items).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

const PERS_OPTIONS = Object.entries(ACADEMY_ENUMS.personality.items).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

const STATE_OPTIONS = Object.entries(ACADEMY_ENUMS.kid_state.items).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

const FAMILY_OPTIONS = Object.entries(ACADEMY_ENUMS.family_reading.items).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

const ETHNIC_OPTIONS = Object.entries(ACADEMY_ENUMS.ethnic_look_pool.items).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

const SOURCE_OPTIONS = Object.entries(ACADEMY_ENUMS.sources.items).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

const PROGRAM_OUTFIELD_OPTIONS = Object.entries(ACADEMY_ENUMS.program_outfield.items).map(
  ([k, v]) => ({ value: Number(k), label: v }),
);

const PROGRAM_GK_OPTIONS = Object.entries(ACADEMY_ENUMS.program_goalkeeper.items).map(
  ([k, v]) => ({ value: Number(k), label: v }),
);

const ATTR_ENTRIES = Object.entries(ACADEMY_ENUMS.attributes.items).map(([k, label]) => ({
  id: Number(k),
  label,
}));

function metaOf(field: string) {
  return (
    ACADEMY_FIELD_META[`Kids.${field}`] ?? {
      label: humanizeKey(field),
      group: "Kids",
      tooltip: "",
    }
  );
}

export function KidDrawer({
  baseDoc,
  clubUid,
  kidIndex,
  saveYear,
  mode,
  dirty,
  onClose,
}: {
  baseDoc: unknown;
  clubUid: string;
  kidIndex: number;
  saveYear: number;
  mode: EditorMode;
  dirty: DirtyStore;
  onClose: () => void;
}) {
  const [maxStagedCount, setMaxStagedCount] = useState<number | null>(null);

  const ptr = (...segs: (string | number)[]) =>
    buildPointer(["Clubs", clubUid, "Kids", kidIndex, ...segs]);
  const getVal = (p: string) => dirty.getEffective(baseDoc, p);
  const setVal = (p: string, v: unknown) => dirty.stageSet(p, getByPointer(baseDoc, p), v);

  const first = asString(getVal(ptr("First")), "");
  const last = asString(getVal(ptr("Last")), "");
  const kidId = asNumber(getVal(ptr("Id")), kidIndex);
  const born = asNumber(getVal(ptr("Born")), 0);
  const age = saveYear > 0 && born > 0 && saveYear >= born ? saveYear - born : null;
  const pos = asNumber(getVal(ptr("Pos")), 0);
  const state = asNumber(getVal(ptr("State")), 0);
  const playerId = asNumber(getVal(ptr("PlayerId")), 0);
  const src = asNumber(getVal(ptr("Src")), 0);
  const lifeIdRaw = getVal(ptr("LifeId"));
  const isFmCommitted = playerId > 0 || state === 3;
  const isFmLifeLinked = src === -3 || (typeof lifeIdRaw === "string" && lifeIdRaw.length > 0);

  const hidArr = asArray(getVal(ptr("Hid")));
  const hid0Arr = asArray(getVal(ptr("Hid0")));
  const specArr = asArray(getVal(ptr("Spec")));
  const workedArr = asArray(getVal(ptr("Worked")));
  const traitOffArr = asArray(getVal(ptr("TraitOff")));
  const weakPtr = ptr("Weak");
  const weakSet = new Set(asArray(getVal(weakPtr)).map((v) => asNumber(v, -1)));

  const toggleWeakAttr = (attrId: number) => {
    const next = new Set(weakSet);
    if (next.has(attrId)) {
      next.delete(attrId);
    } else {
      next.add(attrId);
    }
    const sorted = Array.from(next)
      .filter((n) => n >= 0)
      .sort((a, b) => a - b);
    setVal(weakPtr, sorted);
  };

  const handleMaxThisKid = () => {
    const patches = buildMaxKidPatches(baseDoc, dirty, clubUid, kidIndex);
    const count = dirty.stageBatch(patches);
    setMaxStagedCount(count);
  };

  const posMeta = metaOf("Pos");
  const roleMeta = metaOf("Role");
  const footMeta = metaOf("Foot");
  const heightMeta = metaOf("Height");
  const persMeta = metaOf("Pers");
  const stateMeta = metaOf("State");
  const programMeta = metaOf("Program");
  const talentMeta = metaOf("Talent");
  const knowMeta = metaOf("Know");
  const bloomMeta = metaOf("Bloom");
  const moraleMeta = metaOf("Morale");
  const detMeta = metaOf("Det");
  const leadMeta = metaOf("Lead");
  const interestMeta = metaOf("Interest");
  const strikesMeta = metaOf("Strikes");
  const hidMeta = metaOf("Hid");
  const controversyMeta = metaOf("Controversy");
  const makeMeta = metaOf("Make");
  const srcMeta = metaOf("Src");
  const familyMeta = metaOf("Family");
  const ethnicMeta = metaOf("Ethnic");
  const bornMeta = metaOf("Born");
  const birthDayMeta = metaOf("BirthDay");

  return (
    <div className="flex flex-col space-y-7">
      {/* Player Detail Header */}
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-[28px] shrink-0 items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--accent-ochre)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
            Back to Kids
          </button>
          <span className="h-6 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                {`${first} ${last}`.trim() || `Player #${kidIndex + 1}`}
              </h2>
              <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">#{kidId}</span>
              {isFmCommitted ? <FmCommittedBadge /> : null}
            </div>
            <p className="font-mono-tabular text-[11px] text-[var(--ink-secondary)]">
              Born {born || "—"}
              {age !== null ? ` (Age ${age})` : ""} ·{" "}
              {ACADEMY_ENUMS.positions.items[String(pos)] ?? `Pos ${pos}`} ·{" "}
              {getRoleLabel(asNumber(getVal(ptr("Role")), 0))}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleMaxThisKid}
          title="Raises Talent, Determination, Leadership, Morale, Knowledge, and positive hidden traits while keeping Controversy low (2.0)."
          className="inline-flex h-[28px] shrink-0 items-center gap-1.5 rounded-[2px] border border-[var(--accent-turf)]/55 bg-[var(--accent-turf)]/12 px-3 text-xs font-medium text-[var(--accent-turf)] transition-colors hover:bg-[var(--accent-turf)]/20"
        >
          {maxStagedCount !== null ? (
            <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
          ) : (
            <UserCheck className="h-3.5 w-3.5" strokeWidth={1.6} />
          )}
          Max This Kid
        </button>
      </div>

      {maxStagedCount !== null ? (
        <div className="flex items-center justify-between rounded-[2px] border border-[var(--accent-turf)]/40 border-l-2 border-l-[var(--accent-turf)] bg-[var(--accent-turf)]/10 px-3.5 py-2 text-xs text-[var(--accent-turf)]">
          <span className="font-mono-tabular">
            {maxStagedCount > 0
              ? `Staged ${maxStagedCount} change(s) from Max This Kid (Controversy kept at 2.0).`
              : "Player is already at Max This Kid values."}
          </span>
          <button
            type="button"
            onClick={() => setMaxStagedCount(null)}
            className="text-[11px] text-[var(--ink-primary)] hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {isFmCommitted ? (
        <div className="flex items-start gap-2 rounded-[2px] border border-[var(--accent-danger)]/40 border-l-2 border-l-[var(--accent-danger)] bg-[var(--accent-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--accent-danger)]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
          <span>
            This player is already committed in FM27&apos;s database
            {playerId > 0 ? ` (FM27 Player ID #${playerId})` : ""}. Offline edits only update
            Heffem Academy&apos;s mod record and will not rewrite the live FM27 player.
          </span>
        </div>
      ) : null}

      {isFmLifeLinked ? (
        <div className="flex items-start gap-2 rounded-[2px] border border-[var(--accent-ochre)]/40 border-l-2 border-l-[var(--accent-ochre)] bg-[var(--accent-ochre-dim)] px-3.5 py-2.5 text-xs text-[var(--accent-ochre)]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
          <span>
            Linked to FM27PersonalLife (manager&apos;s child). Avoid changing the FMLife Person ID
            unless you also update the matching record in Families &amp; FMLife.
          </span>
        </div>
      ) : null}

      {/* Identity & Nationality */}
      <SectionBlock title="Identity & Nationality">
        <LedgerGrid columns={2}>
          {(["First", "Last"] as const).map((field) => {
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
                <TextInput
                  value={typeof getVal(p) === "string" ? (getVal(p) as string) : null}
                  ariaLabel={meta.label}
                  onChange={(v) => setVal(p, v ?? "")}
                />
              </FieldRow>
            );
          })}

          <FieldRow
            label={bornMeta.label}
            tooltip={bornMeta.tooltip}
            dirty={dirty.isDirty(ptr("Born"))}
            onRevert={() => dirty.revertPointer(ptr("Born"))}
          >
            <NumberInput
              value={born || 2012}
              min={1990}
              max={2100}
              ariaLabel={bornMeta.label}
              onChange={(v) => setVal(ptr("Born"), v)}
            />
          </FieldRow>

          <FieldRow
            label={birthDayMeta.label}
            tooltip={birthDayMeta.tooltip}
            dirty={dirty.isDirty(ptr("BirthDay"))}
            onRevert={() => dirty.revertPointer(ptr("BirthDay"))}
          >
            <NumberInput
              value={asNumber(getVal(ptr("BirthDay")), 1)}
              min={1}
              max={366}
              ariaLabel={birthDayMeta.label}
              onChange={(v) => setVal(ptr("BirthDay"), v)}
            />
          </FieldRow>

          {(
            [
              ["Nat", false],
              ["Code", false],
              ["Nat2", true],
              ["Code2", true],
            ] as const
          ).map(([field, nullable]) => {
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
                <TextInput
                  value={typeof getVal(p) === "string" ? (getVal(p) as string) : null}
                  nullable={nullable}
                  ariaLabel={meta.label}
                  onChange={(v) => setVal(p, nullable ? v : (v ?? ""))}
                />
              </FieldRow>
            );
          })}

          {mode === "advanced"
            ? (["NationUid", "NationUid2"] as const).map((field) => {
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
              })
            : null}
        </LedgerGrid>
      </SectionBlock>

      {/* Football Profile & Ratings */}
      <SectionBlock title="Football Profile & Ratings">
        <LedgerGrid columns={2}>
          <FieldRow
            label={posMeta.label}
            tooltip={posMeta.tooltip}
            dirty={dirty.isDirty(ptr("Pos"))}
            onRevert={() => dirty.revertPointer(ptr("Pos"))}
          >
            <SelectInput
              value={pos}
              numeric
              options={POSITION_OPTIONS}
              ariaLabel={posMeta.label}
              onChange={(v) => setVal(ptr("Pos"), v)}
            />
          </FieldRow>

          <FieldRow
            label={roleMeta.label}
            tooltip={roleMeta.tooltip}
            dirty={dirty.isDirty(ptr("Role"))}
            onRevert={() => dirty.revertPointer(ptr("Role"))}
          >
            <SelectInput
              value={asNumber(getVal(ptr("Role")), 0)}
              numeric
              options={ROLE_OPTIONS}
              ariaLabel={roleMeta.label}
              onChange={(v) => setVal(ptr("Role"), v)}
            />
          </FieldRow>

          <FieldRow
            label={footMeta.label}
            tooltip={footMeta.tooltip}
            dirty={dirty.isDirty(ptr("Foot"))}
            onRevert={() => dirty.revertPointer(ptr("Foot"))}
          >
            <SelectInput
              value={asNumber(getVal(ptr("Foot")), 0)}
              numeric
              options={FOOT_OPTIONS}
              ariaLabel={footMeta.label}
              onChange={(v) => setVal(ptr("Foot"), v)}
            />
          </FieldRow>

          <FieldRow
            label={heightMeta.label}
            tooltip={heightMeta.tooltip}
            dirty={dirty.isDirty(ptr("Height"))}
            onRevert={() => dirty.revertPointer(ptr("Height"))}
          >
            <NumberInput
              value={asNumber(getVal(ptr("Height")), 175)}
              min={120}
              max={225}
              ariaLabel={heightMeta.label}
              onChange={(v) => setVal(ptr("Height"), v)}
            />
          </FieldRow>

          <FieldRow
            label={persMeta.label}
            tooltip={persMeta.tooltip}
            dirty={dirty.isDirty(ptr("Pers"))}
            onRevert={() => dirty.revertPointer(ptr("Pers"))}
          >
            <SelectInput
              value={asNumber(getVal(ptr("Pers")), 4)}
              numeric
              options={PERS_OPTIONS}
              ariaLabel={persMeta.label}
              onChange={(v) => setVal(ptr("Pers"), v)}
            />
          </FieldRow>

          <FieldRow
            label={stateMeta.label}
            tooltip={stateMeta.tooltip}
            dirty={dirty.isDirty(ptr("State"))}
            onRevert={() => dirty.revertPointer(ptr("State"))}
          >
            <SelectInput
              value={state}
              numeric
              options={STATE_OPTIONS}
              ariaLabel={stateMeta.label}
              onChange={(v) => setVal(ptr("State"), v)}
            />
          </FieldRow>

          <FieldRow
            label={programMeta.label}
            tooltip={programMeta.tooltip}
            dirty={dirty.isDirty(ptr("Program"))}
            onRevert={() => dirty.revertPointer(ptr("Program"))}
          >
            <SelectInput
              value={asNumber(getVal(ptr("Program")), 0)}
              numeric
              options={pos === 0 ? PROGRAM_GK_OPTIONS : PROGRAM_OUTFIELD_OPTIONS}
              ariaLabel={programMeta.label}
              onChange={(v) => setVal(ptr("Program"), v)}
            />
          </FieldRow>

          <FieldRow
            label={talentMeta.label}
            tooltip={talentMeta.tooltip}
            dirty={dirty.isDirty(ptr("Talent"))}
            onRevert={() => dirty.revertPointer(ptr("Talent"))}
          >
            <SliderInput
              value={asNumber(getVal(ptr("Talent")), 0)}
              min={0}
              max={1}
              step={0.001}
              formatValue={(v) => v.toFixed(3)}
              ariaLabel={talentMeta.label}
              onChange={(v) => setVal(ptr("Talent"), Number(v.toFixed(3)))}
            />
          </FieldRow>

          <FieldRow
            label={knowMeta.label}
            tooltip={knowMeta.tooltip}
            dirty={dirty.isDirty(ptr("Know"))}
            onRevert={() => dirty.revertPointer(ptr("Know"))}
          >
            <SliderInput
              value={asNumber(getVal(ptr("Know")), 0)}
              min={0}
              max={1}
              step={0.05}
              formatValue={(v) => `${Math.round(v * 100)}%`}
              ariaLabel={knowMeta.label}
              onChange={(v) => setVal(ptr("Know"), Number(v.toFixed(2)))}
            />
          </FieldRow>

          <FieldRow
            label={bloomMeta.label}
            tooltip={bloomMeta.tooltip}
            dirty={dirty.isDirty(ptr("Bloom"))}
            onRevert={() => dirty.revertPointer(ptr("Bloom"))}
          >
            <NumberInput
              value={asNumber(getVal(ptr("Bloom")), 0)}
              integer={false}
              step={0.01}
              ariaLabel={bloomMeta.label}
              onChange={(v) => setVal(ptr("Bloom"), v)}
            />
          </FieldRow>

          <FieldRow
            label={moraleMeta.label}
            tooltip={moraleMeta.tooltip}
            dirty={dirty.isDirty(ptr("Morale"))}
            onRevert={() => dirty.revertPointer(ptr("Morale"))}
          >
            <SliderInput
              value={asNumber(getVal(ptr("Morale")), 50)}
              min={0}
              max={100}
              step={1}
              ariaLabel={moraleMeta.label}
              onChange={(v) => setVal(ptr("Morale"), Math.round(v))}
            />
          </FieldRow>

          <FieldRow
            label={detMeta.label}
            tooltip={detMeta.tooltip}
            dirty={dirty.isDirty(ptr("Det"))}
            onRevert={() => dirty.revertPointer(ptr("Det"))}
          >
            <NumberInput
              value={asNumber(getVal(ptr("Det")), 10)}
              min={1}
              max={20}
              ariaLabel={detMeta.label}
              onChange={(v) => setVal(ptr("Det"), v)}
            />
          </FieldRow>

          <FieldRow
            label={leadMeta.label}
            tooltip={leadMeta.tooltip}
            dirty={dirty.isDirty(ptr("Lead"))}
            onRevert={() => dirty.revertPointer(ptr("Lead"))}
          >
            <NumberInput
              value={asNumber(getVal(ptr("Lead")), 10)}
              min={1}
              max={20}
              ariaLabel={leadMeta.label}
              onChange={(v) => setVal(ptr("Lead"), v)}
            />
          </FieldRow>

          <FieldRow
            label={interestMeta.label}
            tooltip={interestMeta.tooltip}
            dirty={dirty.isDirty(ptr("Interest"))}
            onRevert={() => dirty.revertPointer(ptr("Interest"))}
          >
            <NumberInput
              value={asNumber(getVal(ptr("Interest")), 0)}
              min={0}
              ariaLabel={interestMeta.label}
              onChange={(v) => setVal(ptr("Interest"), v)}
            />
          </FieldRow>

          <FieldRow
            label={strikesMeta.label}
            tooltip={strikesMeta.tooltip}
            dirty={dirty.isDirty(ptr("Strikes"))}
            onRevert={() => dirty.revertPointer(ptr("Strikes"))}
          >
            <NumberInput
              value={asNumber(getVal(ptr("Strikes")), 0)}
              min={0}
              ariaLabel={strikesMeta.label}
              onChange={(v) => setVal(ptr("Strikes"), v)}
            />
          </FieldRow>
        </LedgerGrid>
      </SectionBlock>

      {/* Special Traits */}
      <SectionBlock title="Special Traits">
        <LedgerGrid columns={2}>
          {(["Rare", "Captain", "Mentor"] as const).map((flag) => {
            const p = ptr(flag);
            const meta = metaOf(flag);
            return (
              <FieldRow
                key={flag}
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

      {/* Hidden Character */}
      <SectionBlock
        title="Hidden Character"
        description="Controversy is an inverse trait — keep low (1–4)."
      >
        <div className="grid grid-cols-2 gap-x-6 sm:grid-cols-4">
          {ACADEMY_ENUMS.hidden_character.items.map((item) => {
            const p = ptr("Hid", item.id);
            const isControversy = item.id === 7;
            return (
              <FieldRow
                key={item.id}
                layout="stacked"
                label={item.label}
                tooltip={isControversy ? controversyMeta.tooltip : hidMeta.tooltip}
                caution={isControversy}
                badge={
                  isControversy ? (
                    <span className="shrink-0 rounded-[2px] border border-[var(--accent-danger)]/50 bg-[var(--accent-danger)]/12 px-1 py-0.5 text-[9px] font-medium uppercase tracking-[0.04em] text-[var(--accent-danger)]">
                      Inverse
                    </span>
                  ) : undefined
                }
                hint={isControversy ? "Lower is better (1–4)" : undefined}
                dirty={dirty.isDirty(p)}
                onRevert={() => dirty.revertPointer(p)}
              >
                <NumberInput
                  value={asNumber(hidArr[item.id], 10)}
                  min={1}
                  max={20}
                  step={0.5}
                  integer={false}
                  ariaLabel={item.label}
                  onChange={(v) => setVal(p, v)}
                />
              </FieldRow>
            );
          })}
        </div>
      </SectionBlock>

      {/* Advanced Player Fields */}
      {mode === "advanced" ? (
        <>
          <SectionBlock title="Advanced Player Fields">
            <LedgerGrid columns={2}>
              <FieldRow
                label={makeMeta.label}
                tooltip={makeMeta.tooltip}
                dirty={dirty.isDirty(ptr("Make"))}
                onRevert={() => dirty.revertPointer(ptr("Make"))}
              >
                <SelectInput
                  value={asNumber(getVal(ptr("Make")), 0)}
                  numeric
                  options={ROLE_OPTIONS}
                  ariaLabel={makeMeta.label}
                  onChange={(v) => setVal(ptr("Make"), v)}
                />
              </FieldRow>

              <FieldRow
                label={srcMeta.label}
                tooltip={srcMeta.tooltip}
                dirty={dirty.isDirty(ptr("Src"))}
                onRevert={() => dirty.revertPointer(ptr("Src"))}
              >
                <SelectInput
                  value={src}
                  numeric
                  options={SOURCE_OPTIONS}
                  ariaLabel={srcMeta.label}
                  onChange={(v) => setVal(ptr("Src"), v)}
                />
              </FieldRow>

              <FieldRow
                label={familyMeta.label}
                tooltip={familyMeta.tooltip}
                dirty={dirty.isDirty(ptr("Family"))}
                onRevert={() => dirty.revertPointer(ptr("Family"))}
              >
                <SelectInput
                  value={asNumber(getVal(ptr("Family")), 0)}
                  numeric
                  options={FAMILY_OPTIONS}
                  ariaLabel={familyMeta.label}
                  onChange={(v) => setVal(ptr("Family"), v)}
                />
              </FieldRow>

              <FieldRow
                label={ethnicMeta.label}
                tooltip={ethnicMeta.tooltip}
                dirty={dirty.isDirty(ptr("Ethnic"))}
                onRevert={() => dirty.revertPointer(ptr("Ethnic"))}
              >
                <SelectInput
                  value={asNumber(getVal(ptr("Ethnic")), -1)}
                  numeric
                  options={ETHNIC_OPTIONS}
                  ariaLabel={ethnicMeta.label}
                  onChange={(v) => setVal(ptr("Ethnic"), v)}
                />
              </FieldRow>

              {(
                [
                  "Lift",
                  "Pull",
                  "Agent",
                  "SkinTone",
                  "Out",
                  "TrialPos",
                  "CoachId",
                  "PlayerId",
                ] as const
              ).map((field) => {
                const p = ptr(field);
                const meta = metaOf(field);
                return (
                  <FieldRow
                    key={field}
                    label={meta.label}
                    tooltip={meta.tooltip}
                    badge={field === "PlayerId" && playerId > 0 ? <FmCommittedBadge /> : undefined}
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

              {(["Abroad", "Resident"] as const).map((field) => {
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

              {(["LifeId", "Relation", "Sibling", "Legacy", "Kin", "Memo"] as const).map(
                (field) => {
                  const p = ptr(field);
                  const meta = metaOf(field);
                  const raw = getVal(p);
                  return (
                    <FieldRow
                      key={field}
                      label={meta.label}
                      tooltip={meta.tooltip}
                      caution={field === "LifeId" && isFmLifeLinked}
                      dirty={dirty.isDirty(p)}
                      onRevert={() => dirty.revertPointer(p)}
                    >
                      <TextInput
                        value={typeof raw === "string" ? raw : null}
                        nullable
                        placeholder="None"
                        ariaLabel={meta.label}
                        onChange={(v) => setVal(p, v)}
                      />
                    </FieldRow>
                  );
                },
              )}
            </LedgerGrid>
          </SectionBlock>

          {hid0Arr.length > 0 ? (
            <SectionBlock title="Initial Hidden Character">
              <div className="grid grid-cols-2 gap-x-6 sm:grid-cols-4">
                {ACADEMY_ENUMS.hidden_character.items.map((item) => {
                  const p = ptr("Hid0", item.id);
                  const isControversy = item.id === 7;
                  return (
                    <FieldRow
                      key={item.id}
                      layout="stacked"
                      label={item.label}
                      tooltip={isControversy ? controversyMeta.tooltip : hidMeta.tooltip}
                      caution={isControversy}
                      dirty={dirty.isDirty(p)}
                      onRevert={() => dirty.revertPointer(p)}
                    >
                      <NumberInput
                        value={asNumber(hid0Arr[item.id], 10)}
                        min={1}
                        max={20}
                        integer={false}
                        ariaLabel={`Initial ${item.label}`}
                        onChange={(v) => setVal(p, v)}
                      />
                    </FieldRow>
                  );
                })}
              </div>
            </SectionBlock>
          ) : null}

          {(
            [
              ["Spec", "Specialties", specArr],
              ["Worked", "Completed Programs", workedArr],
              ["TraitOff", "Disabled Traits", traitOffArr],
            ] as const
          ).map(([arrName, heading, arrVal]) =>
            arrVal.length > 0 ? (
              <SectionBlock key={arrName} title={heading}>
                <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-4 lg:grid-cols-8">
                  {arrVal.map((v, i) => {
                    const p = ptr(arrName, i);
                    return (
                      <FieldRow
                        key={i}
                        layout="stacked"
                        label={`Slot ${i + 1}`}
                        dirty={dirty.isDirty(p)}
                        onRevert={() => dirty.revertPointer(p)}
                      >
                        <NumberInput
                          value={asNumber(v, 0)}
                          ariaLabel={`${heading} Slot ${i + 1}`}
                          onChange={(nv) => setVal(p, nv)}
                        />
                      </FieldRow>
                    );
                  })}
                </div>
              </SectionBlock>
            ) : null,
          )}

          <SectionBlock
            title={`Attribute Weaknesses (${weakSet.size} selected)`}
            actions={
              weakSet.size > 0 ? (
                <button
                  type="button"
                  onClick={() => setVal(weakPtr, [])}
                  className="text-xs text-[var(--ink-secondary)] transition-colors hover:text-[var(--accent-ochre)]"
                >
                  Clear all
                </button>
              ) : undefined
            }
          >
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
              {ATTR_ENTRIES.map((attr) => {
                const checked = weakSet.has(attr.id);
                return (
                  <label
                    key={attr.id}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-[2px] border px-2 py-1.5 text-[11px] transition-colors ${
                      checked
                        ? "border-[var(--accent-danger)]/55 bg-[var(--accent-danger)]/12 text-[var(--accent-danger)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleWeakAttr(attr.id)}
                      className="h-3.5 w-3.5 shrink-0 accent-[#D4624B]"
                    />
                    <span className="truncate">{attr.label}</span>
                  </label>
                );
              })}
            </div>
          </SectionBlock>
        </>
      ) : null}
    </div>
  );
}
