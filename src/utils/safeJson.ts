import { escapePointerSegment } from "@/utils/jsonPointer";

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE = BigInt(Number.MIN_SAFE_INTEGER);

/**
 * Lightweight scanner over raw JSON text that records exact decimal tokens for any integer
 * outside JavaScript's safe IEEE-754 integer range (`-(2^53-1)..(2^53-1)`).
 * Allows UI/Tier 3 to display exact 64-bit integers read-only without floating-point rounding.
 */
export function scanUnsafeIntegers(rawJson: string): Map<string, string> {
  const result = new Map<string, string>();
  const len = rawJson.length;
  let pos = 0;

  function skipWs(): void {
    while (pos < len) {
      const c = rawJson.charCodeAt(pos);
      if (c === 32 || c === 9 || c === 10 || c === 13) {
        pos++;
      } else {
        break;
      }
    }
  }

  function readString(): string {
    // Assumes rawJson[pos] === '"'
    pos++;
    let out = "";
    let start = pos;
    while (pos < len) {
      const ch = rawJson.charCodeAt(pos);
      if (ch === 34) {
        out += rawJson.slice(start, pos);
        pos++;
        return out;
      }
      if (ch === 92) {
        out += rawJson.slice(start, pos);
        pos++;
        if (pos >= len) break;
        const esc = rawJson[pos];
        if (esc === "u" && pos + 4 < len) {
          const hex = rawJson.slice(pos + 1, pos + 5);
          out += String.fromCharCode(parseInt(hex, 16));
          pos += 5;
        } else {
          switch (esc) {
            case '"':
              out += '"';
              break;
            case "\\":
              out += "\\";
              break;
            case "/":
              out += "/";
              break;
            case "b":
              out += "\b";
              break;
            case "f":
              out += "\f";
              break;
            case "n":
              out += "\n";
              break;
            case "r":
              out += "\r";
              break;
            case "t":
              out += "\t";
              break;
            default:
              out += esc ?? "";
          }
          pos++;
        }
        start = pos;
      } else {
        pos++;
      }
    }
    return out;
  }

  function parseValue(pointer: string): void {
    skipWs();
    if (pos >= len) return;
    const ch = rawJson[pos];
    if (ch === "{") {
      pos++;
      skipWs();
      if (rawJson[pos] === "}") {
        pos++;
        return;
      }
      while (pos < len) {
        skipWs();
        if (rawJson[pos] !== '"') break;
        const key = readString();
        skipWs();
        if (rawJson[pos] === ":") pos++;
        parseValue(`${pointer}/${escapePointerSegment(key)}`);
        skipWs();
        if (rawJson[pos] === ",") {
          pos++;
        } else if (rawJson[pos] === "}") {
          pos++;
          break;
        } else {
          break;
        }
      }
    } else if (ch === "[") {
      pos++;
      skipWs();
      if (rawJson[pos] === "]") {
        pos++;
        return;
      }
      let idx = 0;
      while (pos < len) {
        parseValue(`${pointer}/${idx}`);
        idx++;
        skipWs();
        if (rawJson[pos] === ",") {
          pos++;
        } else if (rawJson[pos] === "]") {
          pos++;
          break;
        } else {
          break;
        }
      }
    } else if (ch === '"') {
      readString();
    } else if (ch === "t") {
      pos += 4;
    } else if (ch === "f") {
      pos += 5;
    } else if (ch === "n") {
      pos += 4;
    } else {
      const start = pos;
      let isFloat = false;
      while (pos < len) {
        const c = rawJson[pos];
        if (c === "." || c === "e" || c === "E") {
          isFloat = true;
          pos++;
        } else if ((c !== undefined && c >= "0" && c <= "9") || c === "-" || c === "+") {
          pos++;
        } else {
          break;
        }
      }
      if (!isFloat && pos - start >= 16) {
        const token = rawJson.slice(start, pos);
        try {
          const big = BigInt(token);
          if (big > MAX_SAFE || big < MIN_SAFE) {
            result.set(pointer, token);
          }
        } catch {
          // Ignore malformed numeric token.
        }
      }
    }
  }

  parseValue("");
  return result;
}

export function formatValueCompact(value: unknown): string {
  if (value === undefined) return "—";
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    const s = JSON.stringify(value);
    return s.length > 96 ? `${s.slice(0, 93)}...` : s;
  } catch {
    return String(value);
  }
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function asBool(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}
