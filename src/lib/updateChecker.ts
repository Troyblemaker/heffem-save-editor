import { LATEST_RELEASE_API, RELEASES_URL } from "@/config/release";
import {
  compareSemver,
  formatSemver,
  isNewerVersion,
  normalizeSemver,
  parseSemver,
  shouldShowUpdateBanner,
} from "./semver";

export {
  compareSemver,
  formatSemver,
  isNewerVersion,
  parseSemver,
  shouldShowUpdateBanner,
};

export const UPDATE_CHECK_ON_STARTUP_KEY = "heffem.updateCheckOnStartup";
export const DISMISSED_UPDATE_VERSION_KEY = "heffem.dismissedUpdateVersion";

export interface ReleaseInfo {
  version: string;
  tagName: string;
  htmlUrl: string;
}

export type UpdateCheckResult =
  | {
      status: "update_available";
      currentVersion: string;
      release: ReleaseInfo;
    }
  | {
      status: "up_to_date";
      currentVersion: string;
      latestVersion: string;
    }
  | {
      status: "error";
      currentVersion: string;
      reason: "offline" | "timeout" | "rate_limited" | "invalid_response";
    };

export function getUpdateCheckOnStartup(): boolean {
  try {
    return window.localStorage.getItem(UPDATE_CHECK_ON_STARTUP_KEY) !== "false";
  } catch {
    return true;
  }
}

export function setUpdateCheckOnStartup(enabled: boolean): void {
  try {
    window.localStorage.setItem(UPDATE_CHECK_ON_STARTUP_KEY, String(enabled));
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function getDismissedUpdateVersion(): string | null {
  try {
    const raw = window.localStorage.getItem(DISMISSED_UPDATE_VERSION_KEY);
    return raw ? normalizeSemver(raw) : null;
  } catch {
    return null;
  }
}

export function setDismissedUpdateVersion(version: string | null): void {
  try {
    if (version === null) {
      window.localStorage.removeItem(DISMISSED_UPDATE_VERSION_KEY);
      return;
    }
    const normalized = normalizeSemver(version);
    if (normalized) {
      window.localStorage.setItem(DISMISSED_UPDATE_VERSION_KEY, normalized);
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

function resolveSafeReleaseUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== "string") {
    return RELEASES_URL;
  }
  const trimmed = rawUrl.trim();
  if (trimmed === RELEASES_URL || trimmed.startsWith(`${RELEASES_URL}/`)) {
    return trimmed;
  }
  return RELEASES_URL;
}

export async function checkForUpdates(
  currentVersion: string,
  options?: { timeoutMs?: number },
): Promise<UpdateCheckResult> {
  const timeoutMs = options?.timeoutMs ?? 5000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(LATEST_RELEASE_API, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
      },
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal,
    });

    if (response.status === 404) {
      return {
        status: "up_to_date",
        currentVersion,
        latestVersion: currentVersion,
      };
    }

    if (response.status === 403 || response.status === 429) {
      return {
        status: "error",
        currentVersion,
        reason: "rate_limited",
      };
    }

    if (!response.ok) {
      return {
        status: "error",
        currentVersion,
        reason: "offline",
      };
    }

    const payload: unknown = await response.json();
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return {
        status: "error",
        currentVersion,
        reason: "invalid_response",
      };
    }

    const data = payload as Record<string, unknown>;
    if (data.draft === true || data.prerelease === true) {
      return {
        status: "up_to_date",
        currentVersion,
        latestVersion: currentVersion,
      };
    }

    const rawTag = typeof data.tag_name === "string" ? data.tag_name : "";
    const latestVersion = normalizeSemver(rawTag);
    if (!latestVersion) {
      return {
        status: "error",
        currentVersion,
        reason: "invalid_response",
      };
    }

    if (isNewerVersion(currentVersion, latestVersion)) {
      return {
        status: "update_available",
        currentVersion,
        release: {
          version: latestVersion,
          tagName: formatSemver(latestVersion),
          htmlUrl: resolveSafeReleaseUrl(data.html_url),
        },
      };
    }

    return {
      status: "up_to_date",
      currentVersion,
      latestVersion,
    };
  } catch (err) {
    const isAbort =
      err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
    return {
      status: "error",
      currentVersion,
      reason: isAbort ? "timeout" : "offline",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function formatManualUpdateStatus(result: UpdateCheckResult): string {
  switch (result.status) {
    case "up_to_date":
      return `Up to date (${formatSemver(result.currentVersion)})`;
    case "update_available":
      return `Update available: ${formatSemver(result.release.version)}`;
    case "error":
      if (result.reason === "rate_limited") {
        return "GitHub API rate-limited (try again later)";
      }
      return "Could not reach GitHub (offline)";
  }
}
