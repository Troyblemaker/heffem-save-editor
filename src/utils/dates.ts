export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Formats a Heffem `YYYYDDD` day-stamp (`year * 1000 + 1-based ordinal`) as `YYYY-MM-DD`.
 */
export function formatDayStamp(stamp: number | null | undefined): string {
  if (typeof stamp !== "number" || !Number.isInteger(stamp) || stamp < 1001) {
    return "—";
  }
  const year = Math.floor(stamp / 1000);
  const ordinal = stamp % 1000;
  const maxDay = isLeapYear(year) ? 366 : 365;
  if (ordinal < 1 || ordinal > maxDay) {
    return String(stamp);
  }
  const d = new Date(Date.UTC(year, 0, ordinal));
  const y = String(d.getUTCFullYear()).padStart(4, "0");
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Formats a Heffem month index (`year * 12 + month`, 1-based) as `YYYY-MM`.
 */
export function formatMonthIndex(idx: number | null | undefined): string {
  if (typeof idx !== "number" || !Number.isInteger(idx) || idx < 1) {
    return "—";
  }
  const zeroBased = idx - 1;
  const year = Math.floor(zeroBased / 12);
  const month = (zeroBased % 12) + 1;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}
