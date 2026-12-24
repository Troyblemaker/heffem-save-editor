import { AlertTriangle, UserCheck, X } from "lucide-react";
import { ACADEMY_ENUMS, getRoleLabel } from "@/data/enums";
import {
  FieldRow,
  FmCommittedBadge,
  ModeToggle,
  NumberInput,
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
  label: `${k}: ${v}`,
}));

const ROLE_OPTIONS = Array.from({ length: 40 }, (_, i) => ({
  value: i,
  label: `${i}: ${getRoleLabel(i)}`,
}));

const FOOT_OPTIONS = Object.entries(ACADEMY_ENUMS.foot.items).map(([k, v]) => ({
  value: Number(k),
  label: v,
}));

const PERS_OPTIONS = Object.entries(ACADEMY_ENUMS.personality.items).map(([k, v]) => ({
  value: Number(k),
  label: `${k}: ${v}`,
}));

const STATE_OPTIONS = Object.entries(ACADEMY_ENUMS.kid_state.items).map(([k, v]) => ({
  value: Number(k),
  label: `${k}: ${v}`,
}));

const FAMILY_OPTIONS = Object.entries(ACADEMY_ENUMS.family_reading.items).map(([k, v]) => ({
  value: Number(k),
  label: `${k}: ${v}`,
}));

const ETHNIC_OPTIONS = Object.entries(ACADEMY_ENUMS.ethnic_look_pool.items).map(([k, v]) => ({
  value: Number(k),
  label: `${k}: ${v}`,
}));

const SOURCE_OPTIONS = Object.entries(ACADEMY_ENUMS.sources.items).map(([k, v]) => ({
  value: Number(k),
  label: `${k}: ${v}`,
}));

const PROGRAM_OUTFIELD_OPTIONS = Object.entries(ACADEMY_ENUMS.program_outfield.items).map(
  ([k, v]) => ({ value: Number(k), label: `${k}: ${v}` }),
);

const PROGRAM_GK_OPTIONS = Object.entries(ACADEMY_ENUMS.program_goalkeeper.items).map(
  ([k, v]) => ({ value: Number(k), label: `${k}: ${v}` }),
);

const ATTR_ENTRIES = Object.entries(ACADEMY_ENUMS.attributes.items).map(([k, label]) => ({
  id: Number(k),
  label,
}));

export function KidDrawer({
  baseDoc,
  clubUid,
  kidIndex,
  mode,
  onModeChange,
  dirty,
  onClose,
}: {
  baseDoc: unknown;
  clubUid: string;
  kidIndex: number;
  mode: EditorMode;
  onModeChange: (next: EditorMode) => void;
  dirty: DirtyStore;
  onClose: () => void;
}) {
  const ptr = (...segs: (string | number)[]) =>
    buildPointer(["Clubs", clubUid, "Kids", kidIndex, ...segs]);
  const getVal = (p: string) => dirty.getEffective(baseDoc, p);
  const setVal = (p: string, v: unknown) => dirty.stageSet(p, getByPointer(baseDoc, p), v);

  const first = asString(getVal(ptr("First")), "");
  const last = asString(getVal(ptr("Last")), "");
  const kidId = asNumber(getVal(ptr("Id")), kidIndex);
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
    dirty.stageBatch(patches);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit kid ${first} ${last}`}
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#262C38] bg-[#161920] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C38] px-4 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-sm font-semibold text-[#E5E7EB]">
                {first} {last}
              </h2>
              <span className="font-mono-tabular text-xs text-[#9CA3AF]">
                ID #{kidId}
              </span>
              {isFmCommitted ? <FmCommittedBadge /> : null}
            </div>
            <p className="font-mono-tabular text-[11px] text-[#9CA3AF]">
              Born {asNumber(getVal(ptr("Born")), 0)} ·{" "}
              {ACADEMY_ENUMS.positions.items[String(pos)] ?? `Pos ${pos}`} ·{" "}
              {getRoleLabel(asNumber(getVal(ptr("Role")), 0))}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleMaxThisKid}
              title="Maxes Talent/Det/Lead/Morale/Know/Hid[0..6] and sets Hid[7] Controversy to 2.0"
              className="inline-flex items-center gap-1 rounded border border-[#2F855A]/60 bg-[#2F855A]/15 px-2.5 py-1 text-xs font-medium text-[#7AC79E] hover:bg-[#2F855A]/25"
            >
              <UserCheck className="h-3.5 w-3.5" />
              Max Kid
            </button>
            <ModeToggle mode={mode} onChange={onModeChange} />
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-[#9CA3AF] hover:bg-[#1D222C] hover:text-[#E5E7EB]"
              aria-label="Close kid drawer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {isFmCommitted ? (
            <div className="flex items-start gap-2 rounded border border-[#B7791F]/50 bg-[#B7791F]/15 px-3 py-2 text-xs text-[#E3B261]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                PlayerId is {playerId} (State: {ACADEMY_ENUMS.kid_state.items[String(state)] ?? state}).
                This player has already graduated into FM27&apos;s database; offline edits only update Heffem&apos;s mod record.
              </span>
            </div>
          ) : null}

          {isFmLifeLinked ? (
            <div className="flex items-start gap-2 rounded border border-[#3B6EA5]/60 bg-[#3B6EA5]/15 px-3 py-2 text-xs text-[#E5E7EB]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E3B261]" />
              <span>
                Coach&apos;s child / FMLife-linked kid (Src: {src}, LifeId:{" "}
                <span className="font-mono-tabular">{String(lifeIdRaw ?? "null")}</span>). Avoid
                altering LifeId or Id unless you also update top-level LifeRequests[].
              </span>
            </div>
          ) : null}

          {/* Identity & Nationality */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                ["First", false],
                ["Last", false],
              ] as const
            ).map(([field, nullable]) => {
              const p = ptr(field);
              return (
                <FieldRow
                  key={field}
                  label={field}
                  dirty={dirty.isDirty(p)}
                  onRevert={() => dirty.revertPointer(p)}
                >
                  <TextInput
                    value={typeof getVal(p) === "string" ? (getVal(p) as string) : null}
                    nullable={nullable}
                    ariaLabel={field}
                    onChange={(v) => setVal(p, v ?? "")}
                  />
                </FieldRow>
              );
            })}

            <FieldRow
              label="Born (Year)"
              dirty={dirty.isDirty(ptr("Born"))}
              onRevert={() => dirty.revertPointer(ptr("Born"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("Born")), 2012)}
                min={1990}
                max={2100}
                ariaLabel="Born"
                onChange={(v) => setVal(ptr("Born"), v)}
              />
            </FieldRow>

            <FieldRow
              label="BirthDay (1–366)"
              dirty={dirty.isDirty(ptr("BirthDay"))}
              onRevert={() => dirty.revertPointer(ptr("BirthDay"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("BirthDay")), 1)}
                min={1}
                max={366}
                ariaLabel="BirthDay"
                onChange={(v) => setVal(ptr("BirthDay"), v)}
              />
            </FieldRow>

            {(
              [
                ["Nat", "Primary Nation", false],
                ["Code", "Nation Code", false],
                ["Nat2", "Second Nation", true],
                ["Code2", "Second Code", true],
              ] as const
            ).map(([field, label, nullable]) => {
              const p = ptr(field);
              return (
                <FieldRow
                  key={field}
                  label={label}
                  dirty={dirty.isDirty(p)}
                  onRevert={() => dirty.revertPointer(p)}
                >
                  <TextInput
                    value={typeof getVal(p) === "string" ? (getVal(p) as string) : null}
                    nullable={nullable}
                    ariaLabel={label}
                    onChange={(v) => setVal(p, nullable ? v : (v ?? ""))}
                  />
                </FieldRow>
              );
            })}

            {(["NationUid", "NationUid2"] as const).map((field) => {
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
          </div>

          {/* Football Profile */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <FieldRow
              label="Position (Pos)"
              dirty={dirty.isDirty(ptr("Pos"))}
              onRevert={() => dirty.revertPointer(ptr("Pos"))}
            >
              <SelectInput
                value={pos}
                numeric
                options={POSITION_OPTIONS}
                ariaLabel="Position"
                onChange={(v) => setVal(ptr("Pos"), v)}
              />
            </FieldRow>

            <FieldRow
              label="Role"
              dirty={dirty.isDirty(ptr("Role"))}
              onRevert={() => dirty.revertPointer(ptr("Role"))}
            >
              <SelectInput
                value={asNumber(getVal(ptr("Role")), 0)}
                numeric
                options={ROLE_OPTIONS}
                ariaLabel="Role"
                onChange={(v) => setVal(ptr("Role"), v)}
              />
            </FieldRow>

            <FieldRow
              label="Foot"
              dirty={dirty.isDirty(ptr("Foot"))}
              onRevert={() => dirty.revertPointer(ptr("Foot"))}
            >
              <SelectInput
                value={asNumber(getVal(ptr("Foot")), 0)}
                numeric
                options={FOOT_OPTIONS}
                ariaLabel="Foot"
                onChange={(v) => setVal(ptr("Foot"), v)}
              />
            </FieldRow>

            <FieldRow
              label="Height (cm)"
              dirty={dirty.isDirty(ptr("Height"))}
              onRevert={() => dirty.revertPointer(ptr("Height"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("Height")), 175)}
                min={120}
                max={225}
                ariaLabel="Height"
                onChange={(v) => setVal(ptr("Height"), v)}
              />
            </FieldRow>

            <FieldRow
              label="Personality (Pers)"
              dirty={dirty.isDirty(ptr("Pers"))}
              onRevert={() => dirty.revertPointer(ptr("Pers"))}
            >
              <SelectInput
                value={asNumber(getVal(ptr("Pers")), 4)}
                numeric
                options={PERS_OPTIONS}
                ariaLabel="Personality"
                onChange={(v) => setVal(ptr("Pers"), v)}
              />
            </FieldRow>

            <FieldRow
              label="State"
              dirty={dirty.isDirty(ptr("State"))}
              onRevert={() => dirty.revertPointer(ptr("State"))}
            >
              <SelectInput
                value={state}
                numeric
                options={STATE_OPTIONS}
                ariaLabel="State"
                onChange={(v) => setVal(ptr("State"), v)}
              />
            </FieldRow>

            <FieldRow
              label="Development Program"
              dirty={dirty.isDirty(ptr("Program"))}
              onRevert={() => dirty.revertPointer(ptr("Program"))}
            >
              <SelectInput
                value={asNumber(getVal(ptr("Program")), 0)}
                numeric
                options={pos === 0 ? PROGRAM_GK_OPTIONS : PROGRAM_OUTFIELD_OPTIONS}
                ariaLabel="Program"
                onChange={(v) => setVal(ptr("Program"), v)}
              />
            </FieldRow>

            <FieldRow
              label="Talent (0.000–1.000)"
              dirty={dirty.isDirty(ptr("Talent"))}
              onRevert={() => dirty.revertPointer(ptr("Talent"))}
            >
              <SliderInput
                value={asNumber(getVal(ptr("Talent")), 0)}
                min={0}
                max={1}
                step={0.001}
                formatValue={(v) => v.toFixed(3)}
                ariaLabel="Talent"
                onChange={(v) => setVal(ptr("Talent"), Number(v.toFixed(3)))}
              />
            </FieldRow>

            <FieldRow
              label="Know (0.00–1.00)"
              dirty={dirty.isDirty(ptr("Know"))}
              onRevert={() => dirty.revertPointer(ptr("Know"))}
            >
              <SliderInput
                value={asNumber(getVal(ptr("Know")), 0)}
                min={0}
                max={1}
                step={0.05}
                formatValue={(v) => v.toFixed(2)}
                ariaLabel="Know"
                onChange={(v) => setVal(ptr("Know"), Number(v.toFixed(2)))}
              />
            </FieldRow>

            <FieldRow
              label="Bloom"
              dirty={dirty.isDirty(ptr("Bloom"))}
              onRevert={() => dirty.revertPointer(ptr("Bloom"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("Bloom")), 0)}
                integer={false}
                step={0.01}
                ariaLabel="Bloom"
                onChange={(v) => setVal(ptr("Bloom"), v)}
              />
            </FieldRow>

            <FieldRow
              label="Morale (0–100)"
              dirty={dirty.isDirty(ptr("Morale"))}
              onRevert={() => dirty.revertPointer(ptr("Morale"))}
            >
              <SliderInput
                value={asNumber(getVal(ptr("Morale")), 50)}
                min={0}
                max={100}
                step={1}
                ariaLabel="Morale"
                onChange={(v) => setVal(ptr("Morale"), Math.round(v))}
              />
            </FieldRow>

            <FieldRow
              label="Determination (Det, 1–20)"
              dirty={dirty.isDirty(ptr("Det"))}
              onRevert={() => dirty.revertPointer(ptr("Det"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("Det")), 10)}
                min={1}
                max={20}
                ariaLabel="Det"
                onChange={(v) => setVal(ptr("Det"), v)}
              />
            </FieldRow>

            <FieldRow
              label="Leadership (Lead, 1–20)"
              dirty={dirty.isDirty(ptr("Lead"))}
              onRevert={() => dirty.revertPointer(ptr("Lead"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("Lead")), 10)}
                min={1}
                max={20}
                ariaLabel="Lead"
                onChange={(v) => setVal(ptr("Lead"), v)}
              />
            </FieldRow>

            <FieldRow
              label="Interest"
              dirty={dirty.isDirty(ptr("Interest"))}
              onRevert={() => dirty.revertPointer(ptr("Interest"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("Interest")), 0)}
                min={0}
                ariaLabel="Interest"
                onChange={(v) => setVal(ptr("Interest"), v)}
              />
            </FieldRow>

            <FieldRow
              label="Strikes"
              dirty={dirty.isDirty(ptr("Strikes"))}
              onRevert={() => dirty.revertPointer(ptr("Strikes"))}
            >
              <NumberInput
                value={asNumber(getVal(ptr("Strikes")), 0)}
                min={0}
                ariaLabel="Strikes"
                onChange={(v) => setVal(ptr("Strikes"), v)}
              />
            </FieldRow>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {(["Rare", "Captain", "Mentor"] as const).map((flag) => {
              const p = ptr(flag);
              return (
                <FieldRow
                  key={flag}
                  label={flag}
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

          {/* Hidden Character Hid[0..7] */}
          <div className="space-y-2 rounded border border-[#262C38] bg-[#0F1115] p-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#E5E7EB]">
                Hidden Character — Hid[0..7]
              </h3>
              <span className="text-[11px] text-[#E3B261]">
                Keep Hid[7] Controversy low (1–4)
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ACADEMY_ENUMS.hidden_character.items.map((item) => {
                const p = ptr("Hid", item.id);
                const isControversy = item.id === 7;
                return (
                  <FieldRow
                    key={item.id}
                    label={`${item.id}: ${item.label}`}
                    caution={isControversy}
                    hint={isControversy ? "Negative trait" : undefined}
                    dirty={dirty.isDirty(p)}
                    onRevert={() => dirty.revertPointer(p)}
                  >
                    <NumberInput
                      value={asNumber(hidArr[item.id], 10)}
                      min={1}
                      max={20}
                      step={0.5}
                      integer={false}
                      ariaLabel={`Hid ${item.label}`}
                      onChange={(v) => setVal(p, v)}
                    />
                  </FieldRow>
                );
              })}
            </div>
          </div>

          {/* Advanced Drawer Section */}
          {mode === "advanced" ? (
            <div className="space-y-4 border-t border-[#262C38] pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Advanced Kid Fields
              </h3>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <FieldRow
                  label="Make (Archetype Role)"
                  dirty={dirty.isDirty(ptr("Make"))}
                  onRevert={() => dirty.revertPointer(ptr("Make"))}
                >
                  <SelectInput
                    value={asNumber(getVal(ptr("Make")), 0)}
                    numeric
                    options={ROLE_OPTIONS}
                    ariaLabel="Make"
                    onChange={(v) => setVal(ptr("Make"), v)}
                  />
                </FieldRow>

                <FieldRow
                  label="Source (Src)"
                  dirty={dirty.isDirty(ptr("Src"))}
                  onRevert={() => dirty.revertPointer(ptr("Src"))}
                >
                  <SelectInput
                    value={src}
                    numeric
                    options={SOURCE_OPTIONS}
                    ariaLabel="Src"
                    onChange={(v) => setVal(ptr("Src"), v)}
                  />
                </FieldRow>

                <FieldRow
                  label="Family Reading"
                  dirty={dirty.isDirty(ptr("Family"))}
                  onRevert={() => dirty.revertPointer(ptr("Family"))}
                >
                  <SelectInput
                    value={asNumber(getVal(ptr("Family")), 0)}
                    numeric
                    options={FAMILY_OPTIONS}
                    ariaLabel="Family"
                    onChange={(v) => setVal(ptr("Family"), v)}
                  />
                </FieldRow>

                <FieldRow
                  label="Ethnic Look Pool"
                  dirty={dirty.isDirty(ptr("Ethnic"))}
                  onRevert={() => dirty.revertPointer(ptr("Ethnic"))}
                >
                  <SelectInput
                    value={asNumber(getVal(ptr("Ethnic")), -1)}
                    numeric
                    options={ETHNIC_OPTIONS}
                    ariaLabel="Ethnic"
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
                  return (
                    <FieldRow
                      key={field}
                      label={field}
                      badge={field === "PlayerId" && playerId > 0 ? <FmCommittedBadge /> : undefined}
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

                {(["Abroad", "Resident"] as const).map((field) => {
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

                {(["LifeId", "Relation", "Sibling", "Legacy", "Kin", "Memo"] as const).map(
                  (field) => {
                    const p = ptr(field);
                    const raw = getVal(p);
                    return (
                      <FieldRow
                        key={field}
                        label={field}
                        caution={field === "LifeId" && isFmLifeLinked}
                        dirty={dirty.isDirty(p)}
                        onRevert={() => dirty.revertPointer(p)}
                      >
                        <TextInput
                          value={typeof raw === "string" ? raw : null}
                          nullable
                          placeholder="null"
                          ariaLabel={field}
                          onChange={(v) => setVal(p, v)}
                        />
                      </FieldRow>
                    );
                  },
                )}
              </div>

              {/* Hid0[0..7] */}
              {hid0Arr.length > 0 ? (
                <div className="space-y-2 rounded border border-[#262C38] bg-[#0F1115] p-3">
                  <h4 className="text-xs font-medium text-[#9CA3AF]">
                    Initial Hidden Character — Hid0[0..7]
                  </h4>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {ACADEMY_ENUMS.hidden_character.items.map((item) => {
                      const p = ptr("Hid0", item.id);
                      return (
                        <FieldRow
                          key={item.id}
                          label={item.label}
                          caution={item.id === 7}
                          dirty={dirty.isDirty(p)}
                          onRevert={() => dirty.revertPointer(p)}
                        >
                          <NumberInput
                            value={asNumber(hid0Arr[item.id], 10)}
                            min={1}
                            max={20}
                            integer={false}
                            ariaLabel={`Hid0 ${item.label}`}
                            onChange={(v) => setVal(p, v)}
                          />
                        </FieldRow>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Spec, Worked, TraitOff */}
              {(
                [
                  ["Spec", specArr],
                  ["Worked", workedArr],
                  ["TraitOff", traitOffArr],
                ] as const
              ).map(([arrName, arrVal]) =>
                arrVal.length > 0 ? (
                  <div key={arrName} className="rounded border border-[#262C38] bg-[#0F1115] p-3">
                    <h4 className="mb-2 text-xs font-medium text-[#9CA3AF]">
                      {arrName}[0..{arrVal.length - 1}]
                    </h4>
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                      {arrVal.map((v, i) => {
                        const p = ptr(arrName, i);
                        return (
                          <FieldRow
                            key={i}
                            label={`[${i}]`}
                            dirty={dirty.isDirty(p)}
                            onRevert={() => dirty.revertPointer(p)}
                          >
                            <NumberInput
                              value={asNumber(v, 0)}
                              ariaLabel={`${arrName}[${i}]`}
                              onChange={(nv) => setVal(p, nv)}
                            />
                          </FieldRow>
                        );
                      })}
                    </div>
                  </div>
                ) : null,
              )}

              {/* Weak[] multi-select from Attr 0..53 */}
              <div className="rounded border border-[#262C38] bg-[#0F1115] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-xs font-medium text-[#E5E7EB]">
                    Weaknesses — Weak[] ({weakSet.size} selected)
                  </h4>
                  {weakSet.size > 0 ? (
                    <button
                      type="button"
                      onClick={() => setVal(weakPtr, [])}
                      className="text-[11px] text-[#9CA3AF] hover:text-[#E5E7EB]"
                    >
                      Clear all
                    </button>
                  ) : null}
                </div>
                <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
                  {ATTR_ENTRIES.map((attr) => {
                    const checked = weakSet.has(attr.id);
                    return (
                      <label
                        key={attr.id}
                        className={`flex cursor-pointer items-center gap-1.5 rounded border px-2 py-1 text-[11px] ${
                          checked
                            ? "border-[#B7791F]/60 bg-[#B7791F]/15 text-[#E3B261]"
                            : "border-[#262C38]/70 bg-[#161920] text-[#9CA3AF] hover:text-[#E5E7EB]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleWeakAttr(attr.id)}
                          className="accent-[#B7791F]"
                        />
                        <span className="font-mono-tabular text-[10px] opacity-70">
                          {attr.id}
                        </span>
                        <span className="truncate">{attr.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
