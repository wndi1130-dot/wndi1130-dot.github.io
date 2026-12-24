# 안석환 포트폴리오

공모전에서 받은 상 12건과 만든 것들을 모은 사이트예요. <https://wndi1130-dot.github.io/>

![첫 화면](web/static/og.png)

- 자바스크립트 틀을 쓰지 않은 정적 사이트예요. 자바스크립트를 꺼도 글을 모두 읽을 수 있어요.
- 방문 기록을 따로 모으지 않고, 바깥 서버에 아무것도 요청하지 않아요.
- 첫 화면 다이얼은 WebGL2 셰이더 하나로 그려요. 소리는 켰을 때만 그 자리에서 만들어요.
- 수상작 그림은 도트 한 칸 단위로 움직여요. 화면에 보일 때만 1초에 열 번 고쳐 그려요.

## 고치는 법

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

없는 그림, 겹친 번호, 안 맞는 합계, 날짜 순서가 틀린 일지가 있으면 굽지 않고 멈춰요. 개인 경로, 전화번호, 메일, 키처럼 보이는 글자가 결과물에 있어도 멈춰요.

`main`에 올리면 깃허브 액션이 검사하고 구워서 배포해요.

## 도트 장면 만들기

밑그림은 이미지 생성 모델로 뽑아요. 겉보기에는 도트여도 칸이 조금씩 밀려 있어서, `forge/src/dots.rs`가 색 경계를 따라가며 칸을 다시 나누고 칸마다 색 하나만 남겨요. 색은 56가지로 줄이고 바탕은 비워요.

```sh
VERTEX_PROJECT=<프로젝트> node tools/scenes_gen.mjs <받을 폴더> <꼬리표> <작품 id>
cd forge && cargo run --release -- dots <밑그림.png> <작품 id>
```

새 글자를 썼으면 글꼴을 다시 줄여요: `node tools/fonts.mjs <PretendardVariable.woff2>`

## 권리

코드는 자유롭게 참고해도 돼요. 글, 그림, 작품 표식은 따로 물어봐 주세요. 글꼴 Pretendard는 SIL OFL 1.1을 따르고, 허락서는 `web/fonts/Pretendard-OFL.txt`에 있어요.
