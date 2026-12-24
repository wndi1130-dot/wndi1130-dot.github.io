// 소리는 전부 그 자리에서 합성한다. 켜기 전에는 오디오 장치를 열지 않는다.

let ctx, out, hissGain, hissBand;
let on = false;

function boot() {
  if (ctx) return;
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = 0;
  const limit = ctx.createDynamicsCompressor();
  out.connect(limit).connect(ctx.destination);

  // 방송국 사이의 잡음
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  hissBand = ctx.createBiquadFilter();
  hissBand.type = 'bandpass'; hissBand.frequency.value = 1800; hissBand.Q.value = 0.7;
  hissGain = ctx.createGain(); hissGain.gain.value = 0;
  src.connect(hissBand).connect(hissGain).connect(out);
  src.start();
}

export const sound = {
  get on() { return on; },
  async set(v) {
    on = v;
    if (v) { boot(); await ctx.resume(); }
    if (ctx) out.gain.setTargetAtTime(v ? 0.5 : 0, ctx.currentTime, 0.05);
    if (!v && ctx) setTimeout(() => { if (!on) ctx.suspend(); }, 400);   // 소리가 잦아든 뒤 장치를 놓는다
  },
  hiss(amount, pos) {
    if (!on) return;
    hissGain.gain.setTargetAtTime(amount * 0.16, ctx.currentTime, 0.04);
    hissBand.frequency.setTargetAtTime(900 + pos * 3200, ctx.currentTime, 0.05);
  },
  tone(freq, at = 0, len = 0.12, vol = 0.2, type = 'triangle') {
    if (!on) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + len + 0.02);
  },
  lock(award) {
    this.tone(award ? 660 : 440, 0, 0.09, 0.16, 'square');
    this.tone(award ? 990 : 660, 0.08, award ? 0.34 : 0.14, 0.14, 'square');
  },
  tick() { this.tone(2100, 0, 0.018, 0.06, 'square'); },
};

// 다섯 음 음계에서 0..1 값을 음높이로
export function pitch(v) {
  const scale = [0, 3, 5, 7, 10];
  const n = Math.round(v * 14);
  return 146.83 * 2 ** ((Math.floor(n / 5) * 12 + scale[n % 5]) / 12);
}
