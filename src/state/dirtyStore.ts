import { useCallback, useMemo, useState } from "react";
import type { PatchOp, PatchOpKind } from "@/types/ipc";
import { getByPointer } from "@/utils/jsonPointer";

export type JsonPointer = string;

export interface DirtyPatch {
  pointer: JsonPointer;
  op: PatchOpKind;
  oldValue: unknown;
  newValue: unknown;
}

export type DirtyOpsMap = Map<JsonPointer, DirtyPatch>;

export interface DirtyStore {
  dirtyOps: DirtyOpsMap;
  count: number;
  ops: PatchOp[];
  stageSet: (pointer: JsonPointer, oldValue: unknown, newValue: unknown) => void;
  stageRemove: (pointer: JsonPointer, oldValue: unknown) => void;
  stagePush: (pointer: JsonPointer, value: unknown) => void;
  stageBatch: (patches: readonly DirtyPatch[]) => number;
  revertPointer: (pointer: JsonPointer) => void;
  clearAll: () => void;
  getEffective: (baseDoc: unknown, pointer: JsonPointer) => unknown;
  isDirty: (pointer: JsonPointer) => boolean;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (typeof a !== typeof b || a === null || b === null) {
    return false;
  }
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

export function getEffectiveValue(
  baseDoc: unknown,
  dirtyOps: DirtyOpsMap,
  pointer: JsonPointer,
): unknown {
  const direct = dirtyOps.get(pointer);
  if (direct) {
    return direct.op === "remove" ? undefined : direct.newValue;
  }

  // Also check if an ancestor pointer was replaced (e.g., an array or object via set).
  const baseVal = getByPointer(baseDoc, pointer);
  if (dirtyOps.size === 0 || !pointer.startsWith("/")) {
    return baseVal;
  }

  let cut = pointer.lastIndexOf("/");
  while (cut > 0) {
    const ancestor = pointer.slice(0, cut);
    const ancPatch = dirtyOps.get(ancestor);
    if (ancPatch) {
      if (ancPatch.op === "remove") {
        return undefined;
      }
      const relative = pointer.slice(cut);
      return getByPointer(ancPatch.newValue, relative);
    }
    cut = pointer.lastIndexOf("/", cut - 1);
  }

  return baseVal;
}

export function toPatchOps(dirtyOps: DirtyOpsMap): PatchOp[] {
  const ops: PatchOp[] = [];
  for (const patch of dirtyOps.values()) {
    if (patch.op === "remove") {
      ops.push({ pointer: patch.pointer, op: "remove" });
    } else {
      ops.push({ pointer: patch.pointer, op: patch.op, value: patch.newValue });
    }
  }
  return ops;
}

export function useDirtyStore(): DirtyStore {
  const [dirtyOps, setDirtyOps] = useState<DirtyOpsMap>(() => new Map());

  const stageSet = useCallback(
    (pointer: JsonPointer, oldValue: unknown, newValue: unknown) => {
      setDirtyOps((prev) => {
        const next = new Map(prev);
        if (valuesEqual(oldValue, newValue)) {
          next.delete(pointer);
        } else {
          next.set(pointer, { pointer, op: "set", oldValue, newValue });
        }
        return next;
      });
    },
    [],
  );

  const stageRemove = useCallback((pointer: JsonPointer, oldValue: unknown) => {
    setDirtyOps((prev) => {
      const next = new Map(prev);
      next.set(pointer, { pointer, op: "remove", oldValue, newValue: undefined });
      return next;
    });
  }, []);

  const stagePush = useCallback((pointer: JsonPointer, value: unknown) => {
    setDirtyOps((prev) => {
      const next = new Map(prev);
      let key = `${pointer}/-`;
      let suffix = 1;
      while (next.has(key)) {
        key = `${pointer}/-#${suffix}`;
        suffix++;
      }
      next.set(key, { pointer, op: "push", oldValue: undefined, newValue: value });
      return next;
    });
  }, []);

  const stageBatch = useCallback((patches: readonly DirtyPatch[]): number => {
    let stagedCount = 0;
    setDirtyOps((prev) => {
      const next = new Map(prev);
      for (const patch of patches) {
        if (patch.op === "set" && valuesEqual(patch.oldValue, patch.newValue)) {
          next.delete(patch.pointer);
        } else if (patch.op === "push") {
          let key = `${patch.pointer}/-`;
          let suffix = 1;
          while (next.has(key)) {
            key = `${patch.pointer}/-#${suffix}`;
            suffix++;
          }
          next.set(key, patch);
          stagedCount++;
        } else {
          next.set(patch.pointer, patch);
          stagedCount++;
        }
      }
      return next;
    });
    return patches.filter(
      (p) => !(p.op === "set" && valuesEqual(p.oldValue, p.newValue)),
    ).length;
  }, []);

  const revertPointer = useCallback((pointer: JsonPointer) => {
    setDirtyOps((prev) => {
      if (!prev.has(pointer)) {
        return prev;
      }
      const next = new Map(prev);
      next.delete(pointer);
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    setDirtyOps(new Map());
  }, []);

  const getEffective = useCallback(
    (baseDoc: unknown, pointer: JsonPointer) =>
      getEffectiveValue(baseDoc, dirtyOps, pointer),
    [dirtyOps],
  );

  const isDirty = useCallback(
    (pointer: JsonPointer) => dirtyOps.has(pointer),
    [dirtyOps],
  );

  const ops = useMemo(() => toPatchOps(dirtyOps), [dirtyOps]);

  return {
    dirtyOps,
    count: dirtyOps.size,
    ops,
    stageSet,
    stageRemove,
    stagePush,
    stageBatch,
    revertPointer,
    clearAll,
    getEffective,
    isDirty,
  };
}
