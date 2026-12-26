export interface Semver {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
}

const STRICT_SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function parseSemver(input: string): Semver | null {
  const trimmed = input.trim();
  const withoutPrefix =
    trimmed.startsWith("v") || trimmed.startsWith("V") ? trimmed.slice(1) : trimmed;
  const match = STRICT_SEMVER_RE.exec(withoutPrefix);
  if (!match) {
    return null;
  }
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (!Number.isSafeInteger(major) || !Number.isSafeInteger(minor) || !Number.isSafeInteger(patch)) {
    return null;
  }
  return { major, minor, patch };
}

export function normalizeSemver(input: string): string | null {
  const parsed = parseSemver(input);
  if (!parsed) {
    return null;
  }
  return `${parsed.major}.${parsed.minor}.${parsed.patch}`;
}

export function formatSemver(input: string): string {
  const normalized = normalizeSemver(input);
  if (normalized) {
    return `v${normalized}`;
  }
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return "";
  }
  return trimmed.startsWith("v") || trimmed.startsWith("V") ? trimmed : `v${trimmed}`;
}

export function compareSemver(a: Semver, b: Semver): -1 | 0 | 1 {
  if (a.major !== b.major) {
    return a.major < b.major ? -1 : 1;
  }
  if (a.minor !== b.minor) {
    return a.minor < b.minor ? -1 : 1;
  }
  if (a.patch !== b.patch) {
    return a.patch < b.patch ? -1 : 1;
  }
  return 0;
}

export function isNewerVersion(currentVersion: string, candidateVersion: string): boolean {
  const current = parseSemver(currentVersion);
  const candidate = parseSemver(candidateVersion);
  if (!current || !candidate) {
    return false;
  }
  return compareSemver(candidate, current) > 0;
}

export function shouldShowUpdateBanner(
  latestVersion: string,
  dismissedVersion: string | null,
): boolean {
  if (!parseSemver(latestVersion)) {
    return false;
  }
  if (dismissedVersion === null || !parseSemver(dismissedVersion)) {
    return true;
  }
  return isNewerVersion(dismissedVersion, latestVersion);
}
