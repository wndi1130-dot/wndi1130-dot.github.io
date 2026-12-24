// 도트 장면 위에 움직임을 얹는다. 도트 한 칸 단위로만 그리고, 1초에 열 번만 고친다.
// 자료의 좌표는 모두 도트 칸이다. on: [시작, 끝]은 한 바퀴(secs) 안의 비율.
import { $$, still } from './page.js';

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const rnd = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const within = (t, on) => !on || (t >= on[0] && t < on[1]);

// 말풍선 안에 들어가는 7x7 그림
const ICONS = {
  no: ['x.....x', '.x...x.', '..x.x..', '...x...', '..x.x..', '.x...x.', 'x.....x'],
  yes: ['.......', '......x', '.....xx', 'x...xx.', 'xx.xx..', '.xxx...', '..x....'],
  bang: ['...x...', '...x...', '...x...', '...x...', '...x...', '.......', '...x...'],
  ask: ['.xxx...', 'x...x..', '....x..', '...x...', '..x....', '.......', '..x....'],
  hold: ['.......', '.......', '.......', 'x..x..x', '.......', '.......', '.......'],
  heart: ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'],
  lo: ['.....oo', '.....oo', '..oo.oo', '..oo.oo', 'xxoo.oo', 'xxoo.oo', 'xxoo.oo'],
  hi: ['.....xx', '.....xx', '..xx.xx', '..xx.xx', 'xxxx.xx', 'xxxx.xx', 'xxxx.xx'],
  plus: ['.......', '...x...', '...x...', '.xxxxx.', '...x...', '...x...', '.......'],
};
const INK = { lo: '#35516e', hi: '#c85a00', no: '#d2452e', yes: '#2f7d4a', bang: '#d2452e', ask: '#35516e', hold: '#5d5a55', heart: '#d2452e', plus: '#2f7d4a' };

export class Scene {
  constructor(img, spec) {
    this.w = spec.w; this.h = spec.h; this.secs = spec.secs || 8; this.fx = spec.fx || [];
    this.z = Math.max(1, Math.round(this.w / 160));
    const view = img.parentElement;
    const cv = this.cv = document.createElement('canvas');
    cv.width = this.w; cv.height = this.h; cv.className = 'dots__fx'; cv.setAttribute('aria-hidden', 'true');
    this.g = cv.getContext('2d');
    this.base = this.read(img);
    this.fx.forEach((f, i) => { f.seed = i * 97 + 5; if (f.box && ['glow', 'dim', 'leds'].includes(f.t)) f.hits = this.lit(f); });
    view.append(cv);
  }

  /** 키워 둔 그림을 도트 한 칸에 한 점씩 되읽는다 */
  read(img) {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, this.w, this.h);
    return g.getImageData(0, 0, this.w, this.h).data;
  }

  /** 상자 안에서 호박색으로 켜진 칸을 찾는다 */
  lit({ box: [bx, by, bw, bh], min = 150, warm = 40 }) {
    const out = [];
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) {
      const i = (y * this.w + x) * 4, [r, g, b, a] = this.base.subarray(i, i + 4);
      if (a && r >= min && r - b >= warm && r >= g) out.push(x, y);
    }
    return out;
  }

  dot(x, y, c, a = 1) {
    this.g.globalAlpha = a; this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  draw(sec) {
    const t = (sec % this.secs) / this.secs;
    this.g.clearRect(0, 0, this.w, this.h);
    for (const f of this.fx) if (within(t, f.on)) this[f.t]?.(f, t, sec);
    this.g.globalAlpha = 1;
  }

  /** 켜진 칸이 천천히 숨쉬거나 깜박인다 */
  glow(f, t, sec) {
    const wave = f.hz ? Math.round((0.5 + 0.5 * Math.sin(sec * f.hz * 6.283 + f.seed)) * 4) / 4 : 1;
    const a = (f.amp ?? 0.4) * wave;
    if (a > 0.02) this.paint(f.hits, f.c ?? '#fff0d8', a);
  }
  /** 켜진 칸을 꺼진 색으로 덮는다 */
  dim(f) { this.paint(f.hits, f.c ?? '#1a120c', f.amp ?? 0.75); }
  paint(hits, c, a) {
    this.g.globalAlpha = a; this.g.fillStyle = c;
    for (let i = 0; i < hits.length; i += 2) this.g.fillRect(hits[i], hits[i + 1], 1, 1);
  }

  rain({ box: [x, y, w, h], n = 30, c = '#a9b8c6', dx = -0.35, v = 46, seed }, t, sec) {
    for (let i = 0; i < n; i++) {
      const p = (rnd(seed + i) + (sec * v * (0.8 + 0.4 * rnd(i + 3))) / h) % 1;
      const px = x + rnd(seed + i * 7.3) * w + p * h * dx, py = y + p * h;
      this.dot(px, py, c, 0.85); this.dot(px, py - 1, c, 0.6); this.dot(px - dx, py - 2, c, 0.3);
    }
  }

  motes({ box: [x, y, w, h], n = 16, c = '#ffb768', v = 2.2, seed }, t, sec) {
    for (let i = 0; i < n; i++) {
      const px = x + ((rnd(seed + i) * w + sec * v * (rnd(i + 9) - 0.3)) % w + w) % w;
      const py = y + ((rnd(seed + i * 5) * h - sec * v * (0.3 + rnd(i))) % h + h) % h;
      this.dot(px, py, c, 0.25 + 0.6 * Math.abs(Math.sin(sec * 0.9 + i * 2.1)));
    }
  }

  /** 점 하나하나가 따로 깜박이는 작은 불빛 */
  leds({ hits, c = '#2a1a10', hz = 1.4, seed }, t, sec) {
    for (let i = 0; i < hits.length; i += 2) {
      if (rnd(seed + i + Math.floor(sec * hz + rnd(i) * 9)) > 0.55) this.dot(hits[i], hits[i + 1], c, 0.8);
    }
  }

  /** 길을 따라 움직이는 빛 */
  run({ path, on = [0, 1], c = '#ffe2b8', size = 2 * this.z, tail = 7 }, t) {
    const p = (t - on[0]) / (on[1] - on[0]);
    const seg = path.slice(1).map(([x, y], i) => Math.hypot(x - path[i][0], y - path[i][1]));
    const all = seg.reduce((a, b) => a + b, 0);
    for (let k = tail; k >= 0; k--) {
      let d = p * all - k * 1.8 * this.z;
      if (d < 0) continue;
      let i = 0; while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
      const u = Math.min(1, d / seg[i]), [ax, ay] = path[i], [bx, by] = path[i + 1];
      this.g.globalAlpha = 1 - k / (tail + 1); this.g.fillStyle = c;
      const s = k ? Math.max(1, size - 1) : size + 1;
      this.g.fillRect(Math.round(ax + (bx - ax) * u - s / 2), Math.round(ay + (by - ay) * u - s / 2), s, s);
    }
  }

  /** 네 꼭짓점 안을 물들인다 */
  tint({ poly, on = [0, 1], c = '#ff9a3c', amp = 0.4, hz }, t, sec) {
    const a = hz ? amp * (0.45 + 0.55 * (Math.round((0.5 + 0.5 * Math.sin(sec * hz * 6.283)) * 3) / 3)) : amp;
    const ys = poly.map((p) => p[1]);
    this.g.globalAlpha = a; this.g.fillStyle = c;
    for (let y = Math.ceil(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      poly.forEach(([ax, ay], i) => {
        const [bx, by] = poly[(i + 1) % poly.length];
        if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      });
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) this.g.fillRect(Math.round(xs[i]), y, Math.round(xs[i + 1]) - Math.round(xs[i]), 1);
    }
  }

  /** 말풍선이 톡 올라온다. 도트가 잔 그림에서는 두 배로 그린다 */
  icon({ k, at: [x, y], on = [0, 1] }, t) {
    const up = Math.min(1, ((t - on[0]) * this.secs) / 0.25), z = this.z, g = this.g;
    const X = Math.round(x - 6.5 * z), Y = Math.max(0, Math.round(y - 15 * z + (1 - up) * 4 * z));
    const put = (c, ...r) => { g.fillStyle = c; g.fillRect(X + r[0] * z, Y + r[1] * z, r[2] * z, r[3] * z); };
    g.globalAlpha = 1;
    put('#0b0b0c', 0, 1, 13, 11); put('#0b0b0c', 1, 0, 11, 13); put('#0b0b0c', 5, 12, 3, 3);
    put('#f6efe2', 1, 1, 11, 11); put('#f6efe2', 6, 12, 1, 2);
    ICONS[k].forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') put(ch === 'x' ? INK[k] : '#d3cab9', 3 + i, 3 + j, 1, 1); }));
  }
}

export function scenes() {
  for (const img of $$('img[data-fx]')) {
    let scene, timer = 0, at = 0, seen = false;
    const spec = JSON.parse(img.dataset.fx);
    if (!spec.fx?.length) continue;
    const boot = async () => {
      try { await img.decode(); } catch { return; }
      if (!seen || timer) return;   // 그림을 푸는 사이에 지나쳤거나 이미 돌고 있다
      scene ??= new Scene(img, spec);
      if (still()) { scene.draw(at || (spec.still ?? 0.9) * scene.secs); return; }
      timer = setInterval(() => { if (!document.hidden) scene.draw((at += 0.1)); }, 100);
    };
    const stop = () => { clearInterval(timer); timer = 0; };
    new IntersectionObserver((es) => {
      seen = es.at(-1).isIntersecting;
      if (seen) boot(); else stop();
    }, { rootMargin: '80px' }).observe(img);
    addEventListener('motion', () => { stop(); if (seen) boot(); });
  }
}
