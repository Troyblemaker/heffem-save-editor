import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Database, Info, RotateCcw } from "lucide-react";

export type EditorMode = "basic" | "advanced";

export function ModeToggle({
  mode,
  onChange,
}: {
  mode: EditorMode;
  onChange: (next: EditorMode) => void;
}) {
  return (
    <div
      className="inline-flex rounded border border-[#262C38] bg-[#0F1115] p-0.5 text-xs"
      role="group"
      aria-label="Field complexity mode"
    >
      <button
        type="button"
        onClick={() => onChange("basic")}
        className={`rounded-sm px-2.5 py-1 font-medium transition-colors ${
          mode === "basic"
            ? "bg-[#3B6EA5] text-[#E5E7EB]"
            : "text-[#9CA3AF] hover:text-[#E5E7EB]"
        }`}
      >
        Basic
      </button>
      <button
        type="button"
        onClick={() => onChange("advanced")}
        className={`rounded-sm px-2.5 py-1 font-medium transition-colors ${
          mode === "advanced"
            ? "bg-[#3B6EA5] text-[#E5E7EB]"
            : "text-[#9CA3AF] hover:text-[#E5E7EB]"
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
      className="inline-flex items-center gap-1 rounded border border-[#B7791F]/50 bg-[#B7791F]/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#E3B261]"
    >
      <AlertTriangle className="h-3 w-3" />
      FM27-Committed
    </span>
  );
}

export function DerivedBadge() {
  return (
    <span
      title="Historical or derived cache key."
      className="inline-flex items-center gap-1 rounded border border-[#262C38] bg-[#1D222C] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#9CA3AF]"
    >
      <Database className="h-3 w-3" />
      Log / Derived
    </span>
  );
}

export function SectionCard({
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
    <section className="rounded border border-[#262C38] bg-[#161920]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C38] px-4 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#E5E7EB]">
              {title}
            </h3>
            {badge}
          </div>
          {description ? (
            <p className="mt-0.5 text-xs text-[#9CA3AF]">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>
      <div className="p-4">{children}</div>
    </section>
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
    const width = 256;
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
      <span
        className={`truncate text-xs font-medium ${
          caution ? "text-[#E3B261]" : "text-[#E5E7EB]"
        }`}
      >
        {label}
      </span>
      {tooltip ? (
        <>
          <button
            ref={triggerRef}
            type="button"
            aria-label={`Info: ${label}`}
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
            className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[#9CA3AF]/80 transition-colors hover:text-[#E5E7EB] focus:outline-none focus:ring-1 focus:ring-[#3B6EA5] ${
              open ? "text-[#E5E7EB]" : ""
            }`}
          >
            <Info className="h-3 w-3" />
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
                    width: 256,
                  }}
                  className="z-[100] rounded border border-[#364054] bg-[#1D222C] p-2.5 text-[11px] font-normal leading-relaxed text-[#E5E7EB] shadow-xl"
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
  children,
}: {
  label: string;
  tooltip?: string;
  hint?: string;
  dirty?: boolean;
  onRevert?: () => void;
  badge?: ReactNode;
  caution?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex flex-col gap-1.5 rounded border px-3 py-2 ${
        caution
          ? "border-[#B7791F]/50 bg-[#B7791F]/8"
          : dirty
            ? "border-[#3B6EA5]/60 bg-[#3B6EA5]/10"
            : "border-[#262C38]/70 bg-[#0F1115]/60"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {dirty ? (
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#3B6EA5]"
              title="Modified (staged)"
            />
          ) : null}
          <FieldLabel label={label} tooltip={tooltip} caution={caution} />
          {badge}
        </div>
        {dirty && onRevert ? (
          <button
            type="button"
            onClick={onRevert}
            title="Revert field"
            className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[10px] text-[#9CA3AF] hover:bg-[#1D222C] hover:text-[#E5E7EB]"
          >
            <RotateCcw className="h-3 w-3" />
            Revert
          </button>
        ) : null}
      </div>
      {children}
      {hint ? <p className="text-[11px] text-[#9CA3AF]">{hint}</p> : null}
    </div>
  );
}

const inputBase =
  "w-full rounded border border-[#262C38] bg-[#0F1115] px-2.5 py-1.5 text-xs text-[#E5E7EB] focus:border-[#3B6EA5] focus:outline-none disabled:opacity-50";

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
    <div className="flex items-center gap-3">
      <input
        type="range"
        aria-label={ariaLabel}
        min={min}
        max={max}
        step={step}
        value={Number.isFinite(value) ? value : min}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1.5 flex-1 cursor-pointer accent-[#3B6EA5]"
      />
      <span className="font-mono-tabular w-16 text-right text-xs text-[#E5E7EB]">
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
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#E5E7EB]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 rounded border-[#262C38] bg-[#0F1115] accent-[#3B6EA5]"
      />
      <span>{label ?? (checked ? "Enabled" : "Off")}</span>
    </label>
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
  onChange: (pointer: string, oldVal: unknown, nextVal: number) => void;
  onRevert: (pointer: string) => void;
  isDirty: (pointer: string) => boolean;
}) {
  const keys = Object.keys(record);
  if (keys.length === 0) {
    return <p className="text-xs text-[#9CA3AF]">No entries recorded.</p>;
  }
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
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
    </div>
  );
}
