import { getVersion } from "@tauri-apps/api/app";
import packageJson from "../../package.json";
import { isTauriRuntime } from "@/api/tauri";

export const GITHUB_REPO = "Troyblemaker/heffem-save-editor";
export const RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;
export const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const FALLBACK_APP_VERSION: string = packageJson.version;

export async function getAppVersion(): Promise<string> {
  if (!isTauriRuntime()) {
    return FALLBACK_APP_VERSION;
  }
  try {
    const version = await getVersion();
    const trimmed = version.trim();
    return trimmed.length > 0 ? trimmed : FALLBACK_APP_VERSION;
  } catch {
    return FALLBACK_APP_VERSION;
  }
}
