import { AlertTriangle } from "lucide-react";
import {
  FieldRow,
  NumberInput,
  SectionCard,
  SelectInput,
  TextInput,
  ToggleInput,
} from "@/components/ui/FormControls";
import type { DirtyStore } from "@/state/dirtyStore";
import { buildPointer, getByPointer } from "@/utils/jsonPointer";
import { asArray, asBool, asNumber, asRecord, asString } from "@/utils/safeJson";

const RANDOM_CHILDREN_OPTIONS = [
  { value: "auto", label: "auto" },
  { value: "on", label: "on" },
  { value: "off", label: "off" },
];

export function FamiliesTab({
  baseDoc,
  dirty,
}: {
  baseDoc: unknown;
  dirty: DirtyStore;
}) {
  const randomPtr = buildPointer(["Life", "RandomCoachChildren"]);
  const acceptPtr = buildPointer(["Life", "AcceptRequests"]);
  const requestsPtr = buildPointer(["LifeRequests"]);

  const randomMode = asString(dirty.getEffective(baseDoc, randomPtr), "auto");
  const acceptReq = asBool(dirty.getEffective(baseDoc, acceptPtr), true);
  const requests = asArray(dirty.getEffective(baseDoc, requestsPtr));

  const setVal = (p: string, v: unknown) => dirty.stageSet(p, getByPointer(baseDoc, p), v);

  return (
    <div className="space-y-4">
      <SectionCard
        title="FMLife Bridge Settings (Life.*)"
        description="Controls integration with FM27PersonalLife (coach children intake requests)."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldRow
            label="Life.RandomCoachChildren"
            dirty={dirty.isDirty(randomPtr)}
            onRevert={() => dirty.revertPointer(randomPtr)}
          >
            <SelectInput
              value={randomMode}
              options={RANDOM_CHILDREN_OPTIONS}
              ariaLabel="RandomCoachChildren"
              onChange={(v) => setVal(randomPtr, v)}
            />
          </FieldRow>

          <FieldRow
            label="Life.AcceptRequests"
            dirty={dirty.isDirty(acceptPtr)}
            onRevert={() => dirty.revertPointer(acceptPtr)}
          >
            <ToggleInput
              checked={acceptReq}
              onChange={(v) => setVal(acceptPtr, v)}
            />
          </FieldRow>
        </div>
      </SectionCard>

      <SectionCard
        title={`LifeRequests[] (${requests.length})`}
        description="Linked coach-child entries synced with FMLife."
      >
        <div className="mb-3 flex items-start gap-2 rounded border border-[#B7791F]/50 bg-[#B7791F]/15 px-3 py-2 text-xs text-[#E3B261]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Mutating LifeId or KidId breaks synchronization between FMLife and the corresponding
            child in Kids[]. Verify matching IDs before editing.
          </span>
        </div>

        {requests.length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">No LifeRequests entries in this save.</p>
        ) : (
          <div className="space-y-3">
            {requests.map((raw, idx) => {
              const rec = asRecord(raw) ?? {};
              const reqPtr = (k: string) => buildPointer(["LifeRequests", idx, k]);
              const getV = (k: string) => dirty.getEffective(baseDoc, reqPtr(k)) ?? rec[k];
              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded border border-[#262C38] bg-[#0F1115] p-3 sm:grid-cols-3 lg:grid-cols-6"
                >
                  <FieldRow
                    label="LifeId"
                    caution
                    dirty={dirty.isDirty(reqPtr("LifeId"))}
                    onRevert={() => dirty.revertPointer(reqPtr("LifeId"))}
                  >
                    <TextInput
                      value={asString(getV("LifeId"), "")}
                      ariaLabel={`LifeRequest ${idx} LifeId`}
                      onChange={(v) => setVal(reqPtr("LifeId"), v ?? "")}
                    />
                  </FieldRow>
                  <FieldRow
                    label="KidId"
                    caution
                    dirty={dirty.isDirty(reqPtr("KidId"))}
                    onRevert={() => dirty.revertPointer(reqPtr("KidId"))}
                  >
                    <NumberInput
                      value={asNumber(getV("KidId"), 0)}
                      ariaLabel={`LifeRequest ${idx} KidId`}
                      onChange={(v) => setVal(reqPtr("KidId"), v)}
                    />
                  </FieldRow>
                  <FieldRow
                    label="ClubUid"
                    dirty={dirty.isDirty(reqPtr("ClubUid"))}
                    onRevert={() => dirty.revertPointer(reqPtr("ClubUid"))}
                  >
                    <NumberInput
                      value={asNumber(getV("ClubUid"), 0)}
                      ariaLabel={`LifeRequest ${idx} ClubUid`}
                      onChange={(v) => setVal(reqPtr("ClubUid"), v)}
                    />
                  </FieldRow>
                  <FieldRow
                    label="Status"
                    dirty={dirty.isDirty(reqPtr("Status"))}
                    onRevert={() => dirty.revertPointer(reqPtr("Status"))}
                  >
                    <TextInput
                      value={asString(getV("Status"), "")}
                      ariaLabel={`LifeRequest ${idx} Status`}
                      onChange={(v) => setVal(reqPtr("Status"), v ?? "")}
                    />
                  </FieldRow>
                  <FieldRow
                    label="First"
                    dirty={dirty.isDirty(reqPtr("First"))}
                    onRevert={() => dirty.revertPointer(reqPtr("First"))}
                  >
                    <TextInput
                      value={asString(getV("First"), "")}
                      ariaLabel={`LifeRequest ${idx} First`}
                      onChange={(v) => setVal(reqPtr("First"), v ?? "")}
                    />
                  </FieldRow>
                  <FieldRow
                    label="Last"
                    dirty={dirty.isDirty(reqPtr("Last"))}
                    onRevert={() => dirty.revertPointer(reqPtr("Last"))}
                  >
                    <TextInput
                      value={asString(getV("Last"), "")}
                      ariaLabel={`LifeRequest ${idx} Last`}
                      onChange={(v) => setVal(reqPtr("Last"), v ?? "")}
                    />
                  </FieldRow>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
