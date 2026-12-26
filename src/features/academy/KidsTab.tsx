import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowUpDown, Search } from "lucide-react";
import { ACADEMY_ENUMS, getRoleLabel } from "@/data/enums";
import { ACADEMY_FIELD_META } from "@/data/fieldMeta";
import { FieldLabel, type EditorMode } from "@/components/ui/FormControls";
import { KidDrawer } from "@/features/academy/KidDrawer";
import type { DirtyStore } from "@/state/dirtyStore";
import { buildPointer } from "@/utils/jsonPointer";
import { asArray, asBool, asNumber, asRecord, asString } from "@/utils/safeJson";

export interface KidRow {
  index: number;
  id: number;
  name: string;
  born: number;
  pos: number;
  posLabel: string;
  roleLabel: string;
  state: number;
  stateLabel: string;
  talent: number;
  know: number;
  det: number;
  morale: number;
  wonderkid: boolean;
  isChild: boolean;
  playerId: number;
}

const columnHelper = createColumnHelper<KidRow>();

const TALENT_TOOLTIP = ACADEMY_FIELD_META["Kids.Talent"]?.tooltip;
const KNOW_TOOLTIP = ACADEMY_FIELD_META["Kids.Know"]?.tooltip;

function resolveSaveYear(baseDoc: unknown, clubUid: string, dirty: DirtyStore): number {
  const gapDay = asNumber(
    dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "GapDay"])),
    0,
  );
  if (gapDay >= 1001) return Math.floor(gapDay / 1000);
  const month = asNumber(
    dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Month"])),
    0,
  );
  if (month >= 100) return Math.floor(month / 100);
  const season = asNumber(
    dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Season"])),
    0,
  );
  return season > 0 ? season - 1 : 0;
}

export function KidsTab({
  baseDoc,
  clubUid,
  mode,
  dirty,
  selectedKidIndices,
  onSelectionChange,
  activeKidIndex,
  onOpenKid,
}: {
  baseDoc: unknown;
  clubUid: string;
  mode: EditorMode;
  dirty: DirtyStore;
  selectedKidIndices: ReadonlySet<number>;
  onSelectionChange: (next: ReadonlySet<number>) => void;
  activeKidIndex: number | null;
  onOpenKid: (index: number | null) => void;
}) {
  const saveYear = useMemo(
    () => resolveSaveYear(baseDoc, clubUid, dirty),
    [baseDoc, clubUid, dirty],
  );

  const rows = useMemo<KidRow[]>(() => {
    const rawKids = asArray(dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Kids"])));
    return rawKids.map((raw, index) => {
      const k = asRecord(raw) ?? {};
      const field = (name: string) =>
        dirty.getEffective(baseDoc, buildPointer(["Clubs", clubUid, "Kids", index, name]));
      const first = asString(field("First"), asString(k["First"], ""));
      const last = asString(field("Last"), asString(k["Last"], ""));
      const pos = asNumber(field("Pos"), asNumber(k["Pos"], 0));
      const role = asNumber(field("Role"), asNumber(k["Role"], 0));
      const state = asNumber(field("State"), asNumber(k["State"], 0));
      const src = asNumber(field("Src"), asNumber(k["Src"], 0));
      const lifeId = field("LifeId");
      return {
        index,
        id: asNumber(field("Id"), index),
        name: `${first} ${last}`.trim() || `Kid #${index + 1}`,
        born: asNumber(field("Born"), 0),
        pos,
        posLabel: ACADEMY_ENUMS.positions.items[String(pos)] ?? `P${pos}`,
        roleLabel: getRoleLabel(role),
        state,
        stateLabel: ACADEMY_ENUMS.kid_state.items[String(state)] ?? String(state),
        talent: asNumber(field("Talent"), 0),
        know: asNumber(field("Know"), 0),
        det: asNumber(field("Det"), 0),
        morale: asNumber(field("Morale"), 0),
        wonderkid: asBool(field("Rare"), false),
        isChild: src === -3 || (typeof lifeId === "string" && lifeId.length > 0),
        playerId: asNumber(field("PlayerId"), 0),
      };
    });
  }, [baseDoc, clubUid, dirty]);

  const stateCounts = useMemo(() => {
    const counts = { all: rows.length, 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const r of rows) {
      if (r.state === 0 || r.state === 1 || r.state === 2 || r.state === 3 || r.state === 4) {
        counts[r.state]++;
      }
    }
    return counts;
  }, [rows]);

  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<string>(() =>
    rows.some((r) => r.state === 1) ? "1" : "all",
  );
  const [posFilter, setPosFilter] = useState<string>("all");
  const [bornFilter, setBornFilter] = useState<string>("all");
  const [wonderkidOnly, setWonderkidOnly] = useState(false);
  const [childOnly, setChildOnly] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "talent", desc: true },
  ]);

  const birthYears = useMemo(() => {
    const set = new Set<number>();
    for (const r of rows) {
      if (r.born > 0) set.add(r.born);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q && !r.name.toLowerCase().includes(q) && !r.roleLabel.toLowerCase().includes(q)) {
        return false;
      }
      if (stateFilter !== "all" && r.state !== Number(stateFilter)) return false;
      if (posFilter !== "all" && r.pos !== Number(posFilter)) return false;
      if (bornFilter !== "all" && r.born !== Number(bornFilter)) return false;
      if (wonderkidOnly && !r.wonderkid) return false;
      if (childOnly && !r.isChild) return false;
      return true;
    });
  }, [rows, search, stateFilter, posFilter, bornFilter, wonderkidOnly, childOnly]);

  const filteredIndices = useMemo(() => filtered.map((r) => r.index), [filtered]);
  const selectedInFilterCount = useMemo(() => {
    let count = 0;
    for (const idx of filteredIndices) {
      if (selectedKidIndices.has(idx)) count++;
    }
    return count;
  }, [filteredIndices, selectedKidIndices]);

  const allFilteredSelected =
    filteredIndices.length > 0 && selectedInFilterCount === filteredIndices.length;
  const someFilteredSelected = selectedInFilterCount > 0 && !allFilteredSelected;

  const selectAllRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someFilteredSelected;
    }
  }, [someFilteredSelected]);

  const toggleSelectAllFiltered = useCallback(() => {
    const next = new Set(selectedKidIndices);
    if (allFilteredSelected) {
      for (const idx of filteredIndices) next.delete(idx);
    } else {
      for (const idx of filteredIndices) next.add(idx);
    }
    onSelectionChange(next);
  }, [selectedKidIndices, allFilteredSelected, filteredIndices, onSelectionChange]);

  const toggleSelectOne = useCallback(
    (idx: number) => {
      const next = new Set(selectedKidIndices);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      onSelectionChange(next);
    },
    [selectedKidIndices, onSelectionChange],
  );

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "select",
        enableSorting: false,
        header: () => (
          <input
            ref={selectAllRef}
            type="checkbox"
            checked={allFilteredSelected}
            onChange={toggleSelectAllFiltered}
            disabled={filteredIndices.length === 0}
            aria-label="Select all filtered players"
            className="h-3.5 w-3.5 cursor-pointer accent-[#3B6EA5] disabled:cursor-not-allowed disabled:opacity-40"
          />
        ),
        cell: (info) => {
          const row = info.row.original;
          return (
            <input
              type="checkbox"
              checked={selectedKidIndices.has(row.index)}
              onChange={() => toggleSelectOne(row.index)}
              aria-label={`Select ${row.name}`}
              className="h-3.5 w-3.5 cursor-pointer accent-[#3B6EA5]"
            />
          );
        },
      }),
      columnHelper.accessor("name", {
        header: () => "Name",
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenKid(row.index)}
                className="truncate text-left font-medium text-[#E5E7EB] hover:text-[#9CC2EC] hover:underline focus:text-[#9CC2EC] focus:underline focus:outline-none"
              >
                {info.getValue()}
              </button>
              {row.wonderkid ? (
                <span className="shrink-0 rounded border border-[#3B6EA5]/60 bg-[#3B6EA5]/20 px-1 text-[10px] text-[#9CC2EC]">
                  Wonderkid
                </span>
              ) : null}
              {row.isChild ? (
                <span className="shrink-0 rounded border border-[#2F855A]/60 bg-[#2F855A]/20 px-1 text-[10px] text-[#7AC79E]">
                  Child
                </span>
              ) : null}
              {row.playerId > 0 ? (
                <span className="shrink-0 rounded border border-[#B7791F]/60 bg-[#B7791F]/15 px-1 text-[10px] text-[#E3B261]">
                  FM27
                </span>
              ) : null}
            </div>
          );
        },
      }),
      columnHelper.accessor("born", {
        header: () => "Born (Age)",
        cell: (info) => {
          const born = info.getValue();
          if (born <= 0) return <span className="font-mono-tabular text-[#9CA3AF]">—</span>;
          const age = saveYear > 0 ? saveYear - born : null;
          return (
            <span className="font-mono-tabular">
              {age !== null && age >= 0 ? `${born} (${age})` : born}
            </span>
          );
        },
      }),
      columnHelper.accessor("posLabel", {
        header: () => "Position",
        cell: (info) => <span className="font-mono-tabular">{info.getValue()}</span>,
      }),
      columnHelper.accessor("roleLabel", {
        header: () => "Role",
        cell: (info) => <span className="truncate text-[#9CA3AF]">{info.getValue()}</span>,
      }),
      columnHelper.accessor("stateLabel", {
        header: () => "Status",
        cell: (info) => <span>{info.getValue()}</span>,
      }),
      columnHelper.accessor("talent", {
        header: () => "Talent",
        cell: (info) => (
          <span className="font-mono-tabular text-[#7AC79E]">
            {info.getValue().toFixed(3)}
          </span>
        ),
      }),
      columnHelper.accessor("know", {
        header: () => "Knowledge",
        cell: (info) => (
          <span className="font-mono-tabular">{Math.round(info.getValue() * 100)}%</span>
        ),
      }),
      columnHelper.accessor("det", {
        header: () => "Determination",
        cell: (info) => <span className="font-mono-tabular">{info.getValue()}</span>,
      }),
      columnHelper.accessor("morale", {
        header: () => "Morale",
        cell: (info) => <span className="font-mono-tabular">{info.getValue()}</span>,
      }),
    ],
    [
      saveYear,
      allFilteredSelected,
      filteredIndices.length,
      toggleSelectAllFiltered,
      selectedKidIndices,
      toggleSelectOne,
      onOpenKid,
    ],
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const tableRows = table.getRowModel().rows;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const virtualizer = useVirtualizer({
    count: tableRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 36,
    overscan: 12,
  });

  if (activeKidIndex !== null) {
    return (
      <KidDrawer
        baseDoc={baseDoc}
        clubUid={clubUid}
        kidIndex={activeKidIndex}
        saveYear={saveYear}
        mode={mode}
        dirty={dirty}
        onClose={() => onOpenKid(null)}
      />
    );
  }

  const statusPills: { value: string; label: string; count: number }[] = [
    { value: "all", label: "All", count: stateCounts.all },
    { value: "1", label: "Academy", count: stateCounts[1] },
    { value: "0", label: "Scouted", count: stateCounts[0] },
    { value: "3", label: "Promoted", count: stateCounts[3] },
    { value: "2", label: "Left", count: stateCounts[2] },
    ...(stateCounts[4] > 0
      ? [{ value: "4", label: "Refused", count: stateCounts[4] }]
      : []),
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* Quick Status Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter by academy status"
        >
          {statusPills.map((pill) => {
            const active = stateFilter === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                aria-pressed={active}
                onClick={() => setStateFilter(pill.value)}
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#3B6EA5] bg-[#3B6EA5]/20 text-[#E5E7EB]"
                    : "border-[#262C38] bg-[#161920] text-[#9CA3AF] hover:border-[#364054] hover:text-[#E5E7EB]"
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`font-mono-tabular text-[11px] ${
                    active ? "text-[#9CC2EC]" : "text-[#9CA3AF]/75"
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedKidIndices.size > 0 ? (
            <div className="inline-flex items-center gap-2 rounded border border-[#3B6EA5]/60 bg-[#3B6EA5]/15 px-2.5 py-1 text-[11px]">
              <span className="font-mono-tabular font-medium text-[#E5E7EB]">
                {selectedKidIndices.size} selected
              </span>
              <button
                type="button"
                onClick={() => onSelectionChange(new Set())}
                className="text-[#9CC2EC] hover:text-[#E5E7EB] hover:underline"
              >
                Clear
              </button>
            </div>
          ) : null}
          <span className="font-mono-tabular text-[11px] text-[#9CA3AF]">
            Showing {filtered.length} of {rows.length} players
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded border border-[#262C38] bg-[#161920] p-2.5 text-xs">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#9CA3AF]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by player name or role..."
            className="w-full rounded border border-[#262C38] bg-[#0F1115] py-1.5 pl-8 pr-2.5 text-xs text-[#E5E7EB] focus:border-[#3B6EA5] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by position"
          value={posFilter}
          onChange={(e) => setPosFilter(e.target.value)}
          className="rounded border border-[#262C38] bg-[#0F1115] px-2 py-1.5 text-xs text-[#E5E7EB]"
        >
          <option value="all">All Positions</option>
          {Object.entries(ACADEMY_ENUMS.positions.items).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by birth year"
          value={bornFilter}
          onChange={(e) => setBornFilter(e.target.value)}
          className="font-mono-tabular rounded border border-[#262C38] bg-[#0F1115] px-2 py-1.5 text-xs text-[#E5E7EB]"
        >
          <option value="all">All Birth Years</option>
          {birthYears.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>

        <label className="inline-flex cursor-pointer items-center gap-1.5 px-1 text-[#E5E7EB]">
          <input
            type="checkbox"
            checked={wonderkidOnly}
            onChange={(e) => setWonderkidOnly(e.target.checked)}
            className="accent-[#3B6EA5]"
          />
          Wonderkid
        </label>

        <label className="inline-flex cursor-pointer items-center gap-1.5 px-1 text-[#E5E7EB]">
          <input
            type="checkbox"
            checked={childOnly}
            onChange={(e) => setChildOnly(e.target.checked)}
            className="accent-[#3B6EA5]"
          />
          Manager&apos;s Child
        </label>
      </div>

      {/* Virtualized TanStack Table */}
      <div
        ref={scrollRef}
        className="h-[56vh] overflow-auto rounded border border-[#262C38] bg-[#161920]"
      >
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-[#262C38] bg-[#161920] text-[11px] uppercase tracking-wider text-[#9CA3AF]">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const isSelect = header.id === "select";
                  const colTooltip =
                    header.id === "talent"
                      ? TALENT_TOOLTIP
                      : header.id === "know"
                        ? KNOW_TOOLTIP
                        : undefined;
                  return (
                    <th key={header.id} className={isSelect ? "w-10 px-3 py-2" : "px-3 py-2"}>
                      {header.column.getCanSort() ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1 hover:text-[#E5E7EB]"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            <ArrowUpDown className="h-3 w-3 opacity-60" />
                          </button>
                          {colTooltip ? (
                            <span
                              className="inline-flex items-center"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <FieldLabel label="" tooltip={colTooltip} />
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <div className="flex items-center">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {virtualizer.getVirtualItems().length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-6 text-center text-[#9CA3AF]">
                  No players match the current filters.
                </td>
              </tr>
            ) : (
              <>
                {virtualizer.getVirtualItems()[0]!.start > 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length}
                      style={{ height: virtualizer.getVirtualItems()[0]!.start }}
                    />
                  </tr>
                ) : null}
                {virtualizer.getVirtualItems().map((vRow) => {
                  const row = tableRows[vRow.index]!;
                  const isSelected = selectedKidIndices.has(row.original.index);
                  return (
                    <tr
                      key={row.id}
                      className={`h-9 border-b border-[#262C38]/50 transition-colors ${
                        isSelected ? "bg-[#3B6EA5]/15" : "hover:bg-[#1D222C]/50"
                      }`}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td
                          key={cell.id}
                          className={
                            cell.column.id === "select"
                              ? "w-10 px-3 py-1.5"
                              : "max-w-52 truncate px-3 py-1.5"
                          }
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  );
                })}
                {(() => {
                  const lastItem = virtualizer.getVirtualItems().at(-1);
                  const bottomPad = lastItem
                    ? virtualizer.getTotalSize() - lastItem.end
                    : 0;
                  return bottomPad > 0 ? (
                    <tr>
                      <td colSpan={columns.length} style={{ height: bottomPad }} />
                    </tr>
                  ) : null;
                })()}
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
