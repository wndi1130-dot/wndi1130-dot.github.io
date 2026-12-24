// 수상작 장면의 밑그림을 버텍스에서 받는다.
//   새로 받기: node tools/scenes_gen.mjs <폴더> <꼬리표> [작품 id ...]
//   고쳐 받기: node tools/scenes_gen.mjs <폴더> <꼬리표> --from <원본 꼬리표> [작품 id ...]
// 요금이 드는 호출이다. VERTEX_PROJECT가 있어야 하고, gcloud로 로그인돼 있어야 한다.
import fs from 'node:fs';
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const [out, tag] = args.splice(0, 2);
const from = args[0] === '--from' ? args.splice(0, 2)[1] : null;
const { style, scenes, edit, edits } = JSON.parse(fs.readFileSync(new URL('./scenes.json', import.meta.url), 'utf8'));
const token = execSync('gcloud auth application-default print-access-token', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
const project = process.env.VERTEX_PROJECT;
if (!project) throw new Error('VERTEX_PROJECT에 구글 클라우드 프로젝트를 적어 주세요');
const url = 'https://aiplatform.googleapis.com/v1/projects/' + project + '/locations/global/publishers/google/models/' + (process.env.MODEL ?? 'gemini-3-pro-image') + ':generateContent';

async function one(id) {
  const parts = from
    ? [{ inlineData: { mimeType: 'image/png', data: fs.readFileSync(`${out}/${id}-${from}.png`).toString('base64') } }, { text: edit + (edits[id] ?? '') }]
    : [{ text: style + scenes[id] }];
  const body = { contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '4:3', imageSize: '2K' } } };
  const r = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(170000) });
  const j = await r.json();
  const p = j.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
  if (!p) return `${id}: 실패 ${r.status} ${JSON.stringify(j.error?.message ?? j.candidates?.[0]?.finishReason ?? '').slice(0, 160)}`;
  const f = `${id}-${tag}.${p.inlineData.mimeType.includes('png') ? 'png' : 'jpg'}`;
  fs.writeFileSync(`${out}/${f}`, Buffer.from(p.inlineData.data, 'base64'));
  return `${id}: ${f}`;
}

const left = args.length ? [...args] : Object.keys(scenes);
// 몰리면 429가 온다. 두 줄로만 보내고, 거절되면 쉬었다가 같은 장면을 다시 보낸다.
async function lane() {
  for (let id; (id = left.shift()); ) {
    for (let k = 0; k < 16; k++) {
      const r = await one(id).catch(e => `${id}: ${e.name}`);
      if (!r.includes('429')) { console.log(r); break; }
      if (k === 15) console.log(r); else await new Promise(f => setTimeout(f, Math.min(40000, 8000 + 5000 * k) + Math.random() * 4000));
    }
  }
}
await Promise.all([lane(), lane()]);
