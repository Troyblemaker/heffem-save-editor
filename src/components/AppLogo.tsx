import logoSvg from "@/assets/logo.svg";

export function AppLogo() {
  return (
    <div className="flex min-w-0 items-center gap-2.5 select-none">
      <img
        src={logoSvg}
        alt="Heffem Editor logo"
        className="h-[27px] w-[27px] shrink-0 object-contain"
      />
      <span className="truncate text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-primary)]">
        HEFFEM EDITOR
      </span>
    </div>
  );
}
