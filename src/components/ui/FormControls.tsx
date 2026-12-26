import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Database, Info, RotateCcw } from "lucide-react";

export type EditorMode = "basic" | "advanced";

export function ModeToggle({
  mode,
  onChange,
  fullWidth = false,
  disabled = false,
}: {
  mode: EditorMode;
  onChange: (next: EditorMode) => void;
  fullWidth?: boolean;
  disabled?: boolean;
}) {
  return (
    <div
      className={`inline-flex rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-[11px] ${
        fullWidth ? "w-full" : ""
      } ${disabled ? "opacity-45" : ""}`}
      role="group"
      aria-label="Field complexity mode"
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange("basic")}
        className={`rounded-[2px] px-2.5 py-1 font-medium transition-colors disabled:cursor-not-allowed ${
          fullWidth ? "flex-1 text-center" : ""
        } ${
          mode === "basic"
            ? "bg-[var(--bg-elevated)] text-[var(--accent-ochre)] ring-1 ring-inset ring-[var(--accent-ochre)]/50"
            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        }`}
      >
        Basic
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange("advanced")}
        className={`rounded-[2px] px-2.5 py-1 font-medium transition-colors disabled:cursor-not-allowed ${
          fullWidth ? "flex-1 text-center" : ""
        } ${
          mode === "advanced"
            ? "bg-[var(--bg-elevated)] text-[var(--accent-ochre)] ring-1 ring-inset ring-[var(--accent-ochre)]/50"
            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        }`}
      >
        Advanced
      </button>
    </div>
  );
}

export function FmCommittedBadge({ title }: { title?: string }) {
  return (
    <span
      title={
        title ??
        "This value has already been committed into FM27 save memory. Offline edits only modify Heffem mod data."
      }
      className="inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-[var(--accent-danger)]/50 bg-[var(--accent-danger)]/12 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--accent-danger)]"
    >
      <AlertTriangle className="h-3 w-3" strokeWidth={1.6} />
      FM27-Committed
    </span>
  );
}

export function DerivedBadge() {
  return (
    <span
      title="Historical or derived cache key."
      className="inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--ink-secondary)]"
    >
      <Database className="h-3 w-3" strokeWidth={1.6} />
      Log / Derived
    </span>
  );
}

export function SectionBlock({
  title,
  description,
  badge,
  actions,
  children,
}: {
  title: string;
  description?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
              {title}
            </h3>
            {badge}
          </div>
          {description ? (
            <p className="mt-1 text-xs text-[var(--ink-muted)]">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
      <div>{children}</div>
    </section>
  );
}

export function LedgerGrid({
  columns = 2,
  className = "",
  children,
}: {
  columns?: 1 | 2 | 3 | 4;
  className?: string;
  children: ReactNode;
}) {
  const colCls =
    columns === 1
      ? "grid-cols-1"
      : columns === 3
        ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8"
        : columns === 4
          ? "grid-cols-2 sm:grid-cols-4 lg:gap-x-6"
          : "grid-cols-1 lg:grid-cols-2 lg:gap-x-10";
  return <div className={`grid ${colCls} ${className}`}>{children}</div>;
}

export function EntityFrame({
  title,
  subtitle,
  badge,
  actions,
  children,
}: {
  title?: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const hasHeader = Boolean(title || subtitle || badge || actions);
  return (
    <div className="rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {hasHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {title ? (
              <span className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                {title}
              </span>
            ) : null}
            {badge}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {subtitle ? (
              <span className="text-[11px] text-[var(--ink-secondary)]">{subtitle}</span>
            ) : null}
            {actions}
          </div>
        </div>
      ) : null}
      <div className="px-3.5 py-1.5">{children}</div>
    </div>
  );
}

export function FieldLabel({
  label,
  tooltip,
  caution,
}: {
  label: string;
  tooltip?: string;
  caution?: boolean;
}) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; above: boolean } | null>(null);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = 264;
    const margin = 8;
    let left = rect.left;
    if (left + width > window.innerWidth - margin) {
      left = Math.max(margin, rect.right - width);
    }
    if (left < margin) {
      left = margin;
    }
    const above = rect.bottom + 110 > window.innerHeight && rect.top > 120;
    const top = above ? rect.top - 6 : rect.bottom + 6;
    setCoords({ top, left, above });
  }, []);

  const show = useCallback(() => {
    updatePosition();
    setOpen(true);
  }, [updatePosition]);

  const hide = useCallback(() => {
    setOpen(false);
    setPinned(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        hide();
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      hide();
    };
    const onViewportChange = () => updatePosition();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("scroll", onViewportChange, true);
    window.addEventListener("resize", onViewportChange);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("scroll", onViewportChange, true);
      window.removeEventListener("resize", onViewportChange);
    };
  }, [open, hide, updatePosition]);

  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      {label ? (
        <span
          className={`truncate text-xs font-medium ${
            caution ? "text-[var(--accent-danger)]" : "text-[var(--ink-primary)]"
          }`}
        >
          {label}
        </span>
      ) : null}
      {tooltip ? (
        <>
          <button
            ref={triggerRef}
            type="button"
            aria-label={`Info: ${label || "field"}`}
            aria-expanded={open}
            aria-describedby={open ? tooltipId : undefined}
            onMouseEnter={show}
            onMouseLeave={() => {
              if (!pinned) setOpen(false);
            }}
            onFocus={show}
            onBlur={() => {
              if (!pinned) setOpen(false);
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (pinned) {
                hide();
              } else {
                updatePosition();
                setPinned(true);
                setOpen(true);
              }
            }}
            className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-ochre)] ${
              open ? "text-[var(--accent-ochre)]" : ""
            }`}
          >
            <Info className="h-3 w-3" strokeWidth={1.6} />
          </button>
          {open && coords
            ? createPortal(
                <div
                  ref={popoverRef}
                  id={tooltipId}
                  role="tooltip"
                  style={{
                    position: "fixed",
                    top: coords.above ? undefined : coords.top,
                    bottom: coords.above ? window.innerHeight - coords.top : undefined,
                    left: coords.left,
                    width: 264,
                  }}
                  className="z-[100] rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-[11px] font-normal leading-relaxed text-[var(--ink-primary)] shadow-xl"
                >
                  {tooltip}
                </div>,
                document.body,
              )
            : null}
        </>
      ) : null}
    </span>
  );
}

export function FieldRow({
  label,
  tooltip,
  hint,
  dirty,
  onRevert,
  badge,
  caution,
  layout = "horizontal",
  children,
}: {
  label: string;
  tooltip?: string;
  hint?: string;
  dirty?: boolean;
  onRevert?: () => void;
  badge?: ReactNode;
  caution?: boolean;
  layout?: "horizontal" | "stacked";
  children: ReactNode;
}) {
  const rowTone = dirty
    ? "border-l-[var(--accent-ochre)] bg-[var(--accent-ochre-dim)]"
    : caution
      ? "border-l-[var(--accent-danger)] bg-[var(--accent-danger)]/8"
      : "border-l-transparent";

  if (layout === "stacked") {
    return (
      <div
        className={`flex flex-col gap-1.5 border-b border-l-2 border-b-[var(--border-subtle)] py-2 pl-2.5 pr-1 ${rowTone}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <FieldLabel label={label} tooltip={tooltip} caution={caution} />
            {badge}
          </div>
          {dirty && onRevert ? (
            <button
              type="button"
              onClick={onRevert}
              title="Revert field"
              aria-label={`Revert ${label}`}
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-ochre)]"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
            </button>
          ) : null}
        </div>
        {children}
        {hint ? <p className="text-[11px] text-[var(--ink-muted)]">{hint}</p> : null}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-between gap-4 border-b border-l-2 border-b-[var(--border-subtle)] py-2 pl-2.5 pr-1 transition-colors ${rowTone}`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <FieldLabel label={label} tooltip={tooltip} caution={caution} />
          {badge}
        </div>
        {hint ? (
          <p className="truncate text-[11px] text-[var(--ink-muted)]" title={hint}>
            {hint}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center justify-end gap-1.5">
        {dirty && onRevert ? (
          <button
            type="button"
            onClick={onRevert}
            title="Revert field"
            aria-label={`Revert ${label}`}
            className="inline-flex h-[28px] w-[24px] shrink-0 items-center justify-center rounded-[2px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-ochre)]"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
          </button>
        ) : null}
        <div className="flex w-[196px] shrink-0 items-center justify-end">{children}</div>
      </div>
    </div>
  );
}

const inputBase =
  "h-[28px] w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-ochre)] focus:outline-none disabled:opacity-45";

export function NumberInput({
  value,
  onChange,
  min,
  max,
  step = 1,
  integer = true,
  disabled,
  ariaLabel,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <input
      type="number"
      aria-label={ariaLabel}
      value={Number.isFinite(value) ? value : 0}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      onChange={(e) => {
        const parsed = integer ? parseInt(e.target.value, 10) : parseFloat(e.target.value);
        if (Number.isNaN(parsed)) return;
        let clamped = parsed;
        if (min !== undefined && clamped < min) clamped = min;
        if (max !== undefined && clamped > max) clamped = max;
        onChange(clamped);
      }}
      className={`${inputBase} font-mono-tabular`}
    />
  );
}

export function SliderInput({
  value,
  onChange,
  min,
  max,
  step = 1,
  formatValue,
  ariaLabel,
}: {
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  step?: number;
  formatValue?: (v: number) => string;
  ariaLabel?: string;
}) {
  return (
    <div className="flex w-full items-center gap-2.5">
      <input
        type="range"
        aria-label={ariaLabel}
        min={min}
        max={max}
        step={step}
        value={Number.isFinite(value) ? value : min}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="tactical-slider min-w-0 flex-1"
      />
      <span className="font-mono-tabular w-11 shrink-0 text-right text-xs text-[var(--ink-primary)]">
        {formatValue ? formatValue(value) : value}
      </span>
    </div>
  );
}

export function TextInput({
  value,
  onChange,
  maxLength,
  placeholder,
  nullable = false,
  ariaLabel,
}: {
  value: string | null;
  onChange: (next: string | null) => void;
  maxLength?: number;
  placeholder?: string;
  nullable?: boolean;
  ariaLabel?: string;
}) {
  return (
    <input
      type="text"
      aria-label={ariaLabel}
      value={value ?? ""}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(e) => {
        const raw = e.target.value;
        onChange(nullable && raw === "" ? null : raw);
      }}
      className={inputBase}
    />
  );
}

export interface SelectOption<T extends string | number> {
  value: T;
  label: string;
}

export function SelectInput<T extends string | number>({
  value,
  options,
  onChange,
  numeric = false,
  ariaLabel,
}: {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (next: T) => void;
  numeric?: boolean;
  ariaLabel?: string;
}) {
  return (
    <select
      aria-label={ariaLabel}
      value={String(value)}
      onChange={(e) => {
        const next = (numeric ? Number(e.target.value) : e.target.value) as T;
        onChange(next);
      }}
      className={inputBase}
    >
      {options.map((opt) => (
        <option key={String(opt.value)} value={String(opt.value)}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

export function ToggleInput({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  const stateText = label ?? (checked ? "Enabled" : "Off");
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group inline-flex h-[28px] w-full items-center justify-end gap-2 text-xs focus:outline-none"
    >
      <span
        className={`truncate ${
          checked ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
        }`}
      >
        {stateText}
      </span>
      <span
        className={`relative inline-flex h-[18px] w-[32px] shrink-0 items-center rounded-[2px] border transition-colors group-focus-visible:ring-1 group-focus-visible:ring-[var(--accent-ochre)] ${
          checked
            ? "border-[var(--accent-ochre)] bg-[var(--accent-ochre)]"
            : "border-[var(--border-strong)] bg-[var(--bg-elevated)]"
        }`}
      >
        <span
          className={`inline-block h-[12px] w-[12px] rounded-[1px] transition-transform ${
            checked
              ? "translate-x-[16px] bg-[#0E1411]"
              : "translate-x-[2px] bg-[var(--ink-muted)]"
          }`}
        />
      </span>
    </button>
  );
}

export function RecordNumberGrid({
  record,
  baseRecord,
  basePointer,
  labels,
  formatLabel,
  tooltip,
  getTooltip,
  min,
  max,
  columns = 2,
  onChange,
  onRevert,
  isDirty,
}: {
  record: Record<string, unknown>;
  baseRecord: Record<string, unknown>;
  basePointer: string;
  labels?: Record<string, string>;
  formatLabel?: (key: string) => string;
  tooltip?: string;
  getTooltip?: (key: string) => string;
  min?: number;
  max?: number;
  columns?: 1 | 2 | 3 | 4;
  onChange: (pointer: string, oldVal: unknown, nextVal: number) => void;
  onRevert: (pointer: string) => void;
  isDirty: (pointer: string) => boolean;
}) {
  const keys = Object.keys(record);
  if (keys.length === 0) {
    return (
      <p className="border-b border-[var(--border-subtle)] py-2 text-xs text-[var(--ink-muted)]">
        No entries recorded.
      </p>
    );
  }
  return (
    <LedgerGrid columns={columns}>
      {keys.map((k) => {
        const ptr = `${basePointer}/${k.replace(/~/g, "~0").replace(/\//g, "~1")}`;
        const val = typeof record[k] === "number" ? (record[k] as number) : 0;
        const oldVal = baseRecord[k];
        const displayLabel = labels?.[k] ?? formatLabel?.(k) ?? k;
        return (
          <FieldRow
            key={k}
            label={displayLabel}
            tooltip={getTooltip ? getTooltip(k) : tooltip}
            dirty={isDirty(ptr)}
            onRevert={() => onRevert(ptr)}
          >
            <NumberInput
              value={val}
              min={min}
              max={max}
              ariaLabel={displayLabel}
              onChange={(next) => onChange(ptr, oldVal, next)}
            />
          </FieldRow>
        );
      })}
    </LedgerGrid>
  );
}
