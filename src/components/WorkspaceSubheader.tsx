import type { ReactNode } from "react";

export function WorkspaceSubheader({
  title,
  leftSlot,
  actions,
}: {
  title?: string;
  leftSlot?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex h-[44px] shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        {leftSlot ?? (
          <h2 className="truncate text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-primary)]">
            {title}
          </h2>
        )}
      </div>
      {actions ? (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
