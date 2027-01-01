<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/brand/hero-dark.svg">
  <img src=".github/brand/hero-light.svg" alt="An Seokhwan's portfolio. 12 awards and 61 works, tuned with a dial. A large tuner dial cropped at the lower right, with one tick per work around its edge, longer ticks for award winners, and only the tick under the needle lit in amber." width="100%">
</picture>

# An Seokhwan's portfolio

[![사이트 굽고 올리기](https://github.com/wndi1130-dot/wndi1130-dot.github.io/actions/workflows/pages.yml/badge.svg)](https://github.com/wndi1130-dot/wndi1130-dot.github.io/actions/workflows/pages.yml)

This is the site where I keep the 12 contest awards I've won and the things I've built along the way. The front page works like a radio tuner: every work has a tick on a date scale, and turning the dial tunes in whatever I made on that day. The works live in JSON files, and a small Rust tool checks them, bakes static HTML and ships it to GitHub Pages. The site itself is in Korean.

[Visit the site](https://wndi1130-dot.github.io/) · [한국어](README.md)

![The front page: name and intro on the left, a metal dial with a glowing amber arc on the right](web/static/og.png)

## What the site does

- It's a static site with no JavaScript framework. Turn JavaScript off and you can still read every page.
- It keeps no visit logs and makes no requests to outside servers.
- The front-page dial is drawn by a single WebGL2 shader. Browsers without WebGL2 get the tick scale only.
- Sound opens the audio device only after you switch it on, and every sound is synthesized on the spot.
- The award scenes move one pixel cell at a time, redrawn ten times a second and only while they're on screen.

## Editing and building

You need Rust to build locally. GitHub Actions uses Rust 1.100.1, and `forge` is on the 2024 edition.

| To change | Edit |
|---|---|
| Works | `data/works/*.json`, screenshots in `assets/<work id>/` |
| Award pixel scenes | `assets/scenes/<work id>.png`, motion in the work's `scene.fx` |
| Dev log | `data/log.json` |
| Intro, showcase, channels | `data/profile.json` |
| Gauges, folded projects, contest tally | `data/bench.json`, `data/folded.json`, `data/entries.json` |

```sh
cd forge
cargo run --release -- check   # validate the data only
cargo run --release -- build   # bake into dist/
```

A local `build` needs `.cache/denylist.txt`, which is never committed: one word per line that must not leak. If that list is empty, the build stops anywhere except GitHub Actions.

Pushing to `main` makes GitHub Actions run rustfmt, Clippy and the tests, then bake and deploy. Pull requests only get the bake, not the deploy.

## How a build runs

```mermaid
flowchart LR
  D[data/*.json] --> C[forge check]
  C --> B[forge build]
  W[web/ templates and font] --> B
  B --> G[leak scan]
  G --> P[GitHub Pages]
```

The build stops on a missing image, a duplicated number, a total that doesn't add up, or a dev log entry out of date order. It also stops if the baked output, or the source files that get published with the repo, contain anything that looks like a personal path, phone number, email address or key.

## Making a pixel scene

I generate the rough image with an image model. It looks like pixel art, but the cells drift a little, so `forge/src/dots.rs` follows the color edges, re-cuts the grid and keeps one color per cell. It also cuts the palette down to 56 colors and clears the background.

```sh
VERTEX_PROJECT=<project> node tools/scenes_gen.mjs <output folder> <tag> <work id>
cd forge && cargo run --release -- dots <rough.png> <work id>
```

If you used new characters, shrink the font again. This needs `pyftsubset` from fonttools.

```sh
node tools/fonts.mjs <PretendardVariable.woff2>
```

## Before you start

- `tools/scenes_gen.mjs` is a paid Vertex AI call. It needs `VERTEX_PROJECT` set and a `gcloud` login.
- Only the Rust tool bakes the site. Node is just for side tools like scene drafts and font subsetting.
- The award count has to match the contest tally in `data/entries.json`, so when you add a work you update the tally too, or the build won't go through.

## Rights

Feel free to read and learn from the code. Please ask before reusing the text, images or work emblems. There's no separate license file yet. The Pretendard font is under the SIL OFL 1.1, and its license is in [`web/fonts/Pretendard-OFL.txt`](web/fonts/Pretendard-OFL.txt).

<sub>Made by [Gwijebi](https://wndi1130-dot.github.io/).</sub>
