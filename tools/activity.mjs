// 깃허브 두 계정의 기여 달력을 합쳐 data/activity.json으로 쓴다.
// 입력은 gh api graphql 응답 파일들. 사용: node tools/activity.mjs a.json b.json
import { readFileSync, writeFileSync } from 'node:fs';
const by = new Map();
let commits = 0, pulls = 0;
for (const file of process.argv.slice(2)) {
  const c = JSON.parse(readFileSync(file, 'utf8')).data.user.contributionsCollection;
  commits += c.totalCommitContributions;
  pulls += c.totalPullRequestContributions;
  for (const d of c.contributionCalendar.weeks.flatMap((w) => w.contributionDays))
    if (d.contributionCount) by.set(d.date, (by.get(d.date) ?? 0) + d.contributionCount);
}
const days = [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1));
const total = days.reduce((s, d) => s + d[1], 0);
const out = { from: '2026-05-11', to: '2026-12-31', total, commits, pulls, days };
writeFileSync(new URL('../data/activity.json', import.meta.url), JSON.stringify(out) + '\n');
console.log({ total, commits, pulls, active: days.length, first: days[0], last: days.at(-1) });
