<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/brand/hero-dark.svg">
  <img src=".github/brand/hero-light.svg" alt="안석환 포트폴리오. 수상 12건, 작업 61건을 다이얼로 돌려 봄. 크게 잘려 나간 튜너 다이얼 가장자리에 작업마다 눈금이 하나씩 있고, 수상작 눈금은 길며, 바늘이 가리킨 하나만 호박색으로 켜져 있음." width="100%">
</picture>

# 안석환 포트폴리오

[![사이트 굽고 올리기](https://github.com/wndi1130-dot/wndi1130-dot.github.io/actions/workflows/pages.yml/badge.svg)](https://github.com/wndi1130-dot/wndi1130-dot.github.io/actions/workflows/pages.yml)

공모전에서 받은 상 12건과 그동안 만든 것을 한곳에 모아 둔 사이트임. 첫 화면은 라디오 튜너처럼 생겼는데, 작업마다 날짜 눈금이 하나씩 있어서 다이얼을 돌리면 그날 만든 작업이 잡힘. 작품 자료는 JSON 파일에 적어 두고, Rust로 짠 작은 도구로 검사한 다음 정적 HTML로 구워서 GitHub Pages에 올림.

[사이트 보기](https://wndi1130-dot.github.io/) · [English](README.en.md)

![사이트 첫 화면. 왼쪽에 이름과 소개, 오른쪽에 호박색 호가 켜진 금속 다이얼](web/static/og.png)

## 사이트 특징

- 자바스크립트 틀 없이 만든 정적 사이트임. 자바스크립트를 꺼도 글은 모두 읽을 수 있음.
- 방문 기록을 따로 모으지 않고, 바깥 서버에 아무것도 요청하지 않음.
- 첫 화면 다이얼은 WebGL2 셰이더 하나로 그림. WebGL2가 안 되는 브라우저에서는 눈금만 보여 줌.
- 소리는 켜야만 오디오 장치를 열고, 그때그때 그 자리에서 만들어 냄.
- 수상작 그림은 도트 한 칸 단위로 움직이는데, 화면에 보일 때만 1초에 열 번 고쳐 그림.

## 고치고 굽는 법

내 PC에서 구우려면 Rust가 있어야 함. 깃허브 액션은 Rust 1.100.1로 굽고, `forge`는 2024 에디션을 씀.

| 바꿀 것 | 파일 |
|---|---|
| 작품 | `data/works/*.json`, 화면 그림은 `assets/<작품 id>/` |
| 수상작 도트 장면 | `assets/scenes/<작품 id>.png`, 움직임은 작품 자료의 `scene.fx` |
| 개발일지 | `data/log.json` |
| 소개, 진열장, 채널 | `data/profile.json` |
| 계측판, 접은 것, 대회 집계 | `data/bench.json`, `data/folded.json`, `data/entries.json` |

```sh
cd forge
cargo run --release -- check   # 자료 검사만
cargo run --release -- build   # dist/ 에 굽기
```

내 PC에서 `build`를 돌리려면 저장소에 올리지 않는 `.cache/denylist.txt`에 새면 안 되는 낱말을 한 줄에 하나씩 적어 둬야 함. 이 목록이 비어 있으면 깃허브 액션 밖에서는 굽지 않고 멈춤.

`main`에 올리면 깃허브 액션이 포맷 검사, Clippy, 시험을 차례로 돌리고 나서 구워 배포함. PR에서는 굽기까지만 하고 배포하지 않음.

## 굽는 순서

```mermaid
flowchart LR
  D[data/*.json] --> C[forge check]
  C --> B[forge build]
  W[web/ 틀과 글꼴] --> B
  B --> G[공개 금지 글자 검사]
  G --> P[GitHub Pages]
```

없는 그림, 겹친 번호, 안 맞는 합계, 날짜 순서가 틀린 일지가 있으면 굽지 않고 멈춤. 구운 결과와 저장소에 같이 올라가는 원본에 개인 경로, 전화번호, 메일, 키처럼 보이는 글자가 있어도 멈춤.

## 도트 장면 만들기

밑그림은 이미지 생성 모델로 뽑음. 겉보기에는 도트여도 칸이 조금씩 밀려 있어서, `forge/src/dots.rs`가 색 경계를 따라가며 칸을 다시 나누고 칸마다 색 하나만 남김. 색은 56가지로 줄이고 바탕은 비움.

```sh
VERTEX_PROJECT=<프로젝트> node tools/scenes_gen.mjs <받을 폴더> <꼬리표> <작품 id>
cd forge && cargo run --release -- dots <밑그림.png> <작품 id>
```

새 글자를 썼으면 글꼴을 다시 줄여야 하는데, 이때 `pyftsubset`(fonttools)이 필요함.

```sh
node tools/fonts.mjs <PretendardVariable.woff2>
```

## 미리 알아 둘 것

- `tools/scenes_gen.mjs`는 요금이 드는 Vertex AI 호출임. `VERTEX_PROJECT`가 있어야 하고 `gcloud`로 로그인돼 있어야 함.
- 사이트를 굽는 도구는 Rust로만 돌아감. Node는 장면 밑그림, 글꼴 줄이기 같은 곁 도구에만 씀.
- 수상 개수가 `data/entries.json`의 대회 집계와 맞아야 함. 작품을 더하고 집계를 그대로 두면 굽다가 멈춤.

## 권리

코드는 자유롭게 참고해도 됨. 글, 그림, 작품 표식은 따로 물어봐 주면 좋겠음. 라이선스 파일은 아직 따로 두지 않았음. 글꼴 Pretendard는 SIL OFL 1.1을 따르고, 허락서는 [`web/fonts/Pretendard-OFL.txt`](web/fonts/Pretendard-OFL.txt)에 있음.

<sub>[귀제비](https://wndi1130-dot.github.io/)가 만들었음</sub>
