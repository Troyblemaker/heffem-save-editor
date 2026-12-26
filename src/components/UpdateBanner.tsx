import { ArrowUpRight, X } from "lucide-react";
import { formatSemver } from "@/lib/updateChecker";

export function UpdateBanner({
  currentVersion,
  latestVersion,
  releaseUrl,
  onViewRelease,
  onDismiss,
}: {
  currentVersion: string;
  latestVersion: string;
  releaseUrl: string;
  onViewRelease: (url: string) => void;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-[34px] shrink-0 items-center justify-between gap-3 border-b border-l-2 border-b-[var(--border-subtle)] border-l-[var(--accent-ochre)] bg-[var(--bg-surface)] px-4 text-xs"
    >
      <div className="flex min-w-0 items-center gap-2">
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ochre)]" strokeWidth={1.6} />
        <span className="font-mono-tabular truncate text-[var(--ink-primary)]">
          Update available: {formatSemver(currentVersion)} -&gt; {formatSemver(latestVersion)}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => onViewRelease(releaseUrl)}
          className="inline-flex h-[24px] items-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-ochre)] hover:text-[var(--accent-ochre)]"
        >
          View Release
        </button>
        <button
          type="button"
          aria-label="Dismiss update notification"
          title="Dismiss"
          onClick={onDismiss}
          className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-[2px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.6} />
        </button>
      </div>
    </div>
  );
}
