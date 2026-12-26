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
            className="h-3.5 w-3.5 cursor-pointer accent-[#CFA349] disabled:cursor-not-allowed disabled:opacity-40"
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
              className="h-3.5 w-3.5 cursor-pointer accent-[#CFA349]"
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
                className="truncate text-left font-medium text-[var(--ink-primary)] hover:text-[var(--accent-ochre)] hover:underline focus:text-[var(--accent-ochre)] focus:underline focus:outline-none"
              >
                {info.getValue()}
              </button>
              {row.wonderkid ? (
                <span className="shrink-0 rounded-[2px] border border-[var(--accent-ochre)]/55 bg-[var(--accent-ochre-dim)] px-1 text-[10px] font-medium text-[var(--accent-ochre)]">
                  Wonderkid
                </span>
              ) : null}
              {row.isChild ? (
                <span className="shrink-0 rounded-[2px] border border-[var(--accent-turf)]/50 bg-[var(--accent-turf)]/12 px-1 text-[10px] font-medium text-[var(--accent-turf)]">
                  Child
                </span>
              ) : null}
              {row.playerId > 0 ? (
                <span className="shrink-0 rounded-[2px] border border-[var(--accent-danger)]/50 bg-[var(--accent-danger)]/12 px-1 text-[10px] font-medium text-[var(--accent-danger)]">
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
          if (born <= 0) {
            return <span className="font-mono-tabular text-[var(--ink-muted)]">—</span>;
          }
          const age = saveYear > 0 ? saveYear - born : null;
          return (
            <span className="font-mono-tabular text-[var(--ink-primary)]">
              {age !== null && age >= 0 ? `${born} (${age})` : born}
            </span>
          );
        },
      }),
      columnHelper.accessor("posLabel", {
        header: () => "Position",
        cell: (info) => (
          <span className="font-mono-tabular text-[var(--ink-primary)]">{info.getValue()}</span>
        ),
      }),
      columnHelper.accessor("roleLabel", {
        header: () => "Role",
        cell: (info) => (
          <span className="truncate text-[var(--ink-secondary)]">{info.getValue()}</span>
        ),
      }),
      columnHelper.accessor("stateLabel", {
        header: () => "Status",
        cell: (info) => (
          <span className="text-[var(--ink-secondary)]">{info.getValue()}</span>
        ),
      }),
      columnHelper.accessor("talent", {
        header: () => "Talent",
        cell: (info) => (
          <span className="font-mono-tabular text-[var(--accent-turf)]">
            {info.getValue().toFixed(3)}
          </span>
        ),
      }),
      columnHelper.accessor("know", {
        header: () => "Knowledge",
        cell: (info) => (
          <span className="font-mono-tabular text-[var(--ink-primary)]">
            {Math.round(info.getValue() * 100)}%
          </span>
        ),
      }),
      columnHelper.accessor("det", {
        header: () => "Determination",
        cell: (info) => (
          <span className="font-mono-tabular text-[var(--ink-primary)]">{info.getValue()}</span>
        ),
      }),
      columnHelper.accessor("morale", {
        header: () => "Morale",
        cell: (info) => (
          <span className="font-mono-tabular text-[var(--ink-primary)]">{info.getValue()}</span>
        ),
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
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-canvas)]">
      {/* Status Filter Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-2">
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
                className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-[var(--accent-ochre)] bg-[var(--accent-ochre-dim)] text-[var(--ink-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`font-mono-tabular text-[11px] ${
                    active ? "text-[var(--accent-ochre)]" : "text-[var(--ink-muted)]"
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedKidIndices.size > 0 ? (
            <div className="inline-flex items-center gap-2 rounded-[2px] border border-[var(--accent-ochre)]/50 bg-[var(--accent-ochre-dim)] px-2 py-0.5 text-[11px]">
              <span className="font-mono-tabular font-medium text-[var(--ink-primary)]">
                {selectedKidIndices.size} selected
              </span>
              <button
                type="button"
                onClick={() => onSelectionChange(new Set())}
                className="text-[var(--accent-ochre)] hover:underline"
              >
                Clear
              </button>
            </div>
          ) : null}
          <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
            Showing {filtered.length} of {rows.length} players
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-rail)]/60 px-5 py-2 text-xs">
        <div className="relative min-w-48 flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-[7px] h-3.5 w-3.5 text-[var(--ink-muted)]"
            strokeWidth={1.6}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by player name or role..."
            className="h-[28px] w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-8 pr-2.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-ochre)] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by position"
          value={posFilter}
          onChange={(e) => setPosFilter(e.target.value)}
          className="h-[28px] rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-ochre)] focus:outline-none"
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
          className="font-mono-tabular h-[28px] rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-ochre)] focus:outline-none"
        >
          <option value="all">All Birth Years</option>
          {birthYears.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>

        <label className="inline-flex h-[28px] cursor-pointer items-center gap-1.5 px-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
          <input
            type="checkbox"
            checked={wonderkidOnly}
            onChange={(e) => setWonderkidOnly(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#CFA349]"
          />
          Wonderkid
        </label>

        <label className="inline-flex h-[28px] cursor-pointer items-center gap-1.5 px-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
          <input
            type="checkbox"
            checked={childOnly}
            onChange={(e) => setChildOnly(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#CFA349]"
          />
          Manager&apos;s Child
        </label>
      </div>

      {/* Full-Bleed Virtualized TanStack Table */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-auto bg-[var(--bg-canvas)]"
      >
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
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
                    <th key={header.id} className={isSelect ? "w-10 px-4 py-2" : "px-3 py-2"}>
                      {header.column.getCanSort() ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1 transition-colors hover:text-[var(--ink-primary)]"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            <ArrowUpDown className="h-3 w-3 opacity-60" strokeWidth={1.6} />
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
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-[var(--ink-muted)]"
                >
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
                      className={`h-9 border-b border-[var(--border-subtle)] transition-colors ${
                        isSelected
                          ? "bg-[var(--accent-ochre-dim)] shadow-[inset_2px_0_0_var(--accent-ochre)]"
                          : "hover:bg-[var(--bg-surface)]"
                      }`}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td
                          key={cell.id}
                          className={
                            cell.column.id === "select"
                              ? "w-10 px-4 py-1.5"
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
