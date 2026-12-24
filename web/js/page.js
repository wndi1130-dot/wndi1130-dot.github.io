// 모든 쪽이 함께 쓰는 동작: 마감, 소리 스위치, 판 기울임, 그림 켜기.
import { sound } from './sound.js';

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const root = document.documentElement;
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 저장 못 해도 이번 화면에는 적용된다 */ } };
const kept = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

/** 움직임을 멈춰야 하는지. 운영체제에서 줄였거나 윗줄 스위치로 껐을 때 */
export const still = () => calm.matches || root.dataset.motion === 'off';

/* 마감 */
const inputs = $$('input[name="finish"]');
function dress(value) {
  root.dataset.finish = value;
  for (const i of inputs) i.checked = i.value === value;
  $('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--bg').trim();
}
dress(root.dataset.finish);
for (const input of inputs) input.addEventListener('change', () => {
  keep('finish', input.value);
  dress(input.value);
  sound.tick();
  dispatchEvent(new Event('finish'));
});

/* 움직임 */
const mv = $('[data-move]');
function move(on) {
  root.dataset.motion = on ? 'on' : 'off';
  mv?.setAttribute('aria-pressed', String(on));
}
move(root.dataset.motion !== 'off');
if (mv) mv.hidden = calm.matches;
mv?.addEventListener('click', () => {
  const on = root.dataset.motion === 'off';
  keep('motion', on ? 'on' : 'off');
  move(on);
  dispatchEvent(new Event('motion'));
});

/* 뒤로 가기로 되살아난 쪽은 그사이 바뀐 설정을 다시 입힌다 */
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  const f = kept('finish'), m = kept('motion') !== 'off';
  if (f && f !== root.dataset.finish && inputs.some((i) => i.value === f)) { dress(f); dispatchEvent(new Event('finish')); }
  if (m !== (root.dataset.motion !== 'off')) { move(m); dispatchEvent(new Event('motion')); }
});

/* 윗줄은 맨 위에서만 비워 둔다 */
const top = () => root.classList.toggle('is-scrolled', scrollY > 16);
addEventListener('scroll', top, { passive: true });
top();

/* 소리 */
const sw = $('[data-sound]');
sw?.addEventListener('click', async () => {
  const next = sw.getAttribute('aria-pressed') !== 'true';
  sw.setAttribute('aria-pressed', next);
  await sound.set(next);
  if (next) sound.lock(true);
});

/* 판 기울임 */
if (!calm.matches && matchMedia('(hover: hover)').matches) {
  for (const el of $$('[data-tilt]')) {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--rx', (((e.clientX - r.left) / r.width) * 2 - 1) * 6);
      el.style.setProperty('--ry', (1 - ((e.clientY - r.top) / r.height) * 2) * 6);
      el.style.setProperty('--lit', 1);
    });
    el.addEventListener('pointerleave', () => { for (const p of ['--rx', '--ry', '--lit']) el.style.setProperty(p, 0); });
  }
}

/* 화면에 들어올 때 한 번 */
export function onSeen(el, fn, threshold = 0.3) {
  if (!el) return;
  new IntersectionObserver((es, ob) => {
    if (es.some((e) => e.isIntersecting)) { ob.disconnect(); fn(el); }
  }, { threshold }).observe(el);
}

/* 그림은 조명이 켜지듯 밝아지고, 영상은 보일 때만 돈다 */
if (!calm.matches) {
  for (const s of $$('.shot')) {
    if (s.getBoundingClientRect().top < innerHeight) continue;
    s.classList.add('is-dark');
    onSeen(s, () => s.classList.remove('is-dark'), 0.12);
  }
  for (const v of $$('video')) {
    let seen = false;
    const run = () => { if (seen && !still()) v.play().catch(() => {}); else v.pause(); };
    new IntersectionObserver((es) => { seen = es.at(-1).isIntersecting; run(); }, { threshold: 0.4 }).observe(v);
    addEventListener('motion', run);
  }
}
