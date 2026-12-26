import { useMemo } from "react";
import { AlertTriangle, ArrowUpRight } from "lucide-react";
import {
  ACADEMY_FIELD_META,
  formatLifeStatus,
  humanizeKey,
  LIFE_RANDOM_CHILDREN_OPTIONS,
} from "@/data/fieldMeta";
import {
  EntityFrame,
  FieldRow,
  LedgerGrid,
  NumberInput,
  SectionBlock,
  SelectInput,
  TextInput,
  ToggleInput,
  type EditorMode,
} from "@/components/ui/FormControls";
import type { DirtyStore } from "@/state/dirtyStore";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asBool, asNumber, asRecord, asString } from "@/utils/safeJson";

function metaOf(key: string) {
  return (
    ACADEMY_FIELD_META[key] ?? {
      label: humanizeKey(key),
      group: "Families & FMLife",
      tooltip: "",
    }
  );
}

export function FamiliesTab({
  baseDoc,
  clubUid,
  mode,
  dirty,
  onOpenKidById,
}: {
  baseDoc: unknown;
  clubUid: string;
  mode: EditorMode;
  dirty: DirtyStore;
  onOpenKidById: (kidId: number) => void;
}) {
  const randomPtr = buildPointer(["Life", "RandomCoachChildren"]);
  const acceptPtr = buildPointer(["Life", "AcceptRequests"]);
  const requestsPtr = buildPointer(["LifeRequests"]);

  const randomMode = asString(dirty.getEffective(baseDoc, randomPtr), "auto");
  const acceptReq = asBool(dirty.getEffective(baseDoc, acceptPtr), true);
  const requests = asArray(dirty.getEffective(baseDoc, requestsPtr));

  const existingKidIds = useMemo(() => {
    const set = new Set<number>();
    const kids = asArray(dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Kids"])));
    kids.forEach((_, idx) => {
      const id = asNumber(
        dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Kids", idx, "Id"])),
        idx,
      );
      set.add(id);
    });
    return set;
  }, [baseDoc, clubUid, dirty]);

  const setVal = (p: string, v: unknown) => dirty.stageSet(p, getByPointer(baseDoc, p), v);

  const randomMeta = metaOf("Life.RandomCoachChildren");
  const acceptMeta = metaOf("Life.AcceptRequests");
  const lifeIdMeta = metaOf("LifeRequests.LifeId");
  const kidIdMeta = metaOf("LifeRequests.KidId");
  const clubIdMeta = metaOf("LifeRequests.ClubUid");
  const statusMeta = metaOf("LifeRequests.Status");
  const firstMeta = metaOf("LifeRequests.First");
  const lastMeta = metaOf("LifeRequests.Last");

  return (
    <div className="space-y-7">
      <SectionBlock
        title="FMLife Integration"
        description="Controls how Heffem Academy syncs manager children with FM27PersonalLife (FMLife)."
      >
        <LedgerGrid columns={2}>
          <FieldRow
            label={randomMeta.label}
            tooltip={randomMeta.tooltip}
            dirty={dirty.isDirty(randomPtr)}
            onRevert={() => dirty.revertPointer(randomPtr)}
          >
            <SelectInput
              value={randomMode}
              options={LIFE_RANDOM_CHILDREN_OPTIONS}
              ariaLabel={randomMeta.label}
              onChange={(v) => setVal(randomPtr, v)}
            />
          </FieldRow>

          <FieldRow
            label={acceptMeta.label}
            tooltip={acceptMeta.tooltip}
            dirty={dirty.isDirty(acceptPtr)}
            onRevert={() => dirty.revertPointer(acceptPtr)}
          >
            <ToggleInput
              checked={acceptReq}
              onChange={(v) => setVal(acceptPtr, v)}
            />
          </FieldRow>
        </LedgerGrid>
      </SectionBlock>

      <SectionBlock
        title={`Linked Manager Children (${requests.length})`}
        description="Manager children synced between FM27PersonalLife and your academy."
      >
        {mode === "advanced" ? (
          <div className="mb-3 flex items-start gap-2 rounded-[2px] border border-[var(--accent-danger)]/40 border-l-2 border-l-[var(--accent-danger)] bg-[var(--accent-danger)]/8 px-3 py-2 text-xs text-[var(--accent-danger)]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            <span>
              Changing sync IDs can break the link between FMLife and the matching child in your
              academy. Verify IDs carefully before editing.
            </span>
          </div>
        ) : null}

        {requests.length === 0 ? (
          <p className="py-2 text-xs text-[var(--ink-muted)]">
            No linked manager children recorded in this save.
          </p>
        ) : (
          <div className="space-y-2.5">
            {requests.map((raw, idx) => {
              const rec = asRecord(raw) ?? {};
              const reqPtr = (k: string) => buildPointer(["LifeRequests", idx, k]);
              const getV = (k: string) => dirty.getEffective(baseDoc, reqPtr(k)) ?? rec[k];
              const first = asString(getV("First"), "");
              const last = asString(getV("Last"), "");
              const fullName = `${first} ${last}`.trim() || `Linked Child #${idx + 1}`;
              const status = asString(getV("Status"), "");
              const kidId = asNumber(getV("KidId"), -1);
              const foundInClub = existingKidIds.has(kidId);

              const openKidBtn = (
                <button
                  type="button"
                  disabled={!foundInClub}
                  onClick={() => onOpenKidById(kidId)}
                  title={
                    foundInClub
                      ? `Open ${fullName} in the Kids tab`
                      : "Not found in this club's Kids list"
                  }
                  className="inline-flex h-[26px] items-center gap-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--accent-ochre)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Open in Kids
                  <ArrowUpRight className="h-3 w-3" strokeWidth={1.6} />
                </button>
              );

              const statusBadge = (
                <span className="rounded-[2px] border border-[var(--accent-turf)]/45 bg-[var(--accent-turf)]/12 px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-turf)]">
                  {formatLifeStatus(status)}
                </span>
              );

              if (mode === "basic") {
                return (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                        {fullName}
                      </span>
                      {statusBadge}
                    </div>
                    {openKidBtn}
                  </div>
                );
              }

              return (
                <EntityFrame
                  key={idx}
                  title={fullName}
                  badge={statusBadge}
                  actions={openKidBtn}
                >
                  <LedgerGrid columns={2}>
                    <FieldRow
                      label={firstMeta.label}
                      tooltip={firstMeta.tooltip}
                      dirty={dirty.isDirty(reqPtr("First"))}
                      onRevert={() => dirty.revertPointer(reqPtr("First"))}
                    >
                      <TextInput
                        value={first}
                        ariaLabel={`${fullName} ${firstMeta.label}`}
                        onChange={(v) => setVal(reqPtr("First"), v ?? "")}
                      />
                    </FieldRow>
                    <FieldRow
                      label={lastMeta.label}
                      tooltip={lastMeta.tooltip}
                      dirty={dirty.isDirty(reqPtr("Last"))}
                      onRevert={() => dirty.revertPointer(reqPtr("Last"))}
                    >
                      <TextInput
                        value={last}
                        ariaLabel={`${fullName} ${lastMeta.label}`}
                        onChange={(v) => setVal(reqPtr("Last"), v ?? "")}
                      />
                    </FieldRow>
                    <FieldRow
                      label={statusMeta.label}
                      tooltip={statusMeta.tooltip}
                      dirty={dirty.isDirty(reqPtr("Status"))}
                      onRevert={() => dirty.revertPointer(reqPtr("Status"))}
                    >
                      <TextInput
                        value={status}
                        ariaLabel={`${fullName} ${statusMeta.label}`}
                        onChange={(v) => setVal(reqPtr("Status"), v ?? "")}
                      />
                    </FieldRow>
                    <FieldRow
                      label={clubIdMeta.label}
                      tooltip={clubIdMeta.tooltip}
                      dirty={dirty.isDirty(reqPtr("ClubUid"))}
                      onRevert={() => dirty.revertPointer(reqPtr("ClubUid"))}
                    >
                      <NumberInput
                        value={asNumber(getV("ClubUid"), 0)}
                        ariaLabel={`${fullName} ${clubIdMeta.label}`}
                        onChange={(v) => setVal(reqPtr("ClubUid"), v)}
                      />
                    </FieldRow>
                    <FieldRow
                      label={lifeIdMeta.label}
                      tooltip={lifeIdMeta.tooltip}
                      caution
                      dirty={dirty.isDirty(reqPtr("LifeId"))}
                      onRevert={() => dirty.revertPointer(reqPtr("LifeId"))}
                    >
                      <TextInput
                        value={asString(getV("LifeId"), "")}
                        ariaLabel={`${fullName} ${lifeIdMeta.label}`}
                        onChange={(v) => setVal(reqPtr("LifeId"), v ?? "")}
                      />
                    </FieldRow>
                    <FieldRow
                      label={kidIdMeta.label}
                      tooltip={kidIdMeta.tooltip}
                      caution
                      dirty={dirty.isDirty(reqPtr("KidId"))}
                      onRevert={() => dirty.revertPointer(reqPtr("KidId"))}
                    >
                      <NumberInput
                        value={asNumber(getV("KidId"), 0)}
                        ariaLabel={`${fullName} ${kidIdMeta.label}`}
                        onChange={(v) => setVal(reqPtr("KidId"), v)}
                      />
                    </FieldRow>
                  </LedgerGrid>
                </EntityFrame>
              );
            })}
          </div>
        )}
      </SectionBlock>
    </div>
  );
}
