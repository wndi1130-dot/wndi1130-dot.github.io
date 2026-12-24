// 작품 표식(SVG)을 그린다. 96x96, 색은 currentColor와 .a(강조색)만 쓴다.
import { writeFileSync, mkdirSync } from 'node:fs';
const out = new URL('../web/emblems/', import.meta.url);
mkdirSync(out, { recursive: true });

const f = (n) => +n.toFixed(2);
const P = (cx, cy, r, deg) => [f(cx + r * Math.sin((deg * Math.PI) / 180)), f(cy - r * Math.cos((deg * Math.PI) / 180))];
const rect = (x, y, w, h, c = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"${c}/>`;
const circ = (x, y, r, c = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"${c}/>`;
const A = ' class="a"';
const line = (w) => ` fill="none" stroke="currentColor" stroke-width="${w}"`;
const lineA = (w) => ` class="as" fill="none" stroke-width="${w}"`;
const path = (d, c = '') => `<path d="${d}"${c}/>`;
const sector = (cx, cy, r0, r1, a0, a1) => {
  const big = a1 - a0 > 180 ? 1 : 0;
  const [x0, y0] = P(cx, cy, r1, a0), [x1, y1] = P(cx, cy, r1, a1), [x2, y2] = P(cx, cy, r0, a1), [x3, y3] = P(cx, cy, r0, a0);
  return `M${x0} ${y0}A${r1} ${r1} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${big} 0 ${x3} ${y3}Z`;
};
const range = (n) => [...Array(n).keys()];
const E = {};

// 축사와 번개 표시
E.barn = () => `${path('M48 8L90 34V90H6V34Z M14 39V82H82V39L48 18Z', ' fill-rule="evenodd"')}${path('M52 34L34 60H46L42 78L62 50H50Z', A)}`;
// NIGHT RELAY: 이어 달리는 원과 초승달
E.relay = () => {
  const c = [24, 48, 72];
  const stripes = range(9).map((i) => rect(4, 20 + i * 6.4, 88, 3.4)).join('');
  return `<defs><clipPath id="em-relay"><circle cx="24" cy="48" r="20"/><circle cx="72" cy="48" r="20"/></clipPath></defs><g clip-path="url(#em-relay)">${stripes}</g>${path('M42 16A33 33 0 1 1 42 80A42 42 0 0 0 42 16Z', ' class="a sr"')}${circ(c[0], 48, 20, line(2.4))}${circ(c[2], 48, 20, line(2.4))}`;
};
// 우선구매 산정기준: 분모가 어긋난 두 원
E.ratio = () => `${circ(48, 25, 17)}${rect(8, 45.5, 80, 5)}<defs><clipPath id="em-ratio"><circle cx="48" cy="72" r="18"/></clipPath></defs><g clip-path="url(#em-ratio)">${range(8).map((i) => rect(28 + i * 5.2, 52, 2.8, 40)).join('')}</g>${path(sector(48, 72, 18, 22, 90, 235), A)}`;
// 포트홀 4주 예보: 소실점 도로와 구멍
E.pothole = () => {
  const l = range(4).map((i) => { const y0 = 22 + i * i * 4.6 + i * 6, h = 3 + i * 2.6, w = (y) => 7 + (y - 10) * 0.44; return path(`M${f(48 - w(y0))} ${y0}H${f(48 + w(y0))}L${f(48 + w(y0 + h))} ${y0 + h}H${f(48 - w(y0 + h))}Z`); }).join('');
  return `${l}${path('M40 8H44L22 90H6Z')}${path('M52 8H56L90 90H74Z')}<ellipse cx="48" cy="62" rx="17" ry="7.5" class="a"/><ellipse cx="48" cy="63.6" rx="11" ry="4" fill="var(--plate,var(--bg))"/>`;
};
// 반출 길잡이: 섬과 나가는 문
E.island = () => `${range(6).map((i) => { const y = 34 + i * 6.4, w = 10 + i * 6.6; return rect(48 - w, y, w * 2, 3.6); }).join('')}${path('M40 30L48 16L56 30Z')}${rect(4, 74, 88, 3.4)}${path('M66 58H82V52L94 62L82 72V66H66Z', ' class="a sr"')}${range(5).map((i) => rect(4 + i * 18.4, 82, 11, 3)).join('')}`;
// 고용동학 레이더
E.radar = () => `${[42, 30, 18].map((r) => circ(48, 48, r, line(3))).join('')}${path(sector(48, 48, 0, 42, 20, 62), ' class="a pv"')}${rect(46.6, 2, 2.8, 92)}${rect(2, 46.6, 92, 2.8)}${circ(30, 34, 3.4)}${circ(62, 68, 3.4)}${circ(28, 62, 2.4)}`;
// 청소차 후진 구간: 막다른 골목과 되돌림
E.alley = () => `${path('M10 8H34V60H10Z')}${path('M62 8H86V60H62Z')}${range(5).map((i) => rect(14, 14 + i * 9, 16, 3, ' fill="var(--plate,var(--bg))"')).join('')}${range(5).map((i) => rect(66, 14 + i * 9, 16, 3, ' fill="var(--plate,var(--bg))"')).join('')}${path('M43 40V68H28V60L10 74L28 88V80H53V40Z', A)}${rect(62, 74, 24, 6)}`;
// 얇은 초록: 생육토양층
E.soil = () => `${path('M46 34C46 18 34 12 22 12C22 26 32 34 46 34Z')}${path('M50 34C50 20 60 10 74 10C74 26 64 34 50 34Z', A)}${rect(46.5, 30, 3, 16)}${range(6).map((i) => rect(10, 46 + i * 8, 76, [1.4, 2.4, 3.4, 4.4, 5.4, 6.4][i])).join('')}`;
// HS 9705: 수집품, 나선 화석
E.fossil = () => {
  let d = ''; for (let a = 0; a <= 1080; a += 12) { const r = 3 + a * 0.0375; const [x, y] = P(48, 48, r, a); d += (a ? 'L' : 'M') + x + ' ' + y; }
  return `${path(d, line(4))}${range(22).map((i) => { const a = 720 + i * 16, r1 = 3 + a * 0.0375, [x0, y0] = P(48, 48, r1 - 11, a), [x1, y1] = P(48, 48, r1 - 2, a); return path(`M${x0} ${y0}L${x1} ${y1}`, line(2)); }).join('')}${circ(48, 48, 5, A)}`;
};
// iTDA: 말리는 경사판
E.ramp = () => {
  let d = ''; for (let a = 180; a <= 900; a += 12) { const r = 5 + (a - 180) * 0.0208; const [x, y] = P(28, 40, r, a); d += (d ? 'L' : 'M') + x + ' ' + y; }
  return `${path(d, line(4))}${path('M28 60L92 82V88H28Z')}${range(7).map((i) => rect(36 + i * 7.6, 62 + i * 2.7, 3, 30 - i * 2.7, ' fill="var(--plate,var(--bg))"')).join('')}${path('M28 56.5L92 78.5', lineA(4))}`;
};
// 연금 공백 다리
E.bridge = () => `${rect(4, 30, 26, 5)}${rect(66, 30, 26, 5)}${path('M30 32.5Q48 10 66 32.5', lineA(5))}${range(6).map((i) => rect(5 + i * 4.4, 40, 2.4, 14 + i * 7)).join('')}${range(6).map((i) => rect(66.6 + i * 4.4, 40, 2.4, 49 - i * 7)).join('')}${rect(4, 90, 88, 2.4)}`;
// 9조 원 예산서를 훑는 눈
E.ledger = () => `${path('M8 14C22 8 38 8 46 16V86C38 78 22 78 8 84Z')}${path('M88 14C74 8 58 8 50 16V86C58 78 74 78 88 84Z')}${range(8).map((i) => rect(14, 22 + i * 7, i % 3 === 2 ? 16 : 26, 2.4, ' fill="var(--plate,var(--bg))"')).join('')}${range(8).map((i) => rect(56, 22 + i * 7, i % 3 === 1 ? 14 : 26, 2.4, ' fill="var(--plate,var(--bg))"')).join('')}${rect(2, 47, 92, 4, ' class="a sl"')}`;
// 명장 데이터 신탁: 손의 지문
E.print = () => `${range(6).map((i) => path(`M${48 - 7 - i * 6.4} ${72 - i * 1.6}V${44}A${7 + i * 6.4} ${7 + i * 6.4} 0 0 1 ${48 + 7 + i * 6.4} 44V${70 - i * 5}`, i === 2 ? lineA(3.4) : line(3.4))).join('')}${rect(46.4, 40, 3.4, 40)}`;
// 물류: 육각 상자와 경로
E.cargo = () => `${path('M48 6L86 27V69L48 90L10 69V27Z', line(4))}${path('M10 27L48 48L86 27', line(4))}${rect(46, 48, 4, 42)}${range(5).map((i) => path(`M${f(14 + i * 6.6)} ${f(36 + i * 3.6)}V${f(66 + i * 3.6)}`, line(2.4))).join('')}${path('M48 48L86 27V69L48 90Z', A)}`;
// 머물표: 영수증과 하룻밤
E.stay = () => `${path('M16 6H64V86L58 80L52 86L46 80L40 86L34 80L28 86L22 80L16 86Z')}${range(5).map((i) => rect(23, 16 + i * 9, i % 2 ? 22 : 34, 3, ' fill="var(--plate,var(--bg))"')).join('')}${path('M74 34A22 22 0 1 1 52 68A24 24 0 0 0 74 34Z', A)}`;
// 약속 확인일
E.promise = () => `${path('M10 16H86V88H10Z M16 32V82H80V32Z', ' fill-rule="evenodd"')}${rect(24, 8, 5, 14)}${rect(67, 8, 5, 14)}${range(4).map((i) => range(5).map((j) => (i === 2 && j === 3 ? '' : rect(21 + j * 11.6, 37 + i * 11, 7, 6))).join('')).join('')}${rect(53.4, 56.6, 11.6, 11, ' class="a bl"')}`;
// 국민연금 연구과제
E.cohort = () => `${range(7).map((i) => rect(48 - (8 + i * 6), 8 + i * 12, 16 + i * 12, i === 3 ? 7 : 5, i === 3 ? A : '')).join('')}`;
// 안심리듬 이음: 집 안의 전파
E.rhythm = () => `${path('M6 42L48 8L90 42V50L48 16L6 50Z')}${[12, 21, 30].map((r) => path(sector(48, 84, r - 2, r + 2, -58, 58))).join('')}${circ(48, 84, 5, ' class="a bl"')}${rect(12, 52, 4, 38)}${rect(80, 52, 4, 38)}`;
// 귀제비: 제비 한 마리, 세로 막대 구조
E.swallow = () => {
  const bars = range(15).map((i) => {
    const d = Math.abs(i - 7), top = 16 + d * d * 0.62, h = d === 0 ? 50 : Math.max(4, 33 - d * 4.4);
    return rect(4 + i * 6, top, 4, h, i === 7 ? A : '');
  }).join('');
  return `${bars}${rect(40, 54, 4, 14)}${rect(52, 54, 4, 14)}${rect(34, 66, 4, 16)}${rect(58, 66, 4, 16)}${rect(28, 80, 4, 12)}${rect(64, 80, 4, 12)}`;
};
// 항성헌장
E.star = () => `${range(12).map((i) => path(sector(48, 48, 15, 44, i * 30 + 4, i * 30 + (i % 3 === 0 ? 24 : 14)), ' class="pv"')).join('')}${circ(48, 48, 10, A)}`;
// 공일비트
E.beat = () => `${range(4).map((i) => range(4).map((j) => { const on = [1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 0][i * 4 + j]; return on ? rect(8 + j * 21, 8 + i * 21, 17, 17, i === 1 && j === 1 ? A : '') : circ(16.5 + j * 21, 16.5 + i * 21, 6.5, line(3)); }).join('')).join('')}`;
// 열차
E.train = () => `${path('M18 8H78L88 66H8Z M24 16L20 40H76L72 16Z', ' fill-rule="evenodd"')}${rect(30, 48, 10, 7, A)}${rect(56, 48, 10, 7, A)}${range(5).map((i) => rect(4 + i * 4, 72 + i * 5, 88 - i * 8, 2.6)).join('')}`;
// 도시
E.city = () => `${[[8, 44], [20, 24], [32, 54], [44, 10], [56, 36], [68, 20], [80, 48]].map(([x, y], i) => rect(x, y, 9, 80 - y, i === 3 ? A : '')).join('')}${rect(4, 83, 88, 4)}`;
// 노을골: 게
E.crab = () => `<ellipse cx="48" cy="56" rx="26" ry="17"/>${circ(38, 32, 4)}${circ(58, 32, 4)}${rect(37, 34, 2.4, 10)}${rect(57, 34, 2.4, 10)}${path(sector(14, 34, 5, 13, 30, 320), A)}${path(sector(82, 34, 5, 13, 40, 330), A)}${range(3).map((i) => path(`M${26 - i * 2} ${64 + i * 5}L${10 + i * 3} ${74 + i * 7}`, line(3.4)) + path(`M${70 + i * 2} ${64 + i * 5}L${86 - i * 3} ${74 + i * 7}`, line(3.4))).join('')}`;
// 하네스: 막는 문
E.gate = () => `${range(7).map((i) => rect(8 + i * 12, i === 3 ? 30 : 8, 5.6, i === 3 ? 58 : 80, i === 3 ? A : '')).join('')}${rect(4, 20, 88, 4)}${rect(4, 72, 88, 4)}`;
// 도면 비교
E.plan = () => `${path('M8 8H58V58H8Z', line(4))}${path('M38 38H88V88H38Z', line(4))}${range(5).map((i) => rect(40, 40.4 + i * 3.8, 16, 2)).join('')}${path('M70 8H88V26', lineA(4))}${path('M8 70V88H26', lineA(4))}`;
// 분석 데스크
E.quant = () => `${[[10, 58, 18], [23, 44, 26], [36, 52, 14], [49, 30, 30], [62, 38, 18], [75, 14, 34]].map(([x, y, h], i) => rect(x + 3.6, y - 8, 2, h + 16) + rect(x, y, 9.2, h, i === 5 ? A : '')).join('')}${rect(6, 86, 84, 3)}`;
// 법령 지도
E.law = () => `${[[48, 12], [18, 40], [78, 40], [28, 78], [68, 78], [48, 48]].map(([x, y], i, a) => (i < 5 ? path(`M${x} ${y}L48 48`, line(2.6)) : '') + circ(x, y, i === 5 ? 9 : 7, i === 5 ? A : '')).join('')}${circ(48, 48, 40, line(2))}`;
// 공개 웹
E.globe = () => `${circ(48, 48, 40, line(4))}<ellipse cx="48" cy="48" rx="17" ry="40"${line(4)}/>${range(5).map((i) => { const y = 20 + i * 14, w = Math.sqrt(40 * 40 - (y - 48) ** 2); return rect(48 - w, y - 1.6, w * 2, 3.2, i === 2 ? A : ''); }).join('')}`;

const hole = (x, y, w, h) => rect(x, y, w, h, ' fill="var(--plate,var(--bg))"');
// 휴대폰과 PC
E.link = () => `${path("M6 20H56V60H6Z M12 26V54H50V26Z", ' fill-rule="evenodd"')}${rect(22, 64, 18, 4)}${path("M64 34H90V86H64Z M69 40V80H85V40Z", ' fill-rule="evenodd"')}${range(3).map((i) => rect(44 + i * 11, 72, 7, 5, A)).join("")}`;
// 골라 담는 격자
E.clip = () => `${range(3).map((i) => range(3).map((j) => (i === 1 && j === 1 ? rect(35, 35, 26, 26, A) : rect(8 + j * 29, 8 + i * 29, 22, 22))).join("")).join("")}${path("M29 41V29H41 M55 29H67V41 M67 55V67H55 M41 67H29V55", lineA(3))}`;
// 접수에서 발표까지
E.span = () => `${[[8, 40, 0], [26, 52, 1], [18, 30, 0], [44, 44, 0]].map(([x, w, on], i) => rect(x, 14 + i * 18, w, 10, on ? A : "") + circ(x + w + 6, 19 + i * 18, 3)).join("")}${rect(58, 4, 2.6, 88)}`;
// 세 개의 막대 눈금
E.meter = () => `${[60, 38, 74].map((h, i) => rect(12 + i * 28, 88 - h, 16, h, i === 2 ? A : "") + range(10).map((k) => hole(12 + i * 28, 84 - k * 7.6, 16, 2.6)).join("")).join("")}`;
// 조용한 팬
E.fan = () => `${range(5).map((i) => path(sector(48, 48, 8, 38, i * 72, i * 72 + 38), ' class="pv"')).join("")}${circ(48, 48, 5, A)}${circ(48, 48, 43, line(3))}`;
// 끊긴 소리
E.audio = () => `${range(13).map((i) => { const h = [8, 18, 34, 52, 30, 14, 0, 0, 16, 40, 60, 30, 10][i]; return h ? rect(5 + i * 6.8, 48 - h / 2, 4, h) : ""; }).join("")}${rect(45.8, 46, 10.8, 4, A)}`;
// 디스크
E.disk = () => `${circ(48, 48, 42)}${circ(48, 48, 10, ' fill="var(--plate,var(--bg))"')}${path(sector(48, 48, 14, 42, 30, 118), A)}${[20, 27, 34].map((r) => circ(48, 48, r, ' fill="none" stroke="var(--plate,var(--bg))" stroke-width="1.6"')).join("")}`;
// 계산하는 칩
E.chip = () => `${rect(22, 22, 52, 52)}${rect(36, 36, 24, 24, A)}${range(5).map((i) => rect(26 + i * 10, 8, 4, 11) + rect(26 + i * 10, 77, 4, 11) + rect(8, 26 + i * 10, 11, 4) + rect(77, 26 + i * 10, 11, 4)).join("")}`;
// 말소리를 글로
E.voice = () => `${path("M36 14A12 12 0 0 1 60 14V44A12 12 0 0 1 36 44Z")}${range(4).map((i) => hole(36, 14 + i * 8, 24, 2.6)).join("")}${path("M24 40V46A24 24 0 0 0 72 46V40", line(4))}${rect(46, 70, 4, 12)}${rect(14, 84, 68, 4, A)}`;
// 겹친 메모
E.layers = () => `${range(4).map((i) => path(`M48 ${12 + i * 14}L88 ${30 + i * 14}L48 ${48 + i * 14}L8 ${30 + i * 14}Z`, i === 0 ? A : ' fill="var(--plate,var(--bg))" stroke="currentColor" stroke-width="3"')).reverse().join("")}`;
// 강의 녹음과 슬라이드
E.lecture = () => `${rect(8, 10, 80, 48)}${hole(14, 16, 68, 36)}${rect(20, 22, 30, 4)}${rect(20, 30, 42, 4)}${rect(20, 38, 20, 4)}${rect(8, 66, 80, 3)}${rect(52, 62, 5, 26, A)}${range(9).map((i) => rect(8 + i * 9.6, 74, 5, 8)).join("")}`;
// 손
E.hand = () => `${[[24, 30], [36, 14], [48, 10], [60, 16]].map(([x, y]) => `<rect x="${x}" y="${y}" width="9" height="${58 - y}" rx="4.5"/>`).join("")}${path("M24 52H69V60L80 44A5 5 0 0 1 88 50L72 80Q68 90 56 90H40Q24 90 24 72Z")}${[28.5, 40.5, 52.5, 64.5].map((x, i) => circ(x, [38, 24, 20, 26][i], 2.6, A)).join("")}`;
// 문서 검수
E.doc = () => `${path("M16 6H60L80 26V90H16Z")}${path("M60 6V26H80Z", ' fill="var(--plate,var(--bg))" opacity=".5"')}${range(5).map((i) => hole(25, 36 + i * 9, i === 4 ? 24 : 46, 3)).join("")}${path("M50 76L60 86L88 56", lineA(6))}`;
// 필요한 만큼만 보기
E.eye = () => `${path("M4 48Q48 6 92 48Q48 90 4 48Z")}${circ(48, 48, 19, ' fill="var(--plate,var(--bg))"')}${circ(48, 48, 10, A)}${range(5).map((i) => rect(12 + i * 17, 6, 4, 8)).join("")}`;
// 규약 두 개를 한 심으로
E.dual = () => `${path("M6 14H40V38H6Z")}${path("M6 58H40V82H6Z")}${rect(60, 32, 30, 32, A)}${path("M40 26H50V48H60 M40 70H50V48", line(4))}`;
// 뒤집힌 피라미드
E.funnel = () => `${range(6).map((i) => rect(6 + i * 7.6, 10 + i * 13, 84 - i * 15.2, 8, i === 5 ? A : "")).join("")}`;
// 입체
E.cube = () => `${path("M48 6L86 27L48 48L10 27Z", A)}${range(6).map((i) => path(`M${10 + i * 6.4} ${27 + i * 3.5}V${69 + i * 3.5}`, line(3))).join("")}${path("M86 27V69L48 90V48Z")}`;
// 색 견본
E.swatch = () => `${range(5).map((i) => `<g transform="rotate(${-44 + i * 22} 48 84)">${rect(40, 14, 16, 66, i === 2 ? A : ' fill="var(--plate,var(--bg))" stroke="currentColor" stroke-width="2.6"')}${i % 2 ? rect(40, 14, 16, 30) : ""}</g>`).join("")}${circ(48, 84, 4)}`;
// 크기순 도감
E.scatter = () => `${rect(8, 6, 3, 84)}${rect(8, 87, 82, 3)}${[[22, 74, 3], [30, 66, 4], [36, 72, 3], [44, 56, 5], [50, 64, 3], [58, 44, 7], [68, 52, 4], [74, 26, 11]].map(([x, y, r], i) => circ(x, y, r, i === 7 ? A : "")).join("")}`;
// 노선
E.route = () => `${path("M10 80V56Q10 44 22 44H44Q56 44 56 32V10", line(6))}${path("M30 88V70Q30 60 42 60H86", lineA(6))}${[[10, 80], [56, 10], [56, 32]].map(([x, y]) => circ(x, y, 7) + circ(x, y, 3, ' fill="var(--plate,var(--bg))"')).join("")}${circ(86, 60, 7)}`;
// 별표
E.table = () => `${rect(8, 8, 80, 14)}${range(4).map((i) => range(4).map((j) => rect(8 + j * 20.7, 27 + i * 16, 18, 12, i === 1 && j === 2 ? A : "")).join("")).join("")}`;
// 예측 부채꼴
E.fanout = () => `${path("M6 60L40 48", line(4))}${[[-30, 3], [-16, 3], [0, 5], [16, 3], [30, 3]].map(([d, w], i) => path(`M40 48L90 ${48 + d}`, i === 2 ? lineA(w) : line(w))).join("")}${circ(40, 48, 6)}${rect(39, 60, 2, 28)}`;
// 문 앞에 선 사람들
E.door = () => `${path("M30 6H66V62H30Z M36 12V62H60V12Z", ' fill-rule="evenodd"')}${rect(36, 12, 24, 50, A)}${range(3).map((r) => range(8 - r).map((i) => circ(14 + r * 5 + i * 9.8, 90 - r * 9, 3)).join("")).join("")}`;
// 배 이름 맞추기
E.ship = () => `${path("M6 56H90L78 80H18Z")}${rect(28, 38, 12, 14)}${rect(43, 38, 12, 14)}${rect(58, 38, 12, 14, A)}${rect(43, 20, 12, 14)}${range(3).map((i) => rect(6 + i * 32, 86, 20, 3)).join("")}`;
// 하늘에서 본 나무
E.canopy = () => `${[[26, 28, 18], [66, 24, 14], [70, 64, 20], [28, 70, 14]].map(([x, y, r], i) => range(12).map((k) => path(sector(x, y, 3, r, k * 30, k * 30 + 17), i === 2 ? A : "")).join("")).join("")}${path("M46 40H94V90H46Z", lineA(2.4))}`;
// 저울
E.scale = () => `${rect(46, 10, 4, 74)}${rect(28, 84, 40, 5)}${rect(12, 18, 72, 4)}${path("M4 52L16 22L28 52A12 9 0 0 1 4 52Z")}${path("M68 52L80 22L92 52A12 9 0 0 1 68 52Z", A)}`;
// 한 점으로
E.spear = () => `${range(5).map((i) => path(`M48 ${6 + i * 5}L${78 - i * 3} ${40 + i * 12}H${70 - i * 3}L48 ${18 + i * 7}L${26 + i * 3} ${40 + i * 12}H${18 + i * 3}Z`, i === 0 ? A : "")).join("")}`;
// 여러 창구
E.desk = () => `${range(3).map((i) => rect(8 + i * 28, 8, 24, 24, i === 1 ? A : "")).join("")}${path("M20 32V48H48 M48 32V62 M76 32V48H48", line(4))}${rect(28, 60, 40, 28)}${hole(34, 66, 28, 3)}${hole(34, 73, 18, 3)}`;

for (const [k, fn] of Object.entries(E)) writeFileSync(new URL(`${k}.svg`, out), `<svg viewBox="0 0 96 96" fill="currentColor" aria-hidden="true">${fn()}</svg>\n`);
console.log(Object.keys(E).length, 'emblems');
