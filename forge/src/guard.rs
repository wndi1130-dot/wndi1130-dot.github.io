//! 공개하면 안 되는 글자가 섞였는지 훑는다. 구운 결과(dist)와 저장소에 함께 올라가는 원본을 모두 본다.
//!
//! 모양으로 알 수 있는 것(개인 경로, 전화번호, 메일, 키)은 코드에 있고,
//! 이름을 적는 것만으로도 새는 낱말은 저장소에 올리지 않는 `.cache/denylist.txt`에서 읽는다.

use anyhow::{Context, Result, bail};
use regex::Regex;
use std::fs;
use std::path::Path;
use unicode_normalization::UnicodeNormalization;

/// 이름, 찾을 모양. 앞뒤 글자를 함께 보아 좌표나 해시의 일부는 걸리지 않게 한다.
const SHAPES: [(&str, &str); 8] = [
    (
        "휴대전화 번호 모양",
        r"(?:^|[^0-9A-Za-z.\-])(?:\+?82[-. ]?|0)1[016789][-. ]?\d{3,4}[-. ]?\d{4}(?:[^0-9A-Za-z]|$)",
    ),
    (
        "일반전화 번호 모양",
        r"(?:^|[^0-9A-Za-z.\-])0(?:2|[3-6]\d|70)[-)] ?\d{3,4}-\d{4}(?:[^0-9]|$)",
    ),
    (
        "주민등록번호 모양",
        r"(?:^|[^0-9])\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])-[1-8]\d{6}(?:[^0-9]|$)",
    ),
    (
        "메일 주소 모양",
        r"(?i)[a-z0-9._+\-]+(?:@|%40)(?:[a-z0-9\-]+\.)+[a-z]{2,}",
    ),
    (
        "비밀 열쇠 모양",
        r"(?i)begin [a-z ]*private key|github_pat_|gh[pousr]_[a-z0-9]{16}|sk-(?:ant|proj)-|akia[0-9a-z]{16}|xox[abeprs]-|gocspx-|aiza[0-9a-z_\-]{20}|ya29\.",
    ),
    (
        "윈도우 경로",
        r"(?i)(?:^|[^a-z0-9])[a-z]:(?:\\|/)[a-z0-9_\\]",
    ),
    ("사용자 폴더", r"(?i)/(?:users|home)/[a-z0-9]|\\users\\"),
    ("개인 저장 공간", r"(?i)onedrive|appdata"),
];

/// 글꼴 라이선스 원문(-OFL.txt)은 저작자 연락처를 그대로 두어야 하고,
/// 이 파일은 걸려야 할 예시를 담고 있어서 뺀다.
fn is_text(path: &Path) -> bool {
    let name = path.to_string_lossy();
    if name.ends_with("-OFL.txt") || name.ends_with("guard.rs") {
        return false;
    }
    path.extension().is_some_and(|e| {
        [
            "html", "txt", "xml", "js", "mjs", "css", "json", "svg", "md", "rs", "toml", "yml",
        ]
        .iter()
        .any(|t| e == *t)
    })
}

/// 자모가 풀린 한글과 HTML 기호를 한 모양으로 맞춘다
fn flat(text: &str) -> String {
    text.nfc()
        .collect::<String>()
        .replace("&amp;", "&")
        .to_lowercase()
}

pub struct Guard {
    shapes: Vec<(&'static str, Regex)>,
    deny: Vec<String>,
}

impl Guard {
    fn new(words: &str) -> Result<Self> {
        let shapes = SHAPES
            .iter()
            .map(|(name, re)| Ok((*name, Regex::new(re)?)))
            .collect::<Result<_>>()?;
        let deny = words
            .lines()
            .map(str::trim)
            .filter(|l| !l.is_empty() && !l.starts_with('#'))
            .map(flat)
            .collect();
        Ok(Self { shapes, deny })
    }

    /// 낱말 목록이 없으면 멈춘다. 깃허브에는 목록을 올리지 않으므로 거기서만 알리고 넘어간다.
    pub fn load(denylist: &Path) -> Result<Self> {
        let guard = Self::new(&fs::read_to_string(denylist).unwrap_or_default())?;
        if guard.deny.is_empty() {
            if std::env::var_os("GITHUB_ACTIONS").is_none() {
                bail!(
                    "비공개 낱말 목록이 없거나 비었어요: {}. 한 줄에 하나씩 적어 주세요",
                    denylist.display()
                );
            }
            println!("::warning::비공개 낱말 목록 없이 모양만 검사했어요");
        }
        Ok(guard)
    }

    fn problems(&self, text: &str) -> Vec<String> {
        let mut found: Vec<String> = self
            .shapes
            .iter()
            .filter(|(_, re)| re.is_match(text))
            .map(|(name, _)| (*name).to_string())
            .collect();
        let text = flat(text);
        // 무슨 낱말인지는 기록에 남기지 않는다
        for (i, _) in self
            .deny
            .iter()
            .enumerate()
            .filter(|(_, w)| text.contains(*w))
        {
            found.push(format!("비공개 낱말 목록의 {}번째", i + 1));
        }
        found
    }

    /// 폴더와 파일을 훑어 걸린 것이 있으면 멈춘다. 본 파일 수를 돌려준다.
    pub fn scan(&self, root: &Path, parts: &[&str]) -> Result<usize> {
        let mut stack: Vec<_> = parts.iter().map(|p| root.join(p)).collect();
        let (mut count, mut bad) = (0, Vec::new());
        while let Some(path) = stack.pop() {
            if path.is_dir() {
                for entry in fs::read_dir(&path)? {
                    stack.push(entry?.path());
                }
            } else if is_text(&path) {
                count += 1;
                let text = fs::read_to_string(&path)
                    .with_context(|| format!("{}을 읽지 못했어요", path.display()))?;
                let name = path
                    .strip_prefix(root)
                    .unwrap_or(&path)
                    .display()
                    .to_string();
                bad.extend(
                    self.problems(&text)
                        .into_iter()
                        .map(|p| format!("{name}: {p}")),
                );
            }
        }
        if bad.is_empty() {
            return Ok(count);
        }
        bail!("공개 금지 글자 {}건\n- {}", bad.len(), bad.join("\n- "))
    }
}

#[cfg(test)]
mod tests {
    use super::Guard;
    use anyhow::Result;

    #[test]
    fn catches_private_shapes() -> Result<()> {
        let g = Guard::new("")?;
        for bad in [
            "연락 010-1234-5678",
            "01012345678",
            "010 1234 5678",
            "010.1234.5678",
            "+82-10-1234-5678",
            "063-270-1234",
            "900101-1234567",
            "me@example.com",
            "user_@gmail.com",
            "me@mail.my-corp.com",
            "me%40gmail.com",
            "-----BEGIN RSA PRIVATE KEY-----",
            "BEGIN OPENSSH PRIVATE KEY",
            "github_pat_11ABC",
            "ghs_0123456789abcdefXYZ",
            "AKIAIOSFODNN7EXAMPLE",
            "xoxb-1234",
            "GOCSPX-abc",
            "C:\\Users\\me",
            "C:/dev/tools",
            "/c/Users/me/x",
            "/home/me/x",
            "\"E:\\\\work\"",
        ] {
            assert!(!g.problems(bad).is_empty(), "놓침: {bad}");
        }
        Ok(())
    }

    #[test]
    fn matches_listed_words_in_any_spelling() -> Result<()> {
        let g = Guard::new("# 설명\n비밀이름\nA&B")?;
        assert!(!g.problems("여기 비밀이름 있음").is_empty());
        assert!(!g.problems("a&amp;b").is_empty());
        let split: String = {
            use unicode_normalization::UnicodeNormalization;
            "비밀이름".nfd().collect()
        };
        assert!(!g.problems(&split).is_empty());
        Ok(())
    }

    #[test]
    fn lets_normal_text_pass() -> Result<()> {
        let g = Guard::new("")?;
        for ok in [
            "https://www.threads.com/@wndi1130 · 2026-12-19 · pass@1",
            "@media (max-width: 600px)",
            "https://night-relay-893737404072.asia-northeast3.run.app",
            "M0.0101234567 12 010.5 20.1",
            "actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09",
        ] {
            assert!(
                g.problems(ok).is_empty(),
                "잘못 걸림: {ok} {:?}",
                g.problems(ok)
            );
        }
        Ok(())
    }
}
