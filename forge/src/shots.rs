//! 그림 한 장에서 큰 판과 작은 판을 만들어 캐시에 둔다. 원본이 그대로면 다시 만들지 않는다.

use anyhow::{Context, Result};
use image::{RgbImage, codecs::jpeg::JpegEncoder, imageops::FilterType};
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::BufWriter;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ImageMeta {
    pub lg: String,
    pub sm: String,
    pub w: u32,
    pub h: u32,
}

pub struct Rendered {
    pub meta: ImageMeta,
    pub files: Vec<(PathBuf, String)>,
}

const LARGE: u32 = 1680;
const SMALL: u32 = 840;

/// 너비에 맞출 때의 크기. 원본보다 키우지 않는다.
fn fitted(w: u32, h: u32, width: u32) -> (u32, u32) {
    if w <= width {
        return (w, h);
    }
    (
        width,
        (u64::from(h) * u64::from(width) / u64::from(w)).max(1) as u32,
    )
}

fn fit(img: &RgbImage, width: u32) -> RgbImage {
    let (w, h) = img.dimensions();
    let (nw, nh) = fitted(w, h, width);
    if (nw, nh) == (w, h) {
        img.clone()
    } else {
        image::imageops::resize(img, nw, nh, FilterType::Lanczos3)
    }
}

fn write_jpeg(path: &Path, img: &RgbImage) -> Result<()> {
    JpegEncoder::new_with_quality(BufWriter::new(File::create(path)?), 84).encode_image(img)?;
    Ok(())
}

fn fresh(src: &Path, dst: &Path) -> bool {
    let time = |p: &Path| fs::metadata(p).and_then(|m| m.modified()).ok();
    matches!((time(src), time(dst)), (Some(a), Some(b)) if b >= a)
}

pub fn render(src: &Path, cache: &Path, key: &str) -> Result<Rendered> {
    fs::create_dir_all(cache)?;
    let names = [format!("{key}.jpg"), format!("{key}-s.jpg")];
    let paths: Vec<PathBuf> = names.iter().map(|n| cache.join(n)).collect();
    let meta_path = cache.join(format!("{key}.json"));
    let meta = if paths.iter().chain([&meta_path]).all(|p| fresh(src, p)) {
        serde_json::from_str(&fs::read_to_string(&meta_path)?)?
    } else {
        let img = image::open(src)
            .with_context(|| format!("{}", src.display()))?
            .to_rgb8();
        let large = fit(&img, LARGE);
        write_jpeg(&paths[0], &large)?;
        write_jpeg(&paths[1], &fit(&img, SMALL))?;
        let meta = ImageMeta {
            lg: names[0].clone(),
            sm: names[1].clone(),
            w: large.width(),
            h: large.height(),
        };
        fs::write(&meta_path, serde_json::to_string(&meta)?)?;
        meta
    };
    Ok(Rendered {
        meta,
        files: paths.into_iter().zip(names).collect(),
    })
}

#[cfg(test)]
mod tests {
    use super::fitted;

    #[test]
    fn never_enlarges() {
        assert_eq!(fitted(800, 600, 1680), (800, 600));
        assert_eq!(fitted(1680, 1050, 1680), (1680, 1050));
    }

    #[test]
    fn keeps_ratio_and_never_collapses() {
        assert_eq!(fitted(3360, 2100, 1680), (1680, 1050));
        assert_eq!(fitted(10_000, 1, 840), (840, 1));
    }
}
