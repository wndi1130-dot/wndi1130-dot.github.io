//! 날짜 계산: 튜너 눈금, 하루 활동 막대, 주별 LED 기둥.

use crate::data::{Activity, Work};
use anyhow::{Context, Result};
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Debug, Serialize)]
pub struct Month {
    pub label: String,
    pub x: f64,
}

#[derive(Debug, Serialize)]
pub struct Station {
    pub id: String,
    pub x: f64,
    pub award: bool,
}

#[derive(Debug, Serialize)]
pub struct Cell {
    pub date: String,
    pub count: i64,
    /// 0(없음)에서 4(가장 많음)까지
    pub level: u8,
}

#[derive(Debug, Serialize)]
pub struct Week {
    pub start: String,
    pub sum: i64,
    pub month: Option<String>,
    pub cells: Vec<Option<Cell>>,
}

#[derive(Debug, Serialize)]
pub struct Calendar {
    pub from: String,
    pub to: String,
    pub total: i64,
    pub commits: i64,
    pub pulls: i64,
    pub active: usize,
    pub span: i64,
    /// 첫날부터 자료 기준일까지의 날수
    pub elapsed: i64,
    pub peak: i64,
    pub peak_date: String,
    /// 0..1000 x 0..100 좌표의 막대 경로
    pub path: String,
    pub months: Vec<Month>,
    pub stations: Vec<Station>,
    pub weeks: Vec<Week>,
}

/// 1970-01-01부터 센 날수 (하워드 히넌트의 달력 식)
fn days(date: &str) -> Result<i64> {
    let mut it = date.split('-').map(str::parse::<i64>);
    let mut next = || {
        it.next()
            .and_then(Result::ok)
            .with_context(|| format!("날짜 {date}"))
    };
    let (y, m, d) = (next()?, next()?, next()?);
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    Ok(era * 146_097 + doe - 719_468)
}

fn date_of(z: i64) -> String {
    let z = z + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + i64::from(m <= 2);
    format!("{y:04}-{m:02}-{d:02}")
}

fn level(count: i64, peak: i64) -> u8 {
    if count <= 0 {
        return 0;
    }
    let r = (count as f64).ln_1p() / (peak.max(1) as f64).ln_1p();
    1 + (r * 3.999).floor().clamp(0.0, 3.0) as u8
}

pub fn calendar(act: &Activity, works: &[Work], updated: &str) -> Result<Calendar> {
    let (from, to) = (days(&act.from)?, days(&act.to)?);
    let span = to - from;
    let x = |d: i64| ((d - from) as f64 / span as f64 * 100_000.0).round() / 1000.0;

    let mut by: BTreeMap<i64, i64> = BTreeMap::new();
    for (d, n) in &act.days {
        *by.entry(days(d)?).or_default() += n;
    }
    let (peak_day, peak) = by
        .iter()
        .max_by_key(|e| e.1)
        .map_or((from, 0), |(d, n)| (*d, *n));

    let mut path = String::new();
    let width = 1000.0 / (span + 1) as f64;
    for d in from..=to {
        let n = by.get(&d).copied().unwrap_or(0);
        if n > 0 {
            let h = (n as f64).ln_1p() / (peak as f64).ln_1p() * 96.0 + 4.0;
            let x0 = (d - from) as f64 * width;
            path.push_str(&format!(
                "M{x0:.2} 100V{:.1}H{:.2}V100Z",
                100.0 - h,
                x0 + width * 0.62
            ));
        }
    }

    let mut months = Vec::new();
    for d in from..=to {
        let s = date_of(d);
        if s.ends_with("-01") || d == from {
            months.push(Month {
                label: s[5..7].trim_start_matches('0').to_string(),
                x: x(d),
            });
        }
    }

    let mut stations = Vec::new();
    for w in works {
        let d = days(&w.date)?.clamp(from, to);
        stations.push(Station {
            id: w.id.clone(),
            x: x(d),
            award: w.kind == "award",
        });
    }
    stations.sort_by(|a, b| a.x.total_cmp(&b.x));

    // 월요일 시작 주. 1970-01-01은 목요일이다.
    let monday = |d: i64| d - (d + 3).rem_euclid(7);
    let mut weeks = Vec::new();
    let mut start = monday(from);
    let mut last_month = String::new();
    while start <= to {
        let mut cells = Vec::new();
        let mut sum = 0;
        for d in start..start + 7 {
            if d < from || d > to {
                cells.push(None);
                continue;
            }
            let count = by.get(&d).copied().unwrap_or(0);
            sum += count;
            cells.push(Some(Cell {
                date: date_of(d),
                count,
                level: level(count, peak),
            }));
        }
        let m = date_of(start.max(from))[5..7].to_string();
        let month = (m != last_month).then(|| m.trim_start_matches('0').to_string());
        last_month = m;
        weeks.push(Week {
            start: date_of(start),
            sum,
            month,
            cells,
        });
        start += 7;
    }

    Ok(Calendar {
        from: act.from.clone(),
        to: act.to.clone(),
        total: act.total,
        commits: act.commits,
        pulls: act.pulls,
        active: by.values().filter(|n| **n > 0).count(),
        span: span + 1,
        elapsed: days(updated)? - from + 1,
        peak,
        peak_date: date_of(peak_day),
        path,
        months,
        stations,
        weeks,
    })
}

#[cfg(test)]
mod tests {
    use super::{date_of, days, level};

    #[test]
    fn round_trips() -> anyhow::Result<()> {
        assert_eq!(days("1970-01-01")?, 0);
        assert_eq!(days("2026-12-24")? - days("2026-05-11")?, 227);
        for d in ["2026-02-28", "2026-03-01", "2024-02-29", "2026-12-31"] {
            assert_eq!(date_of(days(d)?), d);
        }
        Ok(())
    }

    #[test]
    fn levels_are_bounded() {
        assert_eq!(level(0, 742), 0);
        assert_eq!(level(742, 742), 4);
        assert!((1..=4).contains(&level(1, 742)));
    }
}
