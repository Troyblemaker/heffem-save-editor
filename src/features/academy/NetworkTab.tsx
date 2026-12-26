import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  FieldLabel,
  NumberInput,
  SectionBlock,
  SelectInput,
  TextInput,
  type EditorMode,
  type SelectOption,
} from "@/components/ui/FormControls";
import { ACADEMY_FIELD_META, humanizeKey, NETWORK_KIND_LABELS } from "@/data/fieldMeta";
import type { DirtyStore } from "@/state/dirtyStore";
import { formatDayStamp } from "@/utils/dates";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asNumber, asRecord, asString } from "@/utils/safeJson";

interface NetworkEntry {
  Nation: number;
  Kind: number;
  Until: number;
  Opened: number;
  Paid: number;
  Name: string;
  Code: string;
  Started: number;
}

function metaOf(key: string) {
  return (
    ACADEMY_FIELD_META[key] ?? {
      label: humanizeKey(key),
      group: "Network",
      tooltip: "",
    }
  );
}

const BASE_KIND_OPTIONS: readonly SelectOption<number>[] = Object.entries(
  NETWORK_KIND_LABELS,
).map(([k, label]) => ({
  value: Number(k),
  label,
}));

function getKindOptions(currentVal: number): readonly SelectOption<number>[] {
  if (Object.prototype.hasOwnProperty.call(NETWORK_KIND_LABELS, currentVal)) {
    return BASE_KIND_OPTIONS;
  }
  return [...BASE_KIND_OPTIONS, { value: currentVal, label: `Type #${currentVal}` }];
}

export function NetworkTab({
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
  const netPtr = buildPointer(["Clubs", clubUid, "Network"]);
  const baseNet = asArray(getByPointer(baseDoc, netPtr));
  const currentNet = asArray(dirty.getEffective(baseDoc, netPtr));

  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newNation, setNewNation] = useState(765);
  const [newUntil, setNewUntil] = useState(2030);
  const [newKind, setNewKind] = useState(1);

  const replaceArray = (nextArr: unknown[]) => {
    dirty.stageSet(netPtr, baseNet, nextArr);
  };

  const updateRowField = (idx: number, field: keyof NetworkEntry, value: string | number) => {
    if (dirty.isDirty(netPtr)) {
      const next = currentNet.map((item, i) => {
        if (i !== idx) return item;
        const rec = asRecord(item) ?? {};
        return { ...rec, [field]: value };
      });
      replaceArray(next);
    } else {
      const ptr = buildPointer(["Clubs", clubUid, "Network", idx, field]);
      dirty.stageSet(ptr, getByPointer(baseDoc, ptr), value);
    }
  };

  const handleRemove = (idx: number) => {
    const next = currentNet.filter((_, i) => i !== idx);
    replaceArray(next);
  };

  const handleAdd = () => {
    const trimmedName = newName.trim();
    if (!trimmedName) return;
    const entry: NetworkEntry = {
      Nation: newNation,
      Kind: newKind,
      Until: newUntil,
      Opened: 0,
      Paid: 0,
      Name: trimmedName,
      Code: newCode.trim().toLowerCase() || "eng",
      Started: asNumber(getByPointer(baseDoc, buildPointer(["Clubs", clubUid, "GapDay"])), 2026180),
    };
    replaceArray([...currentNet, entry]);
    setNewName("");
    setNewCode("");
  };

  const nameMeta = metaOf("Network.Name");
  const kindMeta = metaOf("Network.Kind");
  const untilMeta = metaOf("Network.Until");
  const startedMeta = metaOf("Network.Started");
  const nationMeta = metaOf("Network.Nation");
  const codeMeta = metaOf("Network.Code");
  const openedMeta = metaOf("Network.Opened");
  const paidMeta = metaOf("Network.Paid");

  const colSpan = mode === "advanced" ? 9 : 5;

  return (
    <div className="space-y-7">
      <SectionBlock
        title={`Partner Academies & Scouting Network (${currentNet.length})`}
        description="Partner academies and seasonal scouting missions feeding foreign youth prospects into your centre."
      >
        <div className="overflow-x-auto border-b border-[var(--border-subtle)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
              <tr>
                <th className="px-2 py-2">
                  <FieldLabel label={nameMeta.label} tooltip={nameMeta.tooltip} />
                </th>
                <th className="px-2 py-2">
                  <FieldLabel label={kindMeta.label} tooltip={kindMeta.tooltip} />
                </th>
                {mode === "advanced" ? (
                  <>
                    <th className="px-2 py-2">
                      <FieldLabel label={nationMeta.label} tooltip={nationMeta.tooltip} />
                    </th>
                    <th className="px-2 py-2">
                      <FieldLabel label={codeMeta.label} tooltip={codeMeta.tooltip} />
                    </th>
                  </>
                ) : null}
                <th className="px-2 py-2">
                  <FieldLabel label={untilMeta.label} tooltip={untilMeta.tooltip} />
                </th>
                {mode === "advanced" ? (
                  <>
                    <th className="px-2 py-2">
                      <FieldLabel label={openedMeta.label} tooltip={openedMeta.tooltip} />
                    </th>
                    <th className="px-2 py-2">
                      <FieldLabel label={paidMeta.label} tooltip={paidMeta.tooltip} />
                    </th>
                  </>
                ) : null}
                <th className="px-2 py-2">
                  <FieldLabel label={startedMeta.label} tooltip={startedMeta.tooltip} />
                </th>
                <th className="px-2 py-2 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {currentNet.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className="px-2 py-6 text-center text-[var(--ink-muted)]">
                    No partner countries configured yet.
                  </td>
                </tr>
              ) : (
                currentNet.map((raw, idx) => {
                  const row = asRecord(raw) ?? {};
                  const fieldVal = (f: keyof NetworkEntry) =>
                    dirty.isDirty(netPtr)
                      ? row[f]
                      : dirty.getEffective(
                          baseDoc,
                          buildPointer(["Clubs", clubUid, "Network", idx, f]),
                        );
                  const started = asNumber(fieldVal("Started"), 0);
                  const kindVal = asNumber(fieldVal("Kind"), 1);
                  const countryLabel = asString(fieldVal("Name"), `Country #${idx + 1}`);
                  return (
                    <tr key={idx} className="transition-colors hover:bg-[var(--bg-surface)]/70">
                      <td className="min-w-36 px-1.5 py-2">
                        <TextInput
                          value={asString(fieldVal("Name"), "")}
                          ariaLabel={`${countryLabel} ${nameMeta.label}`}
                          onChange={(v) => updateRowField(idx, "Name", v ?? "")}
                        />
                      </td>
                      <td className="min-w-44 px-1.5 py-2">
                        <SelectInput
                          value={kindVal}
                          numeric
                          options={getKindOptions(kindVal)}
                          ariaLabel={`${countryLabel} ${kindMeta.label}`}
                          onChange={(v) => updateRowField(idx, "Kind", v)}
                        />
                      </td>
                      {mode === "advanced" ? (
                        <>
                          <td className="w-24 px-1.5 py-2">
                            <NumberInput
                              value={asNumber(fieldVal("Nation"), 0)}
                              ariaLabel={`${countryLabel} ${nationMeta.label}`}
                              onChange={(v) => updateRowField(idx, "Nation", v)}
                            />
                          </td>
                          <td className="w-20 px-1.5 py-2">
                            <TextInput
                              value={asString(fieldVal("Code"), "")}
                              maxLength={6}
                              ariaLabel={`${countryLabel} ${codeMeta.label}`}
                              onChange={(v) => updateRowField(idx, "Code", v ?? "")}
                            />
                          </td>
                        </>
                      ) : null}
                      <td className="w-24 px-1.5 py-2">
                        <NumberInput
                          value={asNumber(fieldVal("Until"), 2027)}
                          ariaLabel={`${countryLabel} ${untilMeta.label}`}
                          onChange={(v) => updateRowField(idx, "Until", v)}
                        />
                      </td>
                      {mode === "advanced" ? (
                        <>
                          <td className="w-24 px-1.5 py-2">
                            <NumberInput
                              value={asNumber(fieldVal("Opened"), 0)}
                              ariaLabel={`${countryLabel} ${openedMeta.label}`}
                              onChange={(v) => updateRowField(idx, "Opened", v)}
                            />
                          </td>
                          <td className="w-28 px-1.5 py-2">
                            <NumberInput
                              value={asNumber(fieldVal("Paid"), 0)}
                              ariaLabel={`${countryLabel} ${paidMeta.label}`}
                              onChange={(v) => updateRowField(idx, "Paid", v)}
                            />
                          </td>
                        </>
                      ) : null}
                      <td className="w-32 px-1.5 py-2">
                        {mode === "advanced" ? (
                          <>
                            <NumberInput
                              value={started}
                              ariaLabel={`${countryLabel} ${startedMeta.label}`}
                              onChange={(v) => updateRowField(idx, "Started", v)}
                            />
                            <span className="font-mono-tabular mt-0.5 block text-[10px] text-[var(--ink-muted)]">
                              {formatDayStamp(started)}
                            </span>
                          </>
                        ) : (
                          <span className="font-mono-tabular text-xs text-[var(--ink-secondary)]">
                            {formatDayStamp(started)}
                          </span>
                        )}
                      </td>
                      <td className="px-1.5 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemove(idx)}
                          className="inline-flex h-[28px] w-[28px] items-center justify-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-muted)] transition-colors hover:border-[var(--accent-danger)]/70 hover:text-[var(--accent-danger)]"
                          aria-label={`Remove ${countryLabel}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </SectionBlock>

      <SectionBlock title="Add Country">
        <div
          className={`grid grid-cols-1 gap-3 ${
            mode === "advanced" ? "sm:grid-cols-6" : "sm:grid-cols-4"
          }`}
        >
          <div className={mode === "advanced" ? "sm:col-span-2" : ""}>
            <div className="mb-1">
              <FieldLabel label={nameMeta.label} tooltip={nameMeta.tooltip} />
            </div>
            <TextInput
              value={newName}
              placeholder="e.g. Spain"
              ariaLabel="New country name"
              onChange={(v) => setNewName(v ?? "")}
            />
          </div>

          <div>
            <div className="mb-1">
              <FieldLabel label={kindMeta.label} tooltip={kindMeta.tooltip} />
            </div>
            <SelectInput
              value={newKind}
              numeric
              options={BASE_KIND_OPTIONS}
              ariaLabel="New country type"
              onChange={setNewKind}
            />
          </div>

          {mode === "advanced" ? (
            <>
              <div>
                <div className="mb-1">
                  <FieldLabel label={codeMeta.label} tooltip={codeMeta.tooltip} />
                </div>
                <TextInput
                  value={newCode}
                  placeholder="esp"
                  maxLength={6}
                  ariaLabel="New country code"
                  onChange={(v) => setNewCode(v ?? "")}
                />
              </div>
              <div>
                <div className="mb-1">
                  <FieldLabel label={nationMeta.label} tooltip={nationMeta.tooltip} />
                </div>
                <NumberInput
                  value={newNation}
                  ariaLabel="New nation UID"
                  onChange={setNewNation}
                />
              </div>
            </>
          ) : null}

          <div className={mode === "advanced" ? "flex items-end gap-2" : ""}>
            <div className={mode === "advanced" ? "w-20" : ""}>
              <div className="mb-1">
                <FieldLabel label={untilMeta.label} tooltip={untilMeta.tooltip} />
              </div>
              <NumberInput
                value={newUntil}
                ariaLabel="New active until year"
                onChange={setNewUntil}
              />
            </div>
            {mode === "advanced" ? (
              <button
                type="button"
                onClick={handleAdd}
                disabled={!newName.trim()}
                className="inline-flex h-[28px] flex-1 items-center justify-center gap-1 rounded-[2px] border border-[var(--accent-ochre)] bg-[var(--accent-ochre)] px-2.5 text-xs font-semibold text-[#0E1411] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                Add
              </button>
            ) : null}
          </div>

          {mode === "basic" ? (
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleAdd}
                disabled={!newName.trim()}
                className="inline-flex h-[28px] w-full items-center justify-center gap-1.5 rounded-[2px] border border-[var(--accent-ochre)] bg-[var(--accent-ochre)] px-3 text-xs font-semibold text-[#0E1411] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                Add Country
              </button>
            </div>
          ) : null}
        </div>
      </SectionBlock>
    </div>
  );
}
