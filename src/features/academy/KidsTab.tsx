import { useMemo, useRef, useState } from "react";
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
import type { EditorMode } from "@/components/ui/FormControls";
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
  rare: boolean;
  isChild: boolean;
  playerId: number;
}

const columnHelper = createColumnHelper<KidRow>();

export function KidsTab({
  baseDoc,
  clubUid,
  mode,
  onModeChange,
  dirty,
  selectedKidIndex,
  onSelectKid,
}: {
  baseDoc: unknown;
  clubUid: string;
  mode: EditorMode;
  onModeChange: (next: EditorMode) => void;
  dirty: DirtyStore;
  selectedKidIndex: number | null;
  onSelectKid: (index: number | null, label: string | null) => void;
}) {
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<string>("all");
  const [posFilter, setPosFilter] = useState<string>("all");
  const [bornFilter, setBornFilter] = useState<string>("all");
  const [rareOnly, setRareOnly] = useState(false);
  const [childOnly, setChildOnly] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "talent", desc: true },
  ]);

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
        name: `${first} ${last}`.trim() || `Kid #${index}`,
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
        rare: asBool(field("Rare"), false),
        isChild: src === -3 || (typeof lifeId === "string" && lifeId.length > 0),
        playerId: asNumber(field("PlayerId"), 0),
      };
    });
  }, [baseDoc, clubUid, dirty]);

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
      if (rareOnly && !r.rare) return false;
      if (childOnly && !r.isChild) return false;
      return true;
    });
  }, [rows, search, stateFilter, posFilter, bornFilter, rareOnly, childOnly]);

  const columns = useMemo(
    () => [
      columnHelper.accessor("name", {
        header: "Name",
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="flex items-center gap-1.5">
              <span className="truncate font-medium text-[#E5E7EB]">{info.getValue()}</span>
              {row.rare ? (
                <span className="rounded border border-[#3B6EA5]/60 bg-[#3B6EA5]/20 px-1 text-[10px] text-[#9CC2EC]">
                  Rare
                </span>
              ) : null}
              {row.isChild ? (
                <span className="rounded border border-[#2F855A]/60 bg-[#2F855A]/20 px-1 text-[10px] text-[#7AC79E]">
                  Child
                </span>
              ) : null}
              {row.playerId > 0 ? (
                <span className="rounded border border-[#B7791F]/60 bg-[#B7791F]/15 px-1 text-[10px] text-[#E3B261]">
                  FM27
                </span>
              ) : null}
            </div>
          );
        },
      }),
      columnHelper.accessor("born", {
        header: "Born",
        cell: (info) => <span className="font-mono-tabular">{info.getValue()}</span>,
      }),
      columnHelper.accessor("posLabel", {
        header: "Pos",
        cell: (info) => <span className="font-mono-tabular">{info.getValue()}</span>,
      }),
      columnHelper.accessor("roleLabel", {
        header: "Role",
        cell: (info) => <span className="truncate text-[#9CA3AF]">{info.getValue()}</span>,
      }),
      columnHelper.accessor("stateLabel", {
        header: "State",
        cell: (info) => <span>{info.getValue()}</span>,
      }),
      columnHelper.accessor("talent", {
        header: "Talent",
        cell: (info) => (
          <span className="font-mono-tabular text-[#7AC79E]">
            {info.getValue().toFixed(3)}
          </span>
        ),
      }),
      columnHelper.accessor("know", {
        header: "Know",
        cell: (info) => (
          <span className="font-mono-tabular">{Math.round(info.getValue() * 100)}%</span>
        ),
      }),
      columnHelper.accessor("det", {
        header: "Det",
        cell: (info) => <span className="font-mono-tabular">{info.getValue()}</span>,
      }),
      columnHelper.accessor("morale", {
        header: "Morale",
        cell: (info) => <span className="font-mono-tabular">{info.getValue()}</span>,
      }),
    ],
    [],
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

  return (
    <div className="flex flex-col gap-3">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded border border-[#262C38] bg-[#161920] p-2.5 text-xs">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#9CA3AF]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by kid name or role..."
            className="w-full rounded border border-[#262C38] bg-[#0F1115] py-1.5 pl-8 pr-2.5 text-xs text-[#E5E7EB] focus:border-[#3B6EA5] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by state"
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="rounded border border-[#262C38] bg-[#0F1115] px-2 py-1.5 text-xs text-[#E5E7EB]"
        >
          <option value="all">All States</option>
          {Object.entries(ACADEMY_ENUMS.kid_state.items).map(([k, v]) => (
            <option key={k} value={k}>
              {k}: {v}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by position"
          value={posFilter}
          onChange={(e) => setPosFilter(e.target.value)}
          className="rounded border border-[#262C38] bg-[#0F1115] px-2 py-1.5 text-xs text-[#E5E7EB]"
        >
          <option value="all">All Pos</option>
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
          <option value="all">All Years</option>
          {birthYears.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>

        <label className="inline-flex cursor-pointer items-center gap-1.5 px-1 text-[#E5E7EB]">
          <input
            type="checkbox"
            checked={rareOnly}
            onChange={(e) => setRareOnly(e.target.checked)}
            className="accent-[#3B6EA5]"
          />
          Rare
        </label>

        <label className="inline-flex cursor-pointer items-center gap-1.5 px-1 text-[#E5E7EB]">
          <input
            type="checkbox"
            checked={childOnly}
            onChange={(e) => setChildOnly(e.target.checked)}
            className="accent-[#3B6EA5]"
          />
          Coach&apos;s Child
        </label>

        <span className="font-mono-tabular ml-auto text-[11px] text-[#9CA3AF]">
          {filtered.length} / {rows.length} kids
        </span>
      </div>

      {/* Virtualized TanStack Table */}
      <div
        ref={scrollRef}
        className="h-[58vh] overflow-auto rounded border border-[#262C38] bg-[#161920]"
      >
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-[#262C38] bg-[#161920] text-[11px] uppercase tracking-wider text-[#9CA3AF]">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th key={header.id} className="px-3 py-2">
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      className="inline-flex items-center gap-1 hover:text-[#E5E7EB]"
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {virtualizer.getVirtualItems().length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-6 text-center text-[#9CA3AF]">
                  No kids match the current filters.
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
                  const isSelected = selectedKidIndex === row.original.index;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => {
                        onSelectKid(row.original.index, row.original.name);
                        setDrawerOpen(true);
                      }}
                      className={`h-9 cursor-pointer border-b border-[#262C38]/50 transition-colors ${
                        isSelected
                          ? "bg-[#3B6EA5]/20"
                          : "hover:bg-[#1D222C]/70"
                      }`}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="max-w-52 truncate px-3 py-1.5">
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

      {drawerOpen && selectedKidIndex !== null ? (
        <KidDrawer
          baseDoc={baseDoc}
          clubUid={clubUid}
          kidIndex={selectedKidIndex}
          mode={mode}
          onModeChange={onModeChange}
          dirty={dirty}
          onClose={() => setDrawerOpen(false)}
        />
      ) : null}
    </div>
  );
}
