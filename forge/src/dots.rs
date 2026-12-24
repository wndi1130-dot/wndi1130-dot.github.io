//! 밑그림을 진짜 도트로 다시 찍는다. 그림 속 격자 간격을 찾아 한 칸에 한 색만 남기고,
//! 색을 정해진 수로 줄이고, 바탕을 투명하게 비운다.

use anyhow::{Context, Result, ensure};
use image::{Rgba, RgbaImage, codecs::webp::WebPEncoder, imageops::FilterType};
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::BufWriter;
use std::path::Path;

type Rgb = [f32; 3];

const COLORS: usize = 56;
/// 바탕과 이만큼 안쪽으로 비슷하면 바탕으로 본다.
const NEAR: f32 = 9.0;
/// 절반 간격의 점수가 이 비율을 넘으면 절반이 진짜 칸이다.
const HALF_HOLDS: f32 = 0.7;
/// 화면에 낼 때 도트 하나를 몇 픽셀로 키울지. 브라우저가 줄여 보여도 각이 산다.
pub const ZOOM: u32 = 4;

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize)]
pub struct DotMeta {
    pub w: u32,
    pub h: u32,
}

struct Raw {
    w: usize,
    h: usize,
    px: Vec<Rgb>,
}

impl Raw {
    fn open(path: &Path) -> Result<Self> {
        let img = image::open(path)
            .with_context(|| format!("{}", path.display()))?
            .to_rgb8();
        let (w, h) = (img.width() as usize, img.height() as usize);
        ensure!(w > 200 && h > 200, "밑그림이 너무 작음: {w}x{h}");
        let px = img.pixels().map(|p| p.0.map(f32::from)).collect();
        Ok(Self { w, h, px })
    }
    fn at(&self, x: usize, y: usize) -> Rgb {
        self.px
            .get(y.min(self.h - 1) * self.w + x.min(self.w - 1))
            .copied()
            .unwrap_or_default()
    }
}

fn gap(a: Rgb, b: Rgb) -> f32 {
    a.iter()
        .zip(b)
        .map(|(p, q)| (p - q).abs())
        .fold(0.0, f32::max)
}

fn dist2(a: Rgb, b: Rgb) -> f32 {
    a.iter().zip(b).map(|(p, q)| (p - q) * (p - q)).sum()
}

fn median(mut v: Vec<Rgb>) -> Rgb {
    let mut out = [0.0; 3];
    for (c, slot) in out.iter_mut().enumerate() {
        v.sort_by(|a, b| a[c].total_cmp(&b[c]));
        *slot = v.get(v.len() / 2).map_or(0.0, |p| p[c]);
    }
    out
}

/// 가로(또는 세로) 이웃 사이의 색 변화량. 도트 경계에서 솟는다.
fn edges(raw: &Raw, across: bool) -> Vec<f32> {
    let (n, m) = if across {
        (raw.w, raw.h)
    } else {
        (raw.h, raw.w)
    };
    (0..n - 1)
        .map(|i| {
            (0..m)
                .step_by(3)
                .map(|j| {
                    let (a, b) = if across {
                        (raw.at(i, j), raw.at(i + 1, j))
                    } else {
                        (raw.at(j, i), raw.at(j, i + 1))
                    };
                    gap(a, b).min(60.0)
                })
                .sum()
        })
        .collect()
}

/// 도트 한 칸의 간격. 격자가 조금씩 밀리므로 짧은 토막마다 시작점을 따로 맞춘다.
/// 두 배 간격도 같은 점수를 받으니, 가장 좋은 점수에 가까운 것 중 가장 촘촘한 간격을 고른다.
fn pitch(edge: &[f32]) -> (f32, f32) {
    let mean = edge.iter().sum::<f32>() / edge.len().max(1) as f32;
    let score = |p: f32| {
        let (mut sum, mut n) = (0.0, 0.0);
        for part in edge.chunks(180) {
            let local = part.iter().sum::<f32>() / part.len() as f32;
            // 비어 있는 바탕 토막은 격자를 알려 주지 않는다
            if part.len() < 90 || local < mean * 0.4 {
                continue;
            }
            let best = (0..(p * 2.0) as usize)
                .map(|k| {
                    let hits: Vec<f32> = (0..)
                        .map(|i| (k as f32 * 0.5 + i as f32 * p).round() as usize)
                        .take_while(|x| *x < part.len())
                        .map(|x| part[x])
                        .collect();
                    hits.iter().sum::<f32>() / hits.len().max(1) as f32
                })
                .fold(0.0, f32::max);
            sum += best / local;
            n += 1.0;
        }
        if n > 0.0 { sum / n } else { 0.0 }
    };
    let tries: Vec<(f32, f32)> = (0..210)
        .map(|i| 4.0 + i as f32 * 0.05)
        .map(|p| (p, score(p)))
        .collect();
    let top = tries.iter().map(|t| t.1).fold(0.0, f32::max);
    let first = tries.iter().position(|t| t.1 >= top * 0.9).unwrap_or(0);
    // 처음 넘은 봉우리의 꼭대기까지 올라간다
    let peak = |around: usize| {
        tries[around..]
            .iter()
            .take(12)
            .copied()
            .max_by(|a, b| a.1.total_cmp(&b.1))
            .unwrap_or((6.0, 0.0))
    };
    let found = peak(first);
    // 굵은 간격은 선이 적어 점수가 부풀기 쉽다. 절반 간격도 버티면 그쪽이 진짜 칸이다.
    let half = tries
        .iter()
        .position(|t| t.0 >= found.0 / 2.0 - 0.3)
        .filter(|_| found.0 / 2.0 >= 4.0)
        .map(peak);
    if std::env::var_os("DOTS_TRACE").is_some() {
        eprintln!("간격 {found:?} 절반 {half:?}");
    }
    match half {
        Some(h) if h.1 >= found.1 * HALF_HOLDS => h,
        _ => found,
    }
}

/// 경계를 따라가며 칸의 선을 긋는다. 간격은 p에서 크게 벗어나지 못한다.
fn grid(edge: &[f32], p: f32) -> Vec<usize> {
    let mean = (edge.iter().sum::<f32>() / edge.len().max(1) as f32).max(1e-3);
    let reach = (p * 0.35).max(1.0);
    let (lo, hi) = ((p - reach).ceil() as usize, (p + reach).floor() as usize);
    let mut best: Vec<(f32, usize)> = Vec::with_capacity(edge.len());
    for (x, e) in edge.iter().enumerate() {
        let from = (lo..=hi.min(x))
            .map(|d| {
                let bend = d as f32 - p;
                (best[x - d].0 - 0.45 * bend * bend, x - d)
            })
            .max_by(|a, b| a.0.total_cmp(&b.0))
            .unwrap_or((0.0, x));
        best.push((from.0 + (e / mean).min(6.0), from.1));
    }
    let tail = edge.len().saturating_sub(hi);
    let mut x = (tail..edge.len())
        .max_by(|a, b| best[*a].0.total_cmp(&best[*b].0))
        .unwrap_or(0);
    let mut lines = vec![x];
    while best[x].1 != x {
        x = best[x].1;
        lines.push(x);
    }
    lines.reverse();
    lines
}

/// 색을 정해진 수로 줄인다. 넓게 흩어진 씨앗에서 시작하는 평균 묶기.
fn palette(px: &[Rgb], want: usize) -> Vec<Rgb> {
    let Some(first) = px.first().copied() else {
        return Vec::new();
    };
    let step = (px.len() / 9000).max(1);
    let sample: Vec<Rgb> = px.iter().step_by(step).copied().collect();
    let mut seeds = vec![first];
    let mut far: Vec<f32> = sample.iter().map(|c| dist2(*c, first)).collect();
    while seeds.len() < want {
        let Some((i, d)) = far
            .iter()
            .copied()
            .enumerate()
            .max_by(|a, b| a.1.total_cmp(&b.1))
        else {
            break;
        };
        if d < 30.0 {
            break;
        }
        let next = sample[i];
        seeds.push(next);
        for (slot, c) in far.iter_mut().zip(&sample) {
            *slot = slot.min(dist2(*c, next));
        }
    }
    for _ in 0..12 {
        let mut sum = vec![([0.0_f32; 3], 0.0_f32); seeds.len()];
        for c in &sample {
            let (acc, n) = &mut sum[closest(&seeds, *c)];
            for (a, v) in acc.iter_mut().zip(c) {
                *a += v;
            }
            *n += 1.0;
        }
        for (seed, (acc, n)) in seeds.iter_mut().zip(sum) {
            if n > 0.0 {
                *seed = acc.map(|v| v / n);
            }
        }
    }
    seeds
}

fn closest(seeds: &[Rgb], c: Rgb) -> usize {
    seeds
        .iter()
        .enumerate()
        .min_by(|a, b| dist2(*a.1, c).total_cmp(&dist2(*b.1, c)))
        .map_or(0, |(i, _)| i)
}

/// 가장자리에서 이어진 바탕색 칸만 비운다. 그림 안쪽의 어두운 칸은 남는다.
fn flood(px: &[Rgb], w: usize, h: usize, bg: Rgb) -> Vec<bool> {
    let mut empty = vec![false; px.len()];
    let mut stack: Vec<(usize, usize)> = (0..w)
        .flat_map(|x| [(x, 0), (x, h - 1)])
        .chain((0..h).flat_map(|y| [(0, y), (w - 1, y)]))
        .collect();
    while let Some((x, y)) = stack.pop() {
        let i = y * w + x;
        if empty[i] || gap(px[i], bg) > NEAR {
            continue;
        }
        empty[i] = true;
        if x > 0 {
            stack.push((x - 1, y));
        }
        if x + 1 < w {
            stack.push((x + 1, y));
        }
        if y > 0 {
            stack.push((x, y - 1));
        }
        if y + 1 < h {
            stack.push((x, y + 1));
        }
    }
    empty
}

/// 그림이 있는 범위에 조금 여백을 둔다. (왼, 위, 폭, 높이)
fn bounds(empty: &[bool], w: usize, h: usize) -> (usize, usize, usize, usize) {
    let busy = |line: &mut dyn Iterator<Item = usize>| line.filter(|i| !empty[*i]).count() > 2;
    let cols: Vec<usize> = (0..w)
        .filter(|x| busy(&mut (0..h).map(|y| y * w + x)))
        .collect();
    let rows: Vec<usize> = (0..h)
        .filter(|y| busy(&mut (0..w).map(|x| y * w + x)))
        .collect();
    match (cols.first(), cols.last(), rows.first(), rows.last()) {
        (Some(l), Some(r), Some(t), Some(b)) => (*l, *t, r - l + 1, b - t + 1),
        _ => (0, 0, w, h),
    }
}

/// 밑그림 한 장을 도트 그림으로 바꿔 저장하고 (폭, 높이, 간격, 또렷함)을 돌려준다.
pub fn stamp(src: &Path, dst: &Path) -> Result<(u32, u32, f32, f32)> {
    let raw = Raw::open(src)?;
    let (ex, ey) = (edges(&raw, true), edges(&raw, false));
    // 두 방향의 간격은 같아야 한다. 더 또렷한 쪽을 따른다.
    let (px, py) = (pitch(&ex), pitch(&ey));
    let (p, sharp) = if px.1 >= py.1 { px } else { py };
    let (cols, rows) = (grid(&ex, p), grid(&ey, p));
    ensure!(cols.len() > 40 && rows.len() > 40, "격자를 찾지 못함");
    let (w, h) = (cols.len() - 1, rows.len() - 1);
    // 칸의 가장자리는 번지므로 안쪽만 본다
    let inner = |a: usize, b: usize| {
        let cut = ((b - a) as f32 * 0.26).round() as usize;
        (a + 1 + cut)..=(b - cut).max(a + 1 + cut)
    };
    let dots: Vec<Rgb> = rows
        .windows(2)
        .flat_map(|r| cols.windows(2).map(move |c| (c, r)))
        .map(|(c, r)| {
            median(
                inner(r[0], r[1])
                    .flat_map(|y| inner(c[0], c[1]).map(move |x| (x, y)))
                    .map(|(x, y)| raw.at(x, y))
                    .collect(),
            )
        })
        .collect();
    let corner = |x: usize, y: usize| dots[y * w + x];
    let bg = median(vec![
        corner(1, 1),
        corner(w - 2, 1),
        corner(1, h - 2),
        corner(w - 2, h - 2),
        corner(w / 2, 1),
    ]);
    let empty = flood(&dots, w, h, bg);
    let (l, t, bw, bh) = bounds(&empty, w, h);
    let solid: Vec<Rgb> = dots
        .iter()
        .zip(&empty)
        .filter(|(_, e)| !**e)
        .map(|(c, _)| *c)
        .collect();
    let colors = palette(&solid, COLORS);
    let mut out = RgbaImage::new(bw as u32, bh as u32);
    for (x, y, slot) in out.enumerate_pixels_mut() {
        let i = (t + y as usize) * w + l + x as usize;
        *slot = if empty[i] {
            Rgba([0, 0, 0, 0])
        } else {
            let c = colors
                .get(closest(&colors, dots[i]))
                .copied()
                .unwrap_or_default();
            let [r, g, b] = c.map(|v| v.round().clamp(0.0, 255.0) as u8);
            Rgba([r, g, b, 255])
        };
    }
    if let Some(dir) = dst.parent() {
        fs::create_dir_all(dir)?;
    }
    out.save(dst)?;
    Ok((bw as u32, bh as u32, p, sharp))
}

/// 도트 그림을 각이 살게 키워 무손실로 쓴다.
pub fn enlarge(src: &Path, dst: &Path) -> Result<DotMeta> {
    let img = image::open(src)
        .with_context(|| format!("{}", src.display()))?
        .to_rgba8();
    let (w, h) = img.dimensions();
    let big = image::imageops::resize(&img, w * ZOOM, h * ZOOM, FilterType::Nearest);
    WebPEncoder::new_lossless(BufWriter::new(File::create(dst)?)).encode(
        big.as_raw(),
        big.width(),
        big.height(),
        image::ExtendedColorType::Rgba8,
    )?;
    Ok(DotMeta { w, h })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 간격 7에 가끔 한 픽셀씩 밀리는 경계
    fn wobbly() -> (Vec<f32>, Vec<usize>) {
        let mut edge = vec![1.0; 900];
        let (mut x, mut at) = (3, Vec::new());
        while x < edge.len() {
            edge[x] = 40.0;
            at.push(x);
            x += if at.len() % 9 == 0 { 8 } else { 7 };
        }
        (edge, at)
    }

    #[test]
    fn finds_the_pitch_not_its_double() {
        let (p, sharp) = pitch(&wobbly().0);
        assert!((p - 7.1).abs() < 0.3, "{p}");
        assert!(sharp > 1.5, "{sharp}");
    }

    #[test]
    fn follows_a_drifting_grid() {
        let (edge, at) = wobbly();
        let lines = grid(&edge, 7.1);
        let hit = at.iter().filter(|x| lines.contains(x)).count();
        assert!(hit + 2 >= at.len(), "{hit}/{}", at.len());
    }

    #[test]
    fn keeps_dark_dots_inside() {
        let (d, b) = ([10.0; 3], [200.0; 3]);
        // 5x5: 밝은 고리 안에 바탕과 같은 어두운 칸
        let px: Vec<Rgb> = (0..25)
            .map(|i| {
                let (x, y) = (i % 5, i / 5);
                if (1..4).contains(&x) && (1..4).contains(&y) && (x, y) != (2, 2) {
                    b
                } else {
                    d
                }
            })
            .collect();
        let empty = flood(&px, 5, 5, d);
        assert!(empty[0] && !empty[12]);
        assert_eq!(bounds(&empty, 5, 5), (1, 1, 3, 3));
    }

    #[test]
    fn palette_is_bounded() {
        let px: Vec<Rgb> = (0..5000).map(|i| [(i % 256) as f32, 40.0, 90.0]).collect();
        assert!(palette(&px, 12).len() <= 12);
        assert!(palette(&[], 12).is_empty());
    }
}
