import { useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ChevronDown,
  ChevronRight,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { DERIVED_LOG_KEYS } from "@/data/enums";
import { DerivedBadge, FmCommittedBadge } from "@/components/ui/FormControls";
import type { DirtyStore } from "@/state/dirtyStore";
import { escapePointerSegment, getByPointer } from "@/utils/jsonPointer";

type NewValueType = "string" | "int" | "float" | "bool" | "null" | "array" | "object";

interface FlatNode {
  pointer: string;
  keyLabel: string;
  depth: number;
  value: unknown;
  isContainer: boolean;
  isArray: boolean;
  childCount: number;
  isExpanded: boolean;
  isDerived: boolean;
  isFmCommitted: boolean;
  isRemoved: boolean;
  isDirty: boolean;
  isPushed: boolean;
  unsafeIntToken: string | null;
}

function classifyValue(val: unknown, unsafeToken: string | null): string {
  if (unsafeToken !== null) return "i64";
  if (val === null) return "null";
  if (Array.isArray(val)) return `array[${val.length}]`;
  if (typeof val === "object") return `object{${Object.keys(val as Record<string, unknown>).length}}`;
  if (typeof val === "boolean") return "bool";
  if (typeof val === "string") return "string";
  if (typeof val === "number") return Number.isInteger(val) ? "int" : "float";
  return typeof val;
}

function parseTypedInput(type: NewValueType, raw: string): { ok: true; value: unknown } | { ok: false; error: string } {
  switch (type) {
    case "string":
      return { ok: true, value: raw };
    case "int": {
      const n = Number(raw.trim());
      if (!Number.isInteger(n) || !Number.isSafeInteger(n)) {
        return { ok: false, error: "Enter a safe integer." };
      }
      return { ok: true, value: n };
    }
    case "float": {
      const n = Number(raw.trim());
      if (!Number.isFinite(n)) {
        return { ok: false, error: "Enter a finite number." };
      }
      return { ok: true, value: n };
    }
    case "bool":
      return { ok: true, value: raw.trim().toLowerCase() === "true" };
    case "null":
      return { ok: true, value: null };
    case "array":
      return { ok: true, value: [] };
    case "object":
      return { ok: true, value: {} };
  }
}

function isFmCommittedLeaf(key: string, value: unknown): boolean {
  if (key === "HomeStadiumCap" || key === "LastCapacitySeen") return true;
  if (key === "PlayerId" && typeof value === "number" && value > 0) return true;
  if (key === "Finished" && value === true) return true;
  return false;
}

export function JsonTreeEditor({
  baseDoc,
  unsafeInts,
  dirty,
}: {
  baseDoc: unknown;
  unsafeInts: Map<string, string>;
  dirty: DirtyStore;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set([""]));
  const [search, setSearch] = useState("");
  const [addingAt, setAddingAt] = useState<{ pointer: string; isArray: boolean } | null>(null);
  const [newKey, setNewKey] = useState("");
  const [newType, setNewType] = useState<NewValueType>("string");
  const [newRawVal, setNewRawVal] = useState("");
  const [addError, setAddError] = useState<string | null>(null);

  const toggleExpand = (pointer: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(pointer)) {
        next.delete(pointer);
      } else {
        next.add(pointer);
      }
      return next;
    });
  };

  // Pre-collect staged additions to objects and staged pushes to arrays so they render live.
  const { addedObjectKeys, pushedArrayItems } = useMemo(() => {
    const objKeys = new Map<string, string[]>();
    const arrPushes = new Map<string, { mapKey: string; value: unknown }[]>();

    for (const [mapKey, patch] of dirty.dirtyOps.entries()) {
      if (patch.op === "push") {
        const list = arrPushes.get(patch.pointer) ?? [];
        list.push({ mapKey, value: patch.newValue });
        arrPushes.set(patch.pointer, list);
      } else if (patch.op === "set" && patch.oldValue === undefined) {
        const lastSlash = patch.pointer.lastIndexOf("/");
        if (lastSlash >= 0) {
          const parentPtr = patch.pointer.slice(0, lastSlash);
          const rawSeg = patch.pointer.slice(lastSlash + 1);
          const unescaped = rawSeg.replace(/~1/g, "/").replace(/~0/g, "~");
          const list = objKeys.get(parentPtr) ?? [];
          if (!list.includes(unescaped)) {
            list.push(unescaped);
            objKeys.set(parentPtr, list);
          }
        }
      }
    }
    return { addedObjectKeys: objKeys, pushedArrayItems: arrPushes };
  }, [dirty.dirtyOps]);

  const query = search.trim().toLowerCase();

  // Compute flattened visible rows. When a search query is active, match paths/keys/primitives
  // up to a safe display limit so large saves remain responsive.
  const { rows, searchTruncated } = useMemo(() => {
    const out: FlatNode[] = [];
    let truncated = false;
    const MAX_SEARCH_RESULTS = 600;

    if (query.length > 0) {
      const walkSearch = (
        val: unknown,
        pointer: string,
        keyLabel: string,
        depth: number,
        inDerived: boolean,
      ) => {
        if (out.length >= MAX_SEARCH_RESULTS) {
          truncated = true;
          return;
        }
        const patch = dirty.dirtyOps.get(pointer);
        const isRemoved = patch?.op === "remove";
        const effective = isRemoved ? val : patch ? patch.newValue : val;
        const unsafeToken = !patch ? (unsafeInts.get(pointer) ?? null) : null;
        const isDerived = inDerived || DERIVED_LOG_KEYS.has(keyLabel);
        const isArray = Array.isArray(effective);
        const isContainer =
          effective !== null && typeof effective === "object";

        const valStr = isContainer
          ? ""
          : unsafeToken ?? String(effective);
        const matches =
          keyLabel.toLowerCase().includes(query) ||
          pointer.toLowerCase().includes(query) ||
          valStr.toLowerCase().includes(query);

        if (matches && pointer !== "") {
          const childCount = isArray
            ? (effective as unknown[]).length
            : isContainer
              ? Object.keys(effective as Record<string, unknown>).length
              : 0;
          out.push({
            pointer,
            keyLabel,
            depth: 0,
            value: effective,
            isContainer,
            isArray,
            childCount,
            isExpanded: false,
            isDerived,
            isFmCommitted: isFmCommittedLeaf(keyLabel, effective),
            isRemoved,
            isDirty: Boolean(patch),
            isPushed: false,
            unsafeIntToken: unsafeToken,
          });
        }

        if (isContainer && !isRemoved) {
          if (isArray) {
            const arr = effective as unknown[];
            for (let i = 0; i < arr.length; i++) {
              walkSearch(arr[i], `${pointer}/${i}`, `[${i}]`, depth + 1, isDerived);
              if (truncated) return;
            }
          } else {
            const rec = effective as Record<string, unknown>;
            const keys = [...Object.keys(rec)];
            const extra = addedObjectKeys.get(pointer);
            if (extra) {
              for (const k of extra) {
                if (!keys.includes(k)) keys.push(k);
              }
            }
            for (const k of keys) {
              const childPtr = `${pointer}/${escapePointerSegment(k)}`;
              walkSearch(rec[k], childPtr, k, depth + 1, isDerived);
              if (truncated) return;
            }
          }
        }
      };

      walkSearch(baseDoc, "", "root", 0, false);
      return { rows: out, searchTruncated: truncated };
    }

    const walkTree = (
      val: unknown,
      pointer: string,
      keyLabel: string,
      depth: number,
      inDerived: boolean,
    ) => {
      const patch = dirty.dirtyOps.get(pointer);
      const isRemoved = patch?.op === "remove";
      const effective = isRemoved ? val : patch ? patch.newValue : val;
      const unsafeToken = !patch ? (unsafeInts.get(pointer) ?? null) : null;
      const isDerived = inDerived || DERIVED_LOG_KEYS.has(keyLabel);
      const isArray = Array.isArray(effective);
      const isContainer = effective !== null && typeof effective === "object";

      let childCount = 0;
      if (isArray) {
        childCount =
          (effective as unknown[]).length +
          (pushedArrayItems.get(pointer)?.length ?? 0);
      } else if (isContainer) {
        const rec = effective as Record<string, unknown>;
        const extra = addedObjectKeys.get(pointer) ?? [];
        childCount =
          Object.keys(rec).length +
          extra.filter((k) => !Object.prototype.hasOwnProperty.call(rec, k)).length;
      }

      const isExpanded = expanded.has(pointer);

      if (pointer !== "") {
        out.push({
          pointer,
          keyLabel,
          depth,
          value: effective,
          isContainer,
          isArray,
          childCount,
          isExpanded,
          isDerived,
          isFmCommitted: isFmCommittedLeaf(keyLabel, effective),
          isRemoved,
          isDirty: Boolean(patch),
          isPushed: false,
          unsafeIntToken: unsafeToken,
        });
      }

      if (isContainer && !isRemoved && (pointer === "" || isExpanded)) {
        if (isArray) {
          const arr = effective as unknown[];
          for (let i = 0; i < arr.length; i++) {
            walkTree(arr[i], `${pointer}/${i}`, `[${i}]`, depth + 1, isDerived);
          }
          const pushes = pushedArrayItems.get(pointer) ?? [];
          pushes.forEach((pItem, pIdx) => {
            out.push({
              pointer: pItem.mapKey,
              keyLabel: `[+${pIdx}]`,
              depth: depth + 1,
              value: pItem.value,
              isContainer: pItem.value !== null && typeof pItem.value === "object",
              isArray: Array.isArray(pItem.value),
              childCount: 0,
              isExpanded: false,
              isDerived,
              isFmCommitted: false,
              isRemoved: false,
              isDirty: true,
              isPushed: true,
              unsafeIntToken: null,
            });
          });
        } else {
          const rec = effective as Record<string, unknown>;
          const keys = [...Object.keys(rec)];
          const extra = addedObjectKeys.get(pointer);
          if (extra) {
            for (const k of extra) {
              if (!keys.includes(k)) keys.push(k);
            }
          }
          for (const k of keys) {
            const childPtr = `${pointer}/${escapePointerSegment(k)}`;
            walkTree(rec[k], childPtr, k, depth + 1, isDerived);
          }
        }
      }
    };

    walkTree(baseDoc, "", "root", -1, false);
    return { rows: out, searchTruncated: false };
  }, [baseDoc, dirty.dirtyOps, unsafeInts, expanded, query, addedObjectKeys, pushedArrayItems]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 34,
    overscan: 20,
  });

  const handleConfirmAdd = () => {
    if (!addingAt) return;
    setAddError(null);
    const parsed = parseTypedInput(newType, newRawVal);
    if (!parsed.ok) {
      setAddError(parsed.error);
      return;
    }

    if (addingAt.isArray) {
      dirty.stagePush(addingAt.pointer, parsed.value);
    } else {
      const k = newKey.trim();
      if (!k) {
        setAddError("Key name is required.");
        return;
      }
      const childPtr = `${addingAt.pointer}/${escapePointerSegment(k)}`;
      dirty.stageSet(childPtr, getByPointer(baseDoc, childPtr), parsed.value);
    }

    setExpanded((prev) => new Set(prev).add(addingAt.pointer));
    setAddingAt(null);
    setNewKey("");
    setNewRawVal("");
  };

  const renderPrimitiveEditor = (node: FlatNode) => {
    if (node.isRemoved) {
      return <span className="font-mono-tabular text-[#B83232] line-through">removed</span>;
    }

    if (node.unsafeIntToken !== null) {
      return (
        <span
          className="font-mono-tabular inline-flex items-center gap-1 rounded border border-[#262C38] bg-[#0F1115] px-2 py-0.5 text-[#E5E7EB]"
          title="64-bit integer outside JS safe integer range — read-only to prevent IEEE-754 precision loss"
        >
          <Lock className="h-3 w-3 text-[#9CA3AF]" />
          {node.unsafeIntToken}
        </span>
      );
    }

    if (node.isPushed) {
      return (
        <span className="font-mono-tabular text-[#7AC79E]">
          {JSON.stringify(node.value)}
        </span>
      );
    }

    const baseVal = getByPointer(baseDoc, node.pointer);

    if (typeof node.value === "boolean") {
      return (
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs">
          <input
            type="checkbox"
            checked={node.value}
            onChange={(e) => dirty.stageSet(node.pointer, baseVal, e.target.checked)}
            className="accent-[#3B6EA5]"
          />
          <span className="font-mono-tabular text-[#E5E7EB]">
            {node.value ? "true" : "false"}
          </span>
        </label>
      );
    }

    if (typeof node.value === "number") {
      const isInt = Number.isInteger(node.value);
      return (
        <input
          type="number"
          aria-label={`Edit ${node.pointer}`}
          value={node.value}
          step={isInt ? 1 : "any"}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === "" || raw === "-") return;
            const parsed = isInt ? parseInt(raw, 10) : parseFloat(raw);
            if (Number.isFinite(parsed) && (!isInt || Number.isSafeInteger(parsed))) {
              dirty.stageSet(node.pointer, baseVal, parsed);
            }
          }}
          className="font-mono-tabular w-40 rounded border border-[#262C38] bg-[#0F1115] px-2 py-0.5 text-xs text-[#E5E7EB] focus:border-[#3B6EA5] focus:outline-none"
        />
      );
    }

    if (typeof node.value === "string") {
      return (
        <input
          type="text"
          aria-label={`Edit ${node.pointer}`}
          value={node.value}
          onChange={(e) => dirty.stageSet(node.pointer, baseVal, e.target.value)}
          className="font-mono-tabular w-64 rounded border border-[#262C38] bg-[#0F1115] px-2 py-0.5 text-xs text-[#E5E7EB] focus:border-[#3B6EA5] focus:outline-none"
        />
      );
    }

    if (node.value === null) {
      return (
        <div className="inline-flex items-center gap-2">
          <span className="font-mono-tabular text-[#9CA3AF]">null</span>
          <button
            type="button"
            onClick={() => dirty.stageSet(node.pointer, baseVal, "")}
            className="rounded border border-[#262C38] bg-[#161920] px-1.5 py-0.5 text-[10px] text-[#9CA3AF] hover:border-[#3B6EA5] hover:text-[#E5E7EB]"
          >
            Set string
          </button>
          <button
            type="button"
            onClick={() => dirty.stageSet(node.pointer, baseVal, 0)}
            className="rounded border border-[#262C38] bg-[#161920] px-1.5 py-0.5 text-[10px] text-[#9CA3AF] hover:border-[#3B6EA5] hover:text-[#E5E7EB]"
          >
            Set 0
          </button>
        </div>
      );
    }

    return <span className="font-mono-tabular text-[#9CA3AF]">{String(node.value)}</span>;
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded border border-[#262C38] bg-[#161920] p-2.5 text-xs">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#9CA3AF]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search JSON key, pointer, or value (e.g. LastPosComp, Prestige, Journal)..."
            className="w-full rounded border border-[#262C38] bg-[#0F1115] py-1.5 pl-8 pr-8 text-xs text-[#E5E7EB] focus:border-[#3B6EA5] focus:outline-none"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1.5 rounded p-0.5 text-[#9CA3AF] hover:text-[#E5E7EB]"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => {
            setAddingAt({ pointer: "", isArray: false });
            setNewKey("");
            setNewType("string");
            setNewRawVal("");
            setAddError(null);
          }}
          className="inline-flex items-center gap-1 rounded border border-[#262C38] bg-[#1D222C] px-2.5 py-1.5 text-xs text-[#E5E7EB] hover:border-[#3B6EA5]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Root Key
        </button>

        <button
          type="button"
          onClick={() => setExpanded(new Set([""]))}
          className="rounded border border-[#262C38] bg-[#1D222C] px-2.5 py-1.5 text-xs text-[#9CA3AF] hover:text-[#E5E7EB]"
        >
          Collapse All
        </button>

        <span className="font-mono-tabular ml-auto text-[11px] text-[#9CA3AF]">
          {rows.length} visible row(s){searchTruncated ? " (capped at 600 matches)" : ""}
        </span>
      </div>

      {/* Add Key / Array Item Inline Form */}
      {addingAt ? (
        <div className="flex flex-wrap items-end gap-2 rounded border border-[#3B6EA5]/60 bg-[#161920] p-3 text-xs">
          <div className="w-full font-mono-tabular text-[11px] text-[#9CA3AF]">
            Target: {addingAt.pointer || "/ (root)"} ({addingAt.isArray ? "push array item" : "set object key"})
          </div>

          {!addingAt.isArray ? (
            <div className="min-w-40">
              <label className="mb-1 block text-[11px] text-[#9CA3AF]">Key Name</label>
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="NewKey"
                className="font-mono-tabular w-full rounded border border-[#262C38] bg-[#0F1115] px-2 py-1 text-xs text-[#E5E7EB]"
              />
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-[11px] text-[#9CA3AF]">Type</label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as NewValueType)}
              className="rounded border border-[#262C38] bg-[#0F1115] px-2 py-1 text-xs text-[#E5E7EB]"
            >
              <option value="string">string</option>
              <option value="int">int</option>
              <option value="float">float</option>
              <option value="bool">bool</option>
              <option value="null">null</option>
              <option value="array">empty array []</option>
              <option value="object">empty object {"{}"}</option>
            </select>
          </div>

          {newType !== "null" && newType !== "array" && newType !== "object" ? (
            <div className="min-w-44 flex-1">
              <label className="mb-1 block text-[11px] text-[#9CA3AF]">Value</label>
              {newType === "bool" ? (
                <select
                  value={newRawVal || "true"}
                  onChange={(e) => setNewRawVal(e.target.value)}
                  className="font-mono-tabular w-full rounded border border-[#262C38] bg-[#0F1115] px-2 py-1 text-xs text-[#E5E7EB]"
                >
                  <option value="true">true</option>
                  <option value="false">false</option>
                </select>
              ) : (
                <input
                  type="text"
                  value={newRawVal}
                  onChange={(e) => setNewRawVal(e.target.value)}
                  placeholder={newType === "string" ? "value" : "0"}
                  className="font-mono-tabular w-full rounded border border-[#262C38] bg-[#0F1115] px-2 py-1 text-xs text-[#E5E7EB]"
                />
              )}
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleConfirmAdd}
            className="rounded border border-[#3B6EA5] bg-[#3B6EA5] px-3 py-1 text-xs font-medium text-[#E5E7EB] hover:bg-[#467CB7]"
          >
            Stage Add
          </button>
          <button
            type="button"
            onClick={() => setAddingAt(null)}
            className="rounded border border-[#262C38] bg-[#1D222C] px-2.5 py-1 text-xs text-[#9CA3AF] hover:text-[#E5E7EB]"
          >
            Cancel
          </button>
          {addError ? <p className="w-full text-[11px] text-[#F2A7A7]">{addError}</p> : null}
        </div>
      ) : null}

      {/* Virtualized Tree */}
      <div
        ref={scrollRef}
        className="h-[60vh] overflow-auto rounded border border-[#262C38] bg-[#161920]"
      >
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: "100%",
            position: "relative",
          }}
        >
          {virtualizer.getVirtualItems().map((vRow) => {
            const node = rows[vRow.index]!;
            const typeBadge = classifyValue(node.value, node.unsafeIntToken);

            return (
              <div
                key={node.pointer}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: `${vRow.size}px`,
                  transform: `translateY(${vRow.start}px)`,
                  paddingLeft: `${12 + node.depth * 18}px`,
                }}
                className={`flex items-center gap-2 border-b border-[#262C38]/40 pr-3 text-xs ${
                  node.isRemoved
                    ? "bg-[#B83232]/10"
                    : node.isDirty
                      ? "bg-[#3B6EA5]/12"
                      : "hover:bg-[#1D222C]/50"
                }`}
              >
                {node.isContainer && query.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => toggleExpand(node.pointer)}
                    className="rounded p-0.5 text-[#9CA3AF] hover:bg-[#1D222C] hover:text-[#E5E7EB]"
                    aria-label={node.isExpanded ? `Collapse ${node.keyLabel}` : `Expand ${node.keyLabel}`}
                  >
                    {node.isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </button>
                ) : (
                  <span className="inline-block w-4 shrink-0" />
                )}

                <span
                  className={`font-mono-tabular shrink-0 font-medium ${
                    node.isRemoved
                      ? "text-[#9CA3AF] line-through"
                      : node.isPushed
                        ? "text-[#7AC79E]"
                        : "text-[#E5E7EB]"
                  }`}
                  title={node.pointer}
                >
                  {query.length > 0 ? node.pointer : node.keyLabel}
                </span>

                <span className="font-mono-tabular shrink-0 rounded bg-[#0F1115] px-1.5 py-0.5 text-[10px] text-[#9CA3AF]">
                  {typeBadge}
                </span>

                {node.isDerived ? <DerivedBadge /> : null}
                {node.isFmCommitted ? <FmCommittedBadge /> : null}

                {!node.isContainer ? (
                  <div className="ml-2 flex items-center gap-2">
                    {renderPrimitiveEditor(node)}
                  </div>
                ) : (
                  <span className="font-mono-tabular text-[11px] text-[#9CA3AF]">
                    {node.isArray ? `[${node.childCount}]` : `{${node.childCount}}`}
                  </span>
                )}

                <div className="ml-auto flex shrink-0 items-center gap-1">
                  {node.isContainer && !node.isRemoved && !node.isPushed ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAddingAt({ pointer: node.pointer, isArray: node.isArray });
                        setNewKey("");
                        setNewType("string");
                        setNewRawVal("");
                        setAddError(null);
                      }}
                      title={node.isArray ? "Push array element" : "Add object key"}
                      className="rounded p-1 text-[#9CA3AF] hover:bg-[#1D222C] hover:text-[#E5E7EB]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  ) : null}

                  {node.isDirty ? (
                    <button
                      type="button"
                      onClick={() => dirty.revertPointer(node.pointer)}
                      title="Revert staged change"
                      className="rounded p-1 text-[#9CC2EC] hover:bg-[#1D222C]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  ) : null}

                  {!node.isRemoved && !node.isPushed && node.unsafeIntToken === null ? (
                    <button
                      type="button"
                      onClick={() =>
                        dirty.stageRemove(node.pointer, getByPointer(baseDoc, node.pointer))
                      }
                      title="Remove key / element"
                      className="rounded p-1 text-[#9CA3AF] hover:bg-[#1D222C] hover:text-[#F2A7A7]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
