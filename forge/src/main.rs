//! data/*.json 을 검사하고 정적 사이트로 굽는다.
//!
//! 사용: `cargo run --release -- build` 또는 `-- check`
//! 장면 그림: `-- dots <밑그림.png> <작품 id>` 로 assets/scenes/에 도트 그림을 남긴다.
//! 상태 기계 없음: 입력을 읽어 검사하고 파일을 쓰는 한 방향 흐름이다.

mod activity;
mod data;
mod dots;
mod graph;
mod guard;
mod shots;

use anyhow::{Context, Result, bail};
use minijinja::{Environment, Value, context, path_loader, value::Serde};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

fn root() -> PathBuf {
    let here = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    here.parent().map(Path::to_path_buf).unwrap_or(here)
}

fn main() -> Result<()> {
    let cmd = std::env::args().nth(1).unwrap_or_else(|| "build".into());
    let root = root();
    if cmd == "dots" {
        return stamp(&root);
    }
    let site = data::load(&root)?;
    data::check(&site, &root)?;
    match cmd.as_str() {
        "check" => {
            println!("자료 검사 통과: 작업 {}건", site.works.len());
            Ok(())
        }
        "build" => build(&root, &site),
        other => bail!("모르는 명령: {other} (build | check)"),
    }
}

/// 밑그림 하나를 도트 그림으로 바꾼다.
fn stamp(root: &Path) -> Result<()> {
    let mut args = std::env::args().skip(2);
    let (Some(src), Some(id)) = (args.next(), args.next()) else {
        bail!("쓰기: dots <밑그림.png> <작품 id>");
    };
    let dst = root.join("assets").join("scenes").join(format!("{id}.png"));
    let (w, h, pitch, sharp) = dots::stamp(Path::new(&src), &dst)?;
    println!("{id}: {w}x{h} 도트, 칸 {pitch:.2}픽셀, 또렷함 {sharp:.2}");
    Ok(())
}

fn copy_dir(from: &Path, to: &Path) -> Result<()> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from).with_context(|| format!("{}", from.display()))? {
        let entry = entry?;
        let dst = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_dir(&entry.path(), &dst)?;
        } else {
            fs::copy(entry.path(), &dst)?;
        }
    }
    Ok(())
}

fn load_emblems(dir: &Path) -> Result<BTreeMap<String, String>> {
    let mut map = BTreeMap::new();
    for entry in fs::read_dir(dir)? {
        let path = entry?.path();
        if path.extension().is_some_and(|e| e == "svg") {
            let name = path.file_stem().map(|s| s.to_string_lossy().into_owned());
            if let Some(name) = name {
                map.insert(name, fs::read_to_string(&path)?.trim().to_string());
            }
        }
    }
    Ok(map)
}

fn thousands(v: i64) -> String {
    let raw = v.abs().to_string();
    let mut out = String::new();
    for (i, c) in raw.chars().enumerate() {
        if i > 0 && (raw.len() - i).is_multiple_of(3) {
            out.push(',');
        }
        out.push(c);
    }
    if v < 0 { format!("-{out}") } else { out }
}

/// 틀 엔진은 `/`까지 바꿔 적는다. 주소를 글자 그대로 읽는 로봇을 위해 되돌린다.
fn plain_slash(html: &str) -> String {
    html.replace("&#x2f;", "/")
}

/// 글을 안전하게 바꾸고, 역따옴표로 싼 곳만 `<code>`로 만든다.
fn ticks(text: &str) -> String {
    let safe = text
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;");
    let parts: Vec<&str> = safe.split('`').collect();
    // 짝이 안 맞으면 글자 그대로 둔다
    if parts.len().is_multiple_of(2) {
        return safe;
    }
    parts
        .iter()
        .enumerate()
        .map(|(i, p)| match i % 2 {
            1 => format!("<code>{p}</code>"),
            _ => (*p).to_string(),
        })
        .collect()
}

/// 65381.1 -> "65,381.1", 95.0 -> "95"
fn decimal(v: f64) -> String {
    let text = format!("{}", v.abs());
    let (whole, frac) = text.split_once('.').unwrap_or((&text, ""));
    let whole = whole
        .parse::<i64>()
        .map(thousands)
        .unwrap_or_else(|_| whole.to_string());
    let sign = if v < 0.0 { "-" } else { "" };
    if frac.is_empty() {
        format!("{sign}{whole}")
    } else {
        format!("{sign}{whole}.{frac}")
    }
}

fn build(root: &Path, site: &data::Site) -> Result<()> {
    let dist = root.join("dist");
    if dist.exists() {
        fs::remove_dir_all(&dist).context("dist 비우기")?;
    }
    fs::create_dir_all(&dist)?;
    for dir in ["css", "js", "fonts"] {
        let from = root.join("web").join(dir);
        if from.exists() {
            copy_dir(&from, &dist.join(dir))?;
        }
    }
    let statics = root.join("web").join("static");
    if statics.exists() {
        copy_dir(&statics, &dist)?;
    }

    let mut works = site.works.clone();
    let cache = root.join(".cache").join("img");
    let scene_dir = dist.join("img").join("scene");
    fs::create_dir_all(&scene_dir)?;
    for work in &mut works {
        if let Some(scene) = &mut work.scene {
            let src = root.join("assets/scenes").join(format!("{}.png", work.id));
            let dst = scene_dir.join(format!("{}.webp", work.id));
            scene.set = Some(dots::enlarge(&src, &dst)?);
        }
        for (i, image) in work.images.iter_mut().enumerate() {
            let src = root.join("assets").join(&work.id).join(&image.src);
            let set = shots::render(&src, &cache, &format!("{}-{}", work.id, i + 1))?;
            let out = dist.join("img").join(&work.id);
            fs::create_dir_all(&out)?;
            for (from, name) in &set.files {
                fs::copy(from, out.join(name))?;
            }
            image.set = Some(set.meta);
        }
        if let Some(video) = &work.video {
            let out = dist.join("img").join(&work.id);
            fs::create_dir_all(&out)?;
            fs::copy(
                root.join("assets").join(&work.id).join(video),
                out.join(video),
            )
            .with_context(|| format!("{} 영상", work.id))?;
        }
    }

    let emblems = load_emblems(&root.join("web").join("emblems"))?;
    let cal = activity::calendar(&site.activity, &works, &site.profile.updated)?;

    let mut env = Environment::new();
    env.set_loader(path_loader(root.join("web").join("tpl")));
    env.set_auto_reload(false);
    env.add_filter("n", |v: i64| thousands(v));
    env.add_filter("num", decimal);
    env.add_filter("dot", |v: String| {
        v.get(5..).unwrap_or("").replace('-', ".")
    });
    env.add_filter("code", |v: String| Value::from_safe_string(ticks(&v)));
    env.add_function("emblem", move |name: String| {
        Value::from_safe_string(emblems.get(&name).cloned().unwrap_or_default())
    });

    let awards: Vec<_> = works.iter().filter(|w| w.kind == "award").collect();
    let finals: Vec<_> = works.iter().filter(|w| w.kind == "final").collect();
    let others: Vec<_> = works
        .iter()
        .filter(|w| w.kind != "award" && w.kind != "final")
        .collect();
    let featured = site
        .profile
        .featured
        .iter()
        .map(|id| {
            works
                .iter()
                .find(|w| &w.id == id && !w.images.is_empty())
                .with_context(|| format!("진열장에 둘 그림이 없음: {id}"))
        })
        .collect::<Result<Vec<_>>>()?;

    let base = context! {
        site => Serde(&site.profile),
        works => Serde(&works),
        awards => Serde(&awards),
        finals => Serde(&finals),
        others => Serde(&others),
        featured => Serde(&featured),
        bench => Serde(&site.bench),
        folded => Serde(&site.folded),
        log => Serde(&site.log),
        entries => Serde(&site.entries),
        cal => Serde(&cal),
    };

    let page = env.get_template("index.html")?.render(context! {
        up => "./", ld => Value::from_safe_string(graph::home(&site.profile)), ..base.clone()
    })?;
    fs::write(dist.join("index.html"), plain_slash(&page))?;

    let tpl = env.get_template("work.html")?;
    for (i, work) in works.iter().enumerate() {
        let prev = works.get((i + works.len() - 1) % works.len());
        let next = works.get((i + 1) % works.len());
        let html = tpl.render(context! {
            w => Serde(work), prev => Serde(&prev), next => Serde(&next), up => "../../",
            ld => Value::from_safe_string(graph::work(&site.profile, work)), ..base.clone()
        })?;
        let dir = dist.join("work").join(&work.id);
        fs::create_dir_all(&dir)?;
        fs::write(dir.join("index.html"), plain_slash(&html))?;
    }
    let page = env.get_template("log.html")?.render(context! {
        up => "../", ld => Value::from_safe_string(graph::home(&site.profile)), ..base.clone()
    })?;
    fs::create_dir_all(dist.join("log"))?;
    fs::write(dist.join("log/index.html"), plain_slash(&page))?;
    for (tpl, out) in [
        ("404.html", "404.html"),
        ("llms.txt", "llms.txt"),
        ("sitemap.xml", "sitemap.xml"),
        ("robots.txt", "robots.txt"),
    ] {
        let text = env
            .get_template(tpl)?
            .render(context! { up => site.profile.base_path.clone(), ..base.clone() })?;
        fs::write(dist.join(out), plain_slash(&text))?;
    }

    let guard = guard::Guard::load(&root.join(".cache").join("denylist.txt"))?;
    let scanned = guard.scan(&dist, &["."])?;
    // 원본도 저장소에 그대로 공개된다
    let sources = guard.scan(
        root,
        &["README.md", "data", "tools", "web", "forge/src", ".github"],
    )?;
    println!(
        "구움: 작업 {}건, 수상 {}건, 본선·1차 {}건, 글자 파일 {}개와 원본 {}개 점검",
        works.len(),
        awards.len(),
        finals.len(),
        scanned,
        sources
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{decimal, thousands, ticks};

    #[test]
    fn marks_code_and_escapes() {
        assert_eq!(ticks("a `b<c` d"), "a <code>b&lt;c</code> d");
        assert_eq!(ticks("짝 없는 ` 하나"), "짝 없는 ` 하나");
    }

    #[test]
    fn drops_empty_fraction() {
        assert_eq!(decimal(21116.0), "21,116");
        assert_eq!(decimal(65381.1), "65,381.1");
        assert_eq!(decimal(1.98), "1.98");
        assert_eq!(decimal(-0.5), "-0.5");
    }

    #[test]
    fn puts_commas() {
        assert_eq!(thousands(0), "0");
        assert_eq!(thousands(999), "999");
        assert_eq!(thousands(5606), "5,606");
        assert_eq!(thousands(1234567), "1,234,567");
        assert_eq!(thousands(-1200), "-1,200");
    }
}
