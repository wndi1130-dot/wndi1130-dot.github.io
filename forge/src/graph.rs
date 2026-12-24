//! 검색 엔진이 읽는 구조화 자료(JSON-LD). 화면에 적힌 사실만 옮긴다.

use crate::data::{Profile, Work};
use serde_json::{Value, json};

/// `<script>` 안에 넣어도 태그가 닫히지 않게 `<`를 바꿔 적는다.
fn embed(value: &Value) -> String {
    value.to_string().replace('<', "\\u003c")
}

fn person(p: &Profile) -> Value {
    json!({
        "@type": "Person",
        "@id": format!("{}#me", p.url),
        "name": p.name,
        "alternateName": [p.name_en, p.team],
        "url": p.url,
        "sameAs": p.links.iter().map(|l| &l.url).collect::<Vec<_>>(),
    })
}

fn website(p: &Profile) -> Value {
    json!({
        "@type": "WebSite",
        "@id": format!("{}#site", p.url),
        "url": p.url,
        "name": format!("{} · {}", p.name, p.team),
        "inLanguage": "ko",
        "author": { "@id": format!("{}#me", p.url) },
    })
}

pub fn home(p: &Profile) -> String {
    embed(&json!({ "@context": "https://schema.org", "@graph": [person(p), website(p)] }))
}

pub fn work(p: &Profile, w: &Work) -> String {
    let url = format!("{}work/{}/", p.url, w.id);
    let mut item = json!({
        "@type": "CreativeWork",
        "@id": format!("{url}#work"),
        "url": url,
        "name": w.title,
        "description": w.one,
        "inLanguage": "ko",
        "dateModified": w.date,
        "author": { "@id": format!("{}#me", p.url) },
        "isPartOf": { "@id": format!("{}#site", p.url) },
    });
    if let Some(fields) = item.as_object_mut() {
        if let (Some(grade), Some(contest)) = (&w.grade, &w.contest)
            && w.kind == "award"
        {
            fields.insert("award".into(), json!(format!("{contest} {grade}")));
        }
        if !w.links.is_empty() {
            fields.insert(
                "sameAs".into(),
                json!(w.links.iter().map(|l| &l.url).collect::<Vec<_>>()),
            );
        }
        if let Some(set) = w.images.first().and_then(|s| s.set.as_ref()) {
            fields.insert(
                "image".into(),
                json!(format!("{}img/{}/{}", p.url, w.id, set.lg)),
            );
        }
    }
    embed(&json!({ "@context": "https://schema.org", "@graph": [person(p), website(p), item] }))
}

#[cfg(test)]
mod tests {
    use super::embed;
    use serde_json::json;

    #[test]
    fn cannot_close_the_script_tag() {
        let out = embed(&json!({ "name": "</script><b>" }));
        assert!(!out.contains('<'));
        assert_eq!(
            serde_json::from_str::<serde_json::Value>(&out).ok(),
            Some(json!({ "name": "</script><b>" }))
        );
    }
}
