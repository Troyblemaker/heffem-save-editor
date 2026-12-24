use chrono::{Datelike, NaiveDate};

/// Converts a Heffem `YYYYDDD` day-stamp integer (`year * 1000 + 1-based ordinal`) to a `NaiveDate`.
/// Accounts for leap years accurately via `NaiveDate::from_yo_opt`.
pub fn day_stamp_to_date(stamp: i64) -> Option<NaiveDate> {
    if stamp < 1001 {
        return None;
    }
    let year_i64 = stamp / 1000;
    let ordinal_i64 = stamp % 1000;
    if !(1..=366).contains(&ordinal_i64) {
        return None;
    }
    let year = i32::try_from(year_i64).ok()?;
    let ordinal = u32::try_from(ordinal_i64).ok()?;
    NaiveDate::from_yo_opt(year, ordinal)
}

/// Converts a `NaiveDate` to a Heffem `YYYYDDD` day-stamp integer.
pub fn date_to_day_stamp(date: NaiveDate) -> i64 {
    (date.year() as i64) * 1000 + (date.ordinal() as i64)
}

/// Formats a `YYYYDDD` day-stamp as `YYYY-MM-DD`.
pub fn format_day_stamp(stamp: i64) -> Option<String> {
    day_stamp_to_date(stamp).map(|d| d.format("%Y-%m-%d").to_string())
}

/// Converts `(year, 1-based month)` to a Heffem month index (`year * 12 + month`).
pub fn ym_to_month_index(year: i32, month: u32) -> Option<i64> {
    if !(1..=12).contains(&month) {
        return None;
    }
    Some((year as i64) * 12 + (month as i64))
}

/// Converts a Heffem month index (`year * 12 + month`, 1-based month) back to `(year, month)`.
/// Handles December (`month == 12`) cleanly without off-by-one year wrap.
pub fn month_index_to_ym(idx: i64) -> Option<(i32, u32)> {
    if idx < 1 {
        return None;
    }
    let zero_based = idx - 1;
    let year = i32::try_from(zero_based.div_euclid(12)).ok()?;
    let month = u32::try_from(zero_based.rem_euclid(12) + 1).ok()?;
    Some((year, month))
}

/// Formats a Heffem month index as `YYYY-MM`.
pub fn format_month_index(idx: i64) -> Option<String> {
    month_index_to_ym(idx).map(|(y, m)| format!("{y:04}-{m:02}"))
}
