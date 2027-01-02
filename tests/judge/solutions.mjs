// Our own solutions through the real judge: is each of them accepted, and how near does it come to its limit?
//
//   bash scripts/judge-setup.sh install small && node tests/judge/solutions.mjs <language> [--only=part of a slug] [--part=2/3]
//
// tests/judge/solutions.json: { slug: { <language>: code, slow?: { <approach>: { <language>: code } },
// says?: { <approach>: { <language>: [names of the tests that call it too slow] } } } }. Of the slow ones each
// has to be stopped, for its time or its memory. One that ends with a fault of its own, like a number that got too large, is
// told and isn't red. Without a room, or when a language isn't there, this ends with 1: nothing was proved.
// SOLUTIONS_MINUTES  nothing new begins after so many minutes (25). What wasn't reached is counted and makes it red.
// --row              only the solutions of the questions that are new in this row: neither the older ones nor the slow ways.
// For each solution one line WAIT: the counted time of all tests, the largest of them, the whole press from its first moment
// to its last, as a visitor waits for it without a line, and its largest memory.
// --version=3.10     with this version of the language instead of the usual one. --slugs=a,b: only these questions, and no slow ways.
// JUDGE_TEST_CORES   the API and the judge stay on these cores, like 0,1 (Linux). The rooms do what their slice says.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { quit, startStack } from './stack.mjs';

const [lang] = process.argv.slice(2).filter((a) => !a.startsWith('--')), only = process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? '', [part, parts] = (process.argv.find((a) => a.startsWith('--part='))?.slice(7) ?? '1/1').split('/').map(Number);
const said = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1], version = said('version'), SLUGS = said('slugs')?.split(',');
const ROW = process.argv.includes('--row') || !!SLUGS, CORES = process.env.JUDGE_TEST_CORES, TEST = process.env.SOLUTIONS_ROOM === 'made-up';
const real = { JUDGE_TEST_ROOM: '', JUDGE_SLOTS: '', JUDGE_FREE_MB: '', JUDGE_OTHERS_BUSY: '', JUDGE_API_LAG_MS: '', JUDGE_FENCE_MS: '', JUDGE_START_MS: '', JUDGE_BEAT_MS: '' };
for (const key of ['XDG_RUNTIME_DIR', 'DBUS_SESSION_BUS_ADDRESS', 'USER', 'LOGNAME', 'JUDGE_SLOTS']) if (process.env[key]) real[key] = process.env[key];
const jobs = Object.entries(JSON.parse(fs.readFileSync(new URL('solutions.json', import.meta.url), 'utf8'))).filter(([slug, { older }]) => (SLUGS ? SLUGS.includes(slug) : slug.includes(only) && !(ROW && older)))
  .flatMap(([slug, { slow = {}, says = {}, older, ...codes }]) => [
    ...(codes[lang] ? [{ slug, older, code: codes[lang] }] : []),
    ...Object.entries(slow).flatMap(([id, by]) => (by[lang] && !ROW ? [{ slug, slow: id, says: says[id]?.[lang] ?? [], code: by[lang] }] : [])),
  ]).sort((a, b) => !!a.slow - !!b.slow).filter((_, i) => i % parts === part - 1);      // the solutions first
if (!jobs.length) { console.log('NOT RUN: there is no solution for this.'); process.exit(1); }

const stack = await startStack({ env: { JUDGE_ALL_SECONDS_PER_DAY: '1000000', ...(TEST ? {} : real) } }), seen = [], from = Date.now(), ends = from + 60_000 * (Number(process.env.SOLUTIONS_MINUTES) || 25);
if (CORES) for (const { pid } of [stack.api, stack.judge]) execFileSync('taskset', ['-a', '-cp', CORES, String(pid)]);
try {
  const info = (await stack.person().call('GET', '/languages')).data;
  if (!info.languages.find((l) => l.id === lang)?.ready) { console.log(`NOT RUN: ${lang} is not there.`); await stack.close(); process.exit(1); }
  const left = [...jobs];
  const person = async () => {
    for (let job = left.shift(); job && Date.now() < ends; job = left.shift()) {
      let events;
      try { events = await stack.person().press({ lang, ...(version && { version }), slug: job.slug, kind: 'submit', code: job.code }); } catch (err) { seen.push({ ...job, verdict: `broke: ${err.message.slice(0, 200)}`, part: 0 }); continue; }
      const end = events.findLast((e) => e.type === 'done' || e.type === 'failed'), tests = events.filter((e) => e.type === 'test');
      const most = tests.filter((t) => t.ms != null && t.limit).sort((a, b) => b.ms / b.limit - a.ms / a.limit)[0];
      seen.push({ ...job, verdict: end?.verdict ?? `no end: ${JSON.stringify(end ?? null).slice(0, 200)}`, tests: tests.length, name: most?.name, ms: most?.ms, limit: most?.limit, part: most ? most.ms / most.limit : 0, full: tests.filter((t) => t.memory != null).sort((a, b) => b.memory - a.memory)[0], last: tests.at(-1), took: end?.took, sum: tests.reduce((ms, t) => ms + (t.ms ?? 0), 0), through: tests.filter((t) => t.status === 'right' && job.says?.includes(t.name)) });
      if (seen.length % 50 === 0) console.log(`${seen.length} of ${jobs.length}, ${Math.round((Date.now() - from) / 1000)} s`);
    }
  };
  await Promise.all([person(), person(), person()]);
} finally { await quit(stack.judge); await stack.close(); }

const { slugs } = JSON.parse(fs.readFileSync(new URL('../../services/judge/shared/list.json', import.meta.url), 'utf8'));
const line = (s) => `${s.slug}${s.slow ? ` (slow way: ${s.slow})` : ''}: ${s.verdict}, ${s.ms == null ? 'no time' : `${Math.round(s.ms)} of ${s.limit} ms, ${Math.round(s.part * 100)} %, in "${s.name}"`}`;
// The verdict is that of the first test that went wrong. After a fault the judge goes on, and the last test can be right again.
const STOPPED = { time: 'slow', memory: 'memory', error: 'error' };
const reached = seen.length, good = seen.filter((s) => !s.slow), red = [...good.filter((s) => s.verdict !== 'accepted'), ...seen.filter((s) => s.slow && !STOPPED[s.verdict])];
console.log(`\n${lang}${version ? ` ${version}` : ''}: ${good.length} solutions, ${seen.length - good.length} slow ways, ${Math.round((Date.now() - from) / 1000)} s\n\nNearest to their limit:`);
for (const s of good.filter((g) => g.verdict === 'accepted').sort((a, b) => b.part - a.part)) console.log(`  ${line(s)}`);
const mb = (s) => (s.full?.memory ?? 0) / 1048576, most = (s) => slugs[s.slug]?.memory ?? 256;
console.log('\nNearest to their memory:'); for (const s of good.filter((g) => g.full).sort((a, b) => mb(b) / most(b) - mb(a) / most(a)).slice(0, 30)) console.log(`  ${s.slug}: ${Math.round(mb(s))} of ${most(s)} MB, ${Math.round((100 * mb(s)) / most(s))} %, in "${s.full.name}"`);
console.log(`\nThe whole press beside the counted time:`); for (const s of good) console.log(`WAIT ${[s.slug, s.older ? 'older' : 'row', Math.round(s.sum), Math.round(s.ms ?? 0), s.took ?? '', Math.round(mb(s)), s.verdict].join(' | ')}`);
const third = good.filter((s) => s.part > 1 / 3); console.log(`\nOver a third of their limit: ${third.length}`); for (const s of third) console.log(`  ${line(s)}`);
const half = good.filter((s) => s.part > 0.5); console.log(`\nOver half of their limit: ${half.length}`); for (const s of half) console.log(`  ${line(s)}`);
const ended = (status) => seen.filter((s) => s.slow && STOPPED[s.verdict] === status), own = ended('error');
console.log(`\nSlow ways that were stopped: ${ended('slow').length} for their time, ${ended('memory').length} for their memory. With a fault of their own: ${own.length}`); for (const s of own) console.log(`  ${line(s)} ${String(s.last.fault?.text ?? '').slice(0, 160)}`);
const claimed = seen.flatMap((s) => (s.through ?? []).map((t) => ({ s, t })));
console.log(`\nA test calls it too slow, and it got through that test: ${claimed.length}`); for (const { s, t } of claimed) console.log(`THROUGH ${[s.slug, t.name, s.slow, lang, `${Math.round(t.ms)} of ${t.limit} ms`, s.verdict].join(' | ')}`);
console.log(`\n${red.length} red, ${jobs.length - reached} not reached`); for (const s of red) console.log(`RED ${line(s)} ${s.last ? JSON.stringify({ n: s.last.n, name: s.last.name, status: s.last.status, fault: s.last.fault }).slice(0, 300) : ''}`);
process.exit(red.length || seen.length !== jobs.length ? 1 : 0);
