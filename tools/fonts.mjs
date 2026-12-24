// 사이트에 실제로 쓰는 글자만 남겨 글꼴을 줄인다. pyftsubset(fonttools)을 부른다.
// 사용: node tools/fonts.mjs <Pretendard 가변 글꼴>
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const src = process.argv[2];
if (!src) throw new Error('Pretendard 가변 글꼴 경로를 적어 주세요');
const root = fileURLToPath(new URL('..', import.meta.url));
const seen = new Set();
const walk = (d) => readdirSync(d).forEach((n) => {
  const p = join(d, n);
  if (statSync(p).isDirectory()) walk(p);
  else if (/\.(html|js|json|txt)$/.test(n)) for (const c of readFileSync(p, 'utf8')) seen.add(c);
});
for (const d of ['data', 'web/tpl', 'web/js']) walk(join(root, d));
for (let c = 32; c < 127; c++) seen.add(String.fromCharCode(c));
for (const c of '·—–…‘’“”「」→←↑↓×÷©®℃㎡µ%') seen.add(c);
const list = join(tmpdir(), 'folio-glyphs.txt');
writeFileSync(list, [...seen].filter((c) => c > ' ').join('') + ' ');
const dst = join(root, 'web/fonts/pretendard.woff2');
execFileSync('pyftsubset', [src, `--text-file=${list}`, '--flavor=woff2', `--output-file=${dst}`, '--layout-features=*'], { stdio: 'inherit' });
console.log('글자', seen.size, Math.round(statSync(dst).size / 1024) + 'KB');
