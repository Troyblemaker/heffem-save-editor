import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ModeToggle, type EditorMode } from "@/components/ui/FormControls";

export interface RailSectionItem {
  id: string;
  label: string;
  icon: LucideIcon;
  count?: number;
}

export function LeftSectionRail({
  items,
  activeId,
  onSelect,
  ariaLabel,
  clubSelector,
  mode,
  onModeChange,
  showModeToggle = true,
  emptyMessage,
}: {
  items?: readonly RailSectionItem[];
  activeId?: string;
  onSelect?: (id: string) => void;
  ariaLabel?: string;
  clubSelector?: ReactNode;
  mode?: EditorMode;
  onModeChange?: (next: EditorMode) => void;
  showModeToggle?: boolean;
  emptyMessage?: string;
}) {
  return (
    <aside className="flex w-[196px] shrink-0 flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-rail)]">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {clubSelector ? (
          <div className="border-b border-[var(--border-subtle)] p-2.5">
            {clubSelector}
          </div>
        ) : null}

        {items && items.length > 0 && onSelect ? (
          <nav
            aria-label={ariaLabel ?? "Editor sections"}
            className="flex flex-col py-1.5"
          >
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onSelect(item.id)}
                  className={`group flex h-9 w-full items-center gap-2.5 border-l-2 px-3 text-left text-xs transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[var(--accent-ochre)] ${
                    isActive
                      ? "border-l-[var(--accent-ochre)] bg-[var(--bg-elevated)] font-medium text-[var(--ink-primary)]"
                      : "border-l-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]/50 hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <Icon
                    className={`h-[15px] w-[15px] shrink-0 transition-colors ${
                      isActive
                        ? "text-[var(--accent-ochre)]"
                        : "text-[var(--ink-muted)] group-hover:text-[var(--ink-secondary)]"
                    }`}
                    strokeWidth={1.6}
                  />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.count !== undefined ? (
                    <span
                      className={`font-mono-tabular shrink-0 text-[11px] ${
                        isActive ? "text-[var(--ink-secondary)]" : "text-[var(--ink-muted)]"
                      }`}
                    >
                      {item.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        ) : (
          <div className="p-3.5 text-[11px] leading-relaxed text-[var(--ink-muted)]">
            {emptyMessage ?? "Select a career to inspect mod sections."}
          </div>
        )}
      </div>

      {showModeToggle && mode !== undefined && onModeChange ? (
        <div className="border-t border-[var(--border-subtle)] p-2.5">
          <ModeToggle mode={mode} onChange={onModeChange} fullWidth />
        </div>
      ) : null}
    </aside>
  );
}
