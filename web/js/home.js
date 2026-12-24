// 첫 화면: 튜너와 다이얼, 목록 미리보기, 계측판, 연결 케이블.
import { Dial, toRgb } from './dial.js';
import { $, $$, calm, clamp, onSeen, still } from './page.js';
import { pitch, sound } from './sound.js';
import { scenes } from './scene.js';

scenes();

/* ------------------------------------------------------------------ 튜너
   상태 | 값
   pos  | 0..1, 바늘 위치. 스프링이 goal 쪽으로 끈다
   held | 손으로 돌리는 중. 이때는 스프링을 끈다
   lock | 지금 잡힌 작업 번호. 없으면 -1
   scan | 자동 탐색. 사용자가 만지면 꺼진다
*/
const marks = new Map($$('.scale__marks i').map((i) => [i.dataset.id, i]));
const stations = $$('[data-station]')
  .map((a) => ({ a, ...a.dataset, x: parseFloat(marks.get(a.dataset.id)?.style.left ?? '0') / 100 }))
  .sort((p, q) => p.x - q.x || (p.id < q.id ? -1 : 1));

const face = $('#tuner'), stage = $('#stage'), scale = $('#scale'), needle = $('#needle'), light = $('#light'), grab = $('#grab'), read = $('#read');
const el = { freq: $('#freq'), mark: $('#r-mark'), grade: $('#r-grade'), title: $('#r-title'), one: $('#r-one'), link: $('#r-link') };
const live = $('.read__body');

const T = { pos: 0, vel: 0, goal: 0, held: false, lock: -1, scan: true, power: 0, kick: 0, seen: true };
const mouse = { x: -0.4, y: 0.75, tx: -0.4, ty: 0.75, idle: true };

const FILL = 0.7;                 // 캔버스 안에서 다이얼이 차지하는 비율. 나머지는 빛이 번질 자리
const ARC = Math.PI * 1.5;        // 지침이 도는 범위
const FROM = Date.UTC(2026, 4, 11);

const canvas = $('#dial');
let dial;
try { dial = new Dial(canvas); } catch (e) { console.warn('다이얼을 그릴 수 없어 눈금만 씁니다', e); }

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n);
function paint() {
  if (!dial) return;
  const s = dial.state;
  s.glow = toRgb(css('--glow')); s.metal = toRgb(css('--metal')); s.cloth = toRgb(css('--cloth'));
  s.day = document.documentElement.dataset.finish === 'white' ? 1 : 0;
}

let trackW = 0;
function fit() {
  trackW = $('.scale__marks').clientWidth;
  const r = Math.min(stage.clientHeight * 0.435, stage.clientWidth * 0.435);
  grab.style.width = grab.style.height = `${r * 2}px`;
  canvas.style.width = canvas.style.height = `${(r * 2) / FILL}px`;
  if (dial?.ok) { dial.state.scale = FILL; dial.resize(); }
}

const nearest = (x) => stations.reduce((b, s, i) => (Math.abs(s.x - x) < Math.abs(stations[b].x - x) ? i : b), 0);
const dateAt = (x) => new Date(FROM + x * +scale.dataset.span * 864e5).toISOString().slice(5, 10).replace('-', '.');

let swap = 0;
function show(i) {
  const s = stations[i];
  if (!s) return;
  marks.get(stations[T.lock]?.id)?.classList.remove('is-on');
  const first = T.lock < 0;
  T.lock = i; T.kick = 1;
  marks.get(s.id)?.classList.add('is-on');
  live.setAttribute('aria-live', T.scan ? 'off' : 'polite');
  el.freq.textContent = s.date.slice(5).replace('-', '.');
  el.link.href = s.a.getAttribute('href');
  scale.setAttribute('aria-valuenow', i);
  scale.setAttribute('aria-valuetext', `${s.date} ${s.grade} ${s.title}`);
  const fill = () => {
    // 그림이 있으면 그림을, 없으면 표식을 보여 준다
    const pic = s.shot ?? s.a.querySelector('.dots img')?.getAttribute('src');
    if (pic) { const im = new Image(); im.src = pic; im.alt = ''; el.mark.replaceChildren(im); }
    else el.mark.replaceChildren(s.a.querySelector('svg').cloneNode(true));
    el.mark.classList.toggle('is-shot', !!s.shot);
    el.mark.classList.add('is-live');
    el.grade.textContent = s.grade;
    el.title.textContent = s.title;
    el.one.textContent = s.one;
    live.classList.remove('is-swap');
    read.classList.remove('is-lost');
  };
  clearTimeout(swap);
  if (first || still()) fill();
  else { live.classList.add('is-swap'); swap = setTimeout(fill, 150); }
  sound.lock(!!s.award);
}
function tune(i) {
  const n = (i + stations.length) % stations.length;
  T.goal = stations[n].x; T.want = n;
}
function stopScan() { T.scan = false; $('#scan').setAttribute('aria-pressed', 'false'); }

let scanAt = 0;
function autoscan(t) {
  if (!T.scan || t < scanAt) return;
  const pick = stations.map((s, i) => [s, i]).filter(([s]) => s.award).map(([, i]) => i);
  tune(pick[(pick.indexOf(T.lock) + 1) % pick.length]);
  scanAt = t + 6200;
}

let raf = 0, last = 0, booted = 0;
function frame(t) {
  raf = 0;
  if (!T.seen || document.hidden) { sound.hiss(0, 0); return; }   // 예약된 뒤에 화면을 벗어났다
  const real = (t - last) / 1000 || 0.016, dt = Math.min(0.04, real);
  last = t;
  if (!booted) booted = t;
  const quiet = still();
  T.power = quiet ? 1 : clamp((t - booted - 150) / 1100);

  // 켜질 때 한 번 훑고 마지막 상에서 멈춘다
  const sweep = quiet ? 1 : clamp((t - booted - 250) / 2400);
  if (sweep < 1) {
    const e = sweep < 0.5 ? 4 * sweep ** 3 : 1 - (-2 * sweep + 2) ** 3 / 2;
    T.pos = e * T.goal;
    scanAt = t + 7000;
  } else if (!T.held) {
    if (quiet) { T.pos = T.goal; T.vel = 0; }
    else {
      T.vel += ((T.goal - T.pos) * 120 - T.vel * 19) * dt;
      T.pos += T.vel * dt;
    }
    autoscan(t);
  }

  const near = T.want != null && !T.held && Math.abs(T.goal - T.pos) < 0.004 ? T.want : nearest(T.pos);
  const gap = Math.abs(stations[near].x - T.pos);
  const lost = clamp(gap / 0.012);
  // 정해진 곳으로 가는 길에 스치는 작업은 보여 주지 않는다
  const passing = !T.held && T.want != null && near !== T.want;
  if (gap < 0.0022 && Math.abs(T.vel) < 0.25 && near !== T.lock && sweep >= 1 && !passing) show(near);
  else if (T.held && near === T.lock && gap < 0.004) read.classList.remove('is-lost');
  else if (T.held && lost > 0.6 && T.lock >= 0) read.classList.add('is-lost');
  if (T.held || sweep < 1) el.freq.textContent = dateAt(T.pos);

  const move = clamp(Math.abs(T.vel) * 1.4);
  sound.hiss(T.held || move > 0.05 ? Math.max(lost * (T.held ? 0.85 : 0.6), move * 0.7) : 0, T.pos);

  const x = `translateX(${(T.pos * trackW).toFixed(2)}px)`;
  needle.style.transform = x; light.style.transform = x;

  if (dial?.ok) {
    if (mouse.idle && !quiet) { mouse.tx = -0.35 + 0.5 * Math.cos(t / 3400); mouse.ty = 0.7 + 0.25 * Math.sin(t / 2700); }
    mouse.x += (mouse.tx - mouse.x) * 0.06; mouse.y += (mouse.ty - mouse.y) * 0.06;
    T.kick *= 0.94;
    const s = dial.state;
    s.rot = T.pos * ARC - ARC / 2;
    s.mouse = [mouse.x, mouse.y];
    s.tilt = [-0.2 + mouse.x * 0.09, 0.14 - (mouse.y - 0.5) * 0.07];
    s.lost += ((T.held ? lost : move * 0.6) - s.lost) * 0.2;
    s.pulse += (0.1 + T.kick * 0.9 + (T.held ? 0.25 : 0) - s.pulse) * 0.2;
    s.power = T.power;
    if (!quiet && real < 0.2) dial.pace(real);
    dial.draw(t / 1000);
  }
  if (!quiet) wake();
  else if (T.lock !== T.want) wake();
}
function wake() { if (!raf && T.seen && !document.hidden) raf = requestAnimationFrame(frame); }

function grabScale(e) {
  const r = $('.scale__marks').getBoundingClientRect();
  T.pos = clamp((e.clientX - r.left) / r.width);
}
function hold(target, move) {
  target.addEventListener('pointerdown', (e) => {
    if (e.button || !booted) return;
    stopScan();
    booted = Math.min(booted, performance.now() - 3000);   // 켜지는 중이면 훑기를 끝낸다
    target.setPointerCapture(e.pointerId);
    const was = T.lock;
    T.held = true; T.vel = 0; T.want = null;
    target.classList.add('is-held');
    const ctx = move(e, null);
    const onMove = (ev) => { const before = nearest(T.pos); move(ev, ctx); if (nearest(T.pos) !== before) sound.tick(); wake(); };
    const done = () => {
      T.held = false;
      target.classList.remove('is-held');
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', done);
      target.removeEventListener('pointercancel', done);
      T.lock = -1; for (const m of marks.values()) m.classList.remove('is-on');
      // 같은 날짜에 작업이 여럿이면 잡을 때마다 다음 것으로 넘어간다
      const n = nearest(T.pos), same = stations.flatMap((s, i) => (s.x === stations[n].x ? [i] : []));
      tune(same.includes(was) ? same[(same.indexOf(was) + 1) % same.length] : n); wake();
    };
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', done);
    target.addEventListener('pointercancel', done);
    wake();
  });
}
hold(scale, (e) => grabScale(e));
hold(grab, (e, ctx) => {
  const r = grab.getBoundingClientRect();
  const a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2);
  if (!ctx) return { a };
  let d = a - ctx.a;
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  ctx.a = a;
  T.pos = clamp(T.pos + d / ARC);
  return ctx;
});
const go = (i) => { stopScan(); tune(i); wake(); };
scale.addEventListener('keydown', (e) => {
  const cur = T.want ?? T.lock;
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
  const to = e.key === 'Home' ? 0 : e.key === 'End' ? stations.length - 1 : step ? clamp(cur + step, 0, stations.length - 1) : null;
  if (to === null) return;
  e.preventDefault(); go(to);
});
$('#prev').addEventListener('click', () => go((T.want ?? T.lock) - 1));
$('#next').addEventListener('click', () => go((T.want ?? T.lock) + 1));
$('#scan').addEventListener('click', () => {
  if (T.scan) return stopScan();
  T.scan = true; scanAt = 0;
  $('#scan').setAttribute('aria-pressed', 'true');
  wake();
});

addEventListener('pointermove', (e) => {
  if (!T.seen || e.pointerType === 'touch') return;
  const r = canvas.getBoundingClientRect(), half = r.height / 2;
  mouse.idle = false;
  mouse.tx = clamp((e.clientX - r.left - half) / half, -1.6, 1.6);
  mouse.ty = clamp((half - (e.clientY - r.top)) / half, -1, 1.4);
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { mouse.idle = true; });

if (stations.length) {
  tune(stations.findLastIndex((s) => s.award));
  $('#scan').setAttribute('aria-pressed', String(!still()));
  if (still()) { T.scan = false; $('#scan').hidden = true; }
  if (dial) {
    const cols = $$('.led__col').map((c) => +c.dataset.sum), top = Math.log1p(Math.max(...cols));
    cols.slice(-32).forEach((v, i) => { dial.state.levels[i] = Math.log1p(v) / top; });
  }
  paint(); fit(); wake();
  addEventListener('finish', () => { paint(); T.lock = still() ? -1 : T.lock; wake(); });
  addEventListener('motion', () => { if (still()) stopScan(); $('#scan').hidden = still(); wake(); });
  new ResizeObserver(() => { fit(); wake(); }).observe(stage);
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    if (document.hidden) sound.hiss(0, 0); else wake();
  });
  new IntersectionObserver((es) => {
    T.seen = es.at(-1).isIntersecting; last = performance.now();
    if (!T.seen) sound.hiss(0, 0);
    wake();
  }).observe(face);
}

/* ------------------------------------------------------------------ 구역 표시 */
const nav = new Map($$('.bar__nav a').map((a) => [a.hash.slice(1), a]));
const spy = new IntersectionObserver((es) => {
  for (const e of es) nav.get(e.target.id)?.classList.toggle('is-on', e.isIntersecting);
}, { rootMargin: '-45% 0px -50% 0px' });
$$('.sec').forEach((s) => spy.observe(s));

/* ------------------------------------------------------------------ 점과 막대 */
const dots = $('.matrix__dots');
if (dots && !calm.matches) {
  [...dots.children].forEach((d, i) => d.style.setProperty('--i', i));
  dots.classList.add('is-off');
  onSeen(dots, () => dots.classList.remove('is-off'));
  dots.addEventListener('pointermove', (e) => {
    for (const d of dots.children) {
      const r = d.getBoundingClientRect();
      const k = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
      d.style.setProperty('--i', 0);
      d.style.setProperty('--s', (1 + 0.55 * Math.exp(-((k / 46) ** 2))).toFixed(3));
    }
  });
  dots.addEventListener('pointerleave', () => { for (const d of dots.children) d.style.setProperty('--s', 1); });
}
for (const id of ['#pairs', '#tests']) {
  const u = $(id);
  if (!u || calm.matches) continue;
  u.classList.add('is-off');
  onSeen(u, () => requestAnimationFrame(() => u.classList.remove('is-off')), 0.2);
}

/* ------------------------------------------------------------------ 하루 기여 */
const led = $('.led');
if (led) {
  const cols = $$('.led__col', led);
  cols.forEach((c, i) => c.style.setProperty('--c', i));
  if (!calm.matches) { led.classList.add('is-off'); onSeen(led, () => led.classList.remove('is-off')); }
  const tip = $('#led-tip');
  led.addEventListener('pointerover', (e) => {
    const c = e.target.closest('i[data-d]');
    if (!c) { tip.hidden = true; return; }
    const r = c.getBoundingClientRect();
    tip.textContent = `${c.dataset.d} · ${(+c.dataset.n).toLocaleString('ko-KR')}건`;
    tip.hidden = false;
    const w = tip.offsetWidth;
    tip.style.transform = `translate(${clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8)}px, ${r.top - 36}px)`;
  });
  led.addEventListener('pointerleave', () => { tip.hidden = true; });
  addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

  const play = $('#play');
  let timer = 0, busy = false;
  const stop = () => { clearInterval(timer); timer = 0; play.setAttribute('aria-pressed', 'false'); play.textContent = '소리로 듣기'; cols.forEach((c) => c.classList.remove('is-play')); };
  play.addEventListener('click', async () => {
    if (timer) return stop();
    if (busy) return;
    if (!sound.on) {
      busy = true;
      $('[data-sound]').setAttribute('aria-pressed', 'true');
      try { await sound.set(true); } finally { busy = false; }
    }
    play.setAttribute('aria-pressed', 'true'); play.textContent = '멈추기';
    const top = Math.log1p(Math.max(...cols.map((c) => +c.dataset.sum)));
    let i = 0;
    timer = setInterval(() => {
      cols[i - 1]?.classList.remove('is-play');
      if (i >= cols.length) return stop();
      const v = Math.log1p(+cols[i].dataset.sum) / top;
      cols[i].classList.add('is-play');
      if (v > 0) {
        sound.tone(pitch(v), 0, 0.3, 0.2, 'triangle');
        if (v > 0.72) sound.tone(pitch(v) * 1.5, 0.09, 0.22, 0.1, 'triangle');
        if (i % 4 === 0) sound.tone(73.4, 0, 0.4, 0.22, 'sine');
      }
      i++;
    }, 190);
  });
}

/* ------------------------------------------------------------------ 바늘 */
const NS = 'http://www.w3.org/2000/svg';
const add = (p, tag, at, text) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(at)) n.setAttribute(k, v);
  if (text) n.textContent = text;
  p.append(n);
  return n;
};
for (const m of $$('.vu__m')) {
  const svg = $('svg', m), v = +m.dataset.v, A = 46;
  const at = (deg, r) => [100 + r * Math.sin((deg * Math.PI) / 180), 126 - r * Math.cos((deg * Math.PI) / 180)];
  const arc = (a, b, r) => { const [x, y] = at(a, r), [X, Y] = at(b, r); return `M${x} ${y}A${r} ${r} 0 0 1 ${X} ${Y}`; };
  add(svg, 'path', { d: arc(-A, A, 84), fill: 'none', stroke: '#1a1712', 'stroke-width': 1.5 });
  add(svg, 'path', { d: arc(-A + (2 * A) * 0.75, A, 80), fill: 'none', stroke: '#c93a06', 'stroke-width': 7 });
  for (let i = 0; i <= 20; i++) {
    const d = -A + (2 * A * i) / 20, big = i % 5 === 0, [x, y] = at(d, 84), [X, Y] = at(d, big ? 95 : 90);
    add(svg, 'path', { d: `M${x} ${y}L${X} ${Y}`, stroke: '#1a1712', 'stroke-width': big ? 1.6 : 1 });
    if (big) { const [tx, ty] = at(d, 104); add(svg, 'text', { x: tx, y: ty + 3, 'text-anchor': 'middle', fill: '#1a1712', 'font-size': 10, 'font-weight': 600 }, String(i * 5)); }
  }
  const nd = add(svg, 'path', { d: 'M100 126L100 34', stroke: '#1a1712', 'stroke-width': 1.8 });
  add(svg, 'circle', { cx: 100, cy: 126, r: 13, fill: '#1a1712' });
  let p = 0, s = 0, t0 = 0;
  const set = (x) => nd.setAttribute('transform', `rotate(${-A + 2 * A * x} 100 126)`);
  set(0);
  onSeen(m, () => {
    if (calm.matches) return set(v);
    const run = (t) => {
      const dt = Math.min(0.03, (t - (t0 || t)) / 1000); t0 = t;
      s += ((v - p) * 60 - s * 6.2) * dt; p += s * dt; set(p);
      if (Math.abs(v - p) > 0.0004 || Math.abs(s) > 0.002) requestAnimationFrame(run); else set(v);
    };
    requestAnimationFrame(run);
  });
}

/* ------------------------------------------------------------------ 작업 목록 */
const rows = $('#rows'), peek = $('#peek');
$('#chips')?.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  for (const o of $$('button', b.parentElement)) o.setAttribute('aria-pressed', String(o === b));
  const run = () => { for (const li of rows.children) li.hidden = b.dataset.k !== 'all' && li.dataset.kind !== b.dataset.k; };
  sound.tick();
  if (document.startViewTransition && !calm.matches) document.startViewTransition(run); else run();
});
if (rows && matchMedia('(hover: hover)').matches) {
  const p = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };
  const step = () => {
    const ease = still() ? 1 : 0.2;
    p.x += (p.tx - p.x) * ease; p.y += (p.ty - p.y) * ease;
    const lean = clamp((p.tx - p.x) / 60, -1, 1) * 5;
    peek.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${lean.toFixed(2)}deg)`;
    p.raf = peek.classList.contains('is-on') ? requestAnimationFrame(step) : 0;
  };
  rows.addEventListener('pointermove', (e) => {
    const a = e.target.closest('a[data-shot]');
    if (!a) { peek.classList.remove('is-on'); return; }
    const w = +a.dataset.ratio < 1 ? 220 : 380, h = w / +a.dataset.ratio;
    p.tx = clamp(e.clientX + 32, 8, innerWidth - w - 16);
    p.ty = clamp(e.clientY - h / 2, 64, innerHeight - h - 12);
    if (peek.dataset.id !== a.dataset.id) {
      peek.dataset.id = a.dataset.id;
      peek.style.width = `${w}px`;
      peek.style.setProperty('--ar', a.dataset.ratio);
      peek.firstElementChild.src = a.dataset.shot;
    }
    if (!peek.classList.contains('is-on')) { peek.classList.add('is-on'); p.x = p.tx; p.y = p.ty; }
    if (!p.raf) p.raf = requestAnimationFrame(step);
  });
  rows.addEventListener('pointerleave', () => peek.classList.remove('is-on'));
}

/* ------------------------------------------------------------------ 연결 케이블 */
const jacks = $('#jacks');
if (jacks && !calm.matches && matchMedia('(hover: hover)').matches) {
  const cable = $('.jacks__cable', jacks), line = $('path', cable), plug = $('circle', cable);
  const c = { x: 0, y: 200, vx: 0, vy: 0, tx: 0, ty: 0, raf: 0 };
  const step = () => {
    c.vx += (c.tx - c.x) * 0.09; c.vy += (c.ty - c.y) * 0.09;
    c.vx *= 0.76; c.vy *= 0.76;
    c.x += c.vx; c.y += c.vy;
    const sag = 90 + Math.hypot(c.x, c.y) * 0.16 + c.vx * 2;
    line.setAttribute('d', `M-60 ${c.y + 260}C${c.x * 0.25} ${c.y + 260 + sag} ${c.x - 20} ${c.y + sag * 1.5} ${c.x} ${c.y}`);
    plug.setAttribute('cx', c.x); plug.setAttribute('cy', c.y);
    c.raf = cable.classList.contains('is-on') ? requestAnimationFrame(step) : 0;
  };
  for (const a of $$('a', jacks)) {
    a.addEventListener('pointerenter', () => {
      const r = $('i', a).getBoundingClientRect(), b = jacks.getBoundingClientRect();
      c.tx = r.left - b.left + r.width / 2; c.ty = r.top - b.top + r.height / 2;
      cable.classList.add('is-on');
      sound.tick();
      if (!c.raf) c.raf = requestAnimationFrame(step);
    });
  }
  jacks.addEventListener('pointerleave', () => cable.classList.remove('is-on'));
}
