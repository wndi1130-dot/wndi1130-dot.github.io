//! 자료 모양과 검사. 틀린 자료는 굽기 전에 멈춘다.

use crate::dots::DotMeta;
use crate::shots::ImageMeta;
use anyhow::{Context, Result, bail};
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Link {
    pub label: String,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Fact {
    pub k: String,
    pub v: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Shot {
    pub src: String,
    pub alt: String,
    #[serde(default, skip_deserializing)]
    pub set: Option<ImageMeta>,
}

/// 도트 장면. 그림은 assets/scenes/<작품 id>.png, 움직임(fx)은 web/js/scene.js가 읽는다.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Scene {
    pub alt: String,
    #[serde(default)]
    pub secs: Option<f32>,
    #[serde(default)]
    pub fx: Vec<serde_json::Value>,
    #[serde(default, skip_deserializing)]
    pub set: Option<DotMeta>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Work {
    pub id: String,
    pub cat: u32,
    /// award | final | grant | platform | tool | game | film | data | research
    pub kind: String,
    pub date: String,
    #[serde(default)]
    pub since: Option<String>,
    /// 무엇인지 바로 알아듣는 쉬운 제목. 없으면 title을 그대로 쓴다.
    #[serde(default)]
    pub head: Option<String>,
    #[serde(default)]
    pub scene: Option<Scene>,
    pub title: String,
    pub en: String,
    pub one: String,
    pub emblem: String,
    pub finish: String,
    #[serde(default)]
    pub grade: Option<String>,
    #[serde(default)]
    pub grade_en: Option<String>,
    #[serde(default)]
    pub contest: Option<String>,
    #[serde(default)]
    pub host: Option<String>,
    #[serde(default)]
    pub field: Option<String>,
    #[serde(default)]
    pub problem: Option<String>,
    #[serde(default)]
    pub approach: Option<String>,
    #[serde(default)]
    pub built: Vec<String>,
    #[serde(default)]
    pub facts: Vec<Fact>,
    #[serde(default)]
    pub tech: Vec<String>,
    #[serde(default)]
    pub links: Vec<Link>,
    #[serde(default)]
    pub images: Vec<Shot>,
    #[serde(default)]
    pub video: Option<String>,
    pub state: String,
    #[serde(default)]
    pub note: Option<String>,
    /// 빌려 쓴 자료의 출처. 덧붙임 아래에 작게 적는다
    #[serde(default)]
    pub credits: Vec<Link>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Profile {
    pub name: String,
    pub name_en: String,
    pub team: String,
    pub school: String,
    pub lead: String,
    pub about: Vec<String>,
    pub url: String,
    pub base_path: String,
    pub updated: String,
    /// 첫 화면 진열장에 큰 그림으로 놓을 작업
    pub featured: Vec<String>,
    pub links: Vec<Link>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Pair {
    pub label: String,
    pub work: String,
    pub before: f64,
    pub after: f64,
    pub unit: String,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Bar {
    pub label: String,
    pub work: String,
    pub value: i64,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Share {
    pub label: String,
    pub bytes: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Bench {
    pub pairs: Vec<Pair>,
    pub tests: Vec<Bar>,
    pub langs: Vec<Share>,
    pub langs_note: String,
}

/// 개발일지 한 편. 날짜가 늦은 것부터 적는다.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Entry {
    pub id: String,
    pub date: String,
    pub title: String,
    pub tag: String,
    #[serde(default)]
    pub work: Option<String>,
    #[serde(default)]
    pub link: Option<String>,
    /// 고친 내용을 올려 두었지만 공개판에는 아직 합치지 않았으면 참
    #[serde(default)]
    pub pending: bool,
    pub body: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Fold {
    pub code: String,
    pub title: String,
    pub measured: String,
    pub decided: String,
}

/// 결과 원장의 단계별 건수. 합은 제출이 확인된 출품 수와 같아야 한다.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Entries {
    pub total: usize,
    pub award: usize,
    pub stage: usize,
    pub waiting: usize,
    pub closed: usize,
    pub as_of: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Activity {
    pub from: String,
    pub to: String,
    pub total: i64,
    pub commits: i64,
    pub pulls: i64,
    pub days: Vec<(String, i64)>,
}

pub struct Site {
    pub profile: Profile,
    pub works: Vec<Work>,
    pub bench: Bench,
    pub folded: Vec<Fold>,
    pub log: Vec<Entry>,
    pub entries: Entries,
    pub activity: Activity,
}

fn read<T: DeserializeOwned>(root: &Path, name: &str) -> Result<T> {
    let path = root.join("data").join(name);
    let text = fs::read_to_string(&path).with_context(|| format!("{}", path.display()))?;
    serde_json::from_str(&text).with_context(|| format!("{name} 모양이 다름"))
}

/// data/works/*.json을 파일 이름 순서로 이어 붙인다.
fn read_works(root: &Path) -> Result<Vec<Work>> {
    let mut names: Vec<String> = fs::read_dir(root.join("data/works"))?
        .filter_map(|e| e.ok().map(|e| e.file_name().to_string_lossy().into_owned()))
        .filter(|n| n.ends_with(".json"))
        .collect();
    names.sort();
    let mut all = Vec::new();
    for name in names {
        all.extend(read::<Vec<Work>>(root, &format!("works/{name}"))?);
    }
    Ok(all)
}

pub fn load(root: &Path) -> Result<Site> {
    Ok(Site {
        profile: read(root, "profile.json")?,
        works: read_works(root)?,
        bench: read(root, "bench.json")?,
        folded: read(root, "folded.json")?,
        log: read(root, "log.json")?,
        entries: read(root, "entries.json")?,
        activity: read(root, "activity.json")?,
    })
}

const KINDS: [&str; 9] = [
    "award", "final", "grant", "platform", "tool", "game", "film", "data", "research",
];
const FINISHES: [&str; 6] = ["glass", "pearl", "cloth", "alu", "lamp", "gold"];

const FX: [&str; 8] = [
    "glow", "dim", "rain", "motes", "leds", "run", "tint", "icon",
];

fn is_date(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() == 10
        && b.iter().enumerate().all(|(i, c)| {
            if i == 4 || i == 7 {
                *c == b'-'
            } else {
                c.is_ascii_digit()
            }
        })
}

pub fn check(site: &Site, root: &Path) -> Result<()> {
    let mut errors: Vec<String> = Vec::new();
    let mut ids = BTreeSet::new();
    let mut cats = BTreeSet::new();
    for w in &site.works {
        let mut bad = |why: &str| errors.push(format!("{}: {why}", w.id));
        if !ids.insert(w.id.as_str()) {
            bad("id가 겹침");
        }
        if !cats.insert(w.cat) {
            bad("번호가 겹침");
        }
        if !w
            .id
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
        {
            bad("id는 소문자·숫자·붙임표만");
        }
        if !KINDS.contains(&w.kind.as_str()) {
            bad("모르는 kind");
        }
        if !FINISHES.contains(&w.finish.as_str()) {
            bad("모르는 finish");
        }
        if !is_date(&w.date) || w.since.as_deref().is_some_and(|d| !is_date(d)) {
            bad("날짜 모양");
        }
        if !root
            .join("web/emblems")
            .join(format!("{}.svg", w.emblem))
            .exists()
        {
            bad("표식 파일 없음");
        }
        if (w.kind == "award" || w.kind == "final") && (w.grade.is_none() || w.contest.is_none()) {
            bad("수상·본선에는 상격과 대회명이 필요");
        }
        if w.kind == "award" && (w.head.is_none() || w.scene.is_none()) {
            bad("수상작에는 쉬운 제목과 장면이 필요");
        }
        if let Some(scene) = &w.scene {
            if scene.alt.trim().is_empty() {
                bad("장면 설명 없음");
            }
            if !root.join(format!("assets/scenes/{}.png", w.id)).exists() {
                bad("장면 그림 없음");
            }
            for f in &scene.fx {
                if !f["t"].as_str().is_some_and(|t| FX.contains(&t)) {
                    bad(&format!("모르는 움직임 {f}"));
                }
            }
        }
        if w.links
            .iter()
            .chain(&w.credits)
            .any(|l| !l.url.starts_with("https://"))
        {
            bad("https 링크가 아님");
        }
        for s in &w.images {
            if s.alt.trim().is_empty() {
                bad("그림 설명 없음");
            }
            if !root.join("assets").join(&w.id).join(&s.src).exists() {
                bad(&format!("그림 없음 {}", s.src));
            }
        }
    }
    for id in site
        .bench
        .pairs
        .iter()
        .map(|p| &p.work)
        .chain(site.bench.tests.iter().map(|b| &b.work))
    {
        if !ids.contains(id.as_str()) {
            errors.push(format!("계측이 가리키는 작업이 없음: {id}"));
        }
    }
    let mut last = "9999-99-99";
    for e in &site.log {
        let mut bad = |why: &str| errors.push(format!("일지 {}: {why}", e.id));
        if !is_date(&e.date) || e.date.as_str() > last {
            bad("날짜 모양이나 순서");
        }
        last = &e.date;
        if e.work.as_deref().is_some_and(|w| !ids.contains(w)) {
            bad("가리키는 작업이 없음");
        }
        if e.link
            .as_deref()
            .is_some_and(|l| !l.starts_with("https://"))
        {
            bad("https 링크가 아님");
        }
        if e.pending && e.link.is_none() {
            bad("합치기 전인데 링크가 없음");
        }
        if e.body.is_empty() {
            bad("본문 없음");
        }
    }
    let e = &site.entries;
    if e.award + e.stage + e.waiting + e.closed != e.total {
        errors.push(format!(
            "출품 합계가 안 맞음: {}+{}+{}+{} != {}",
            e.award, e.stage, e.waiting, e.closed, e.total
        ));
    }
    let awards = site.works.iter().filter(|w| w.kind == "award").count();
    if awards != e.award {
        errors.push(format!("수상 카드 {awards}장과 원장 {}건이 다름", e.award));
    }
    let sum: i64 = site.activity.days.iter().map(|d| d.1).sum();
    if sum != site.activity.total {
        errors.push(format!("활동 합계 {sum} != {}", site.activity.total));
    }
    if errors.is_empty() {
        return Ok(());
    }
    bail!("자료 오류 {}건\n- {}", errors.len(), errors.join("\n- "))
}

#[cfg(test)]
mod tests {
    use super::is_date;

    #[test]
    fn date_shape() {
        assert!(is_date("2026-12-19"));
        assert!(!is_date("2026-12-9"));
        assert!(!is_date("2026/12/19"));
        assert!(!is_date("가나다라"));
    }
}
