// How long somebody waits, and how many presses a minute this computer can do, in the real room:
//
//   bash scripts/judge-setup.sh install small && node tests/judge/measure.mjs
//
// JUDGE_TEST_PEOPLE  how many press at the same moment (100)      JUDGE_TEST_TIMES  how often each language runs alone (5)
// JUDGE_TEST_CORES   the API and the judge stay on these cores, like 0,1 (Linux). The rooms do what their slice says:
//                    systemctl set-property --runtime sidjudge.slice AllowedCPUs=0-1

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import os from 'node:os';
import * as code from './code.mjs';
import { quit, sleep, startStack } from './stack.mjs';

const PEOPLE = Number(process.env.JUDGE_TEST_PEOPLE) || 100, TIMES = Number(process.env.JUDGE_TEST_TIMES) || 5;
const CORES = process.env.JUDGE_TEST_CORES, real = { JUDGE_TEST_ROOM: '', JUDGE_SLOTS: '', JUDGE_FREE_MB: '', JUDGE_OTHERS_BUSY: '', JUDGE_API_LAG_MS: '', JUDGE_FENCE_MS: '', JUDGE_START_MS: '', JUDGE_BEAT_MS: '' };
for (const key of ['XDG_RUNTIME_DIR', 'DBUS_SESSION_BUS_ADDRESS', 'USER', 'LOGNAME', 'JUDGE_SLOTS']) if (process.env[key]) real[key] = process.env[key];
const PROGRAMS = { js: code.GOOD, ts: code.GOOD_TS, python: code.GOOD_PY, java: code.GOOD_JAVA, cpp: code.GOOD_CPP };
const mark = { python: '#' };
let nth = 0;
const fresh = (lang) => `${PROGRAMS[lang]}\n${mark[lang] ?? '//'} ${++nth}-${Date.now()}`;

const sorted = (list) => [...list].sort((a, b) => a - b), at = (list, part) => sorted(list)[Math.min(list.length - 1, Math.floor(list.length * part))];
const middle = (list) => Math.round(at(list, 0.5)), ms = (v) => String(Math.round(v)).padStart(7);
const most = ({ pid }) => { try { return Math.round(/VmHWM:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'))[1] / 1024); } catch { return '?'; } };
const show = (list) => `${at(list, 0.5).toFixed(1)} ms, 99 of 100 in ${at(list, 0.99).toFixed(1)}, at most ${at(list, 1).toFixed(1)}`;
const last = (events) => events.findLast((e) => e.type === 'done' || e.type === 'failed');

const stack = await startStack({ env: real });
if (CORES) for (const { pid } of [stack.api, stack.judge]) execFileSync('taskset', ['-a', '-cp', CORES, String(pid)]);
let bad = 0;
try {
  const info = (await stack.person().call('GET', '/languages')).data, ready = info.languages.filter((l) => l.ready && PROGRAMS[l.id]).map((l) => l.id);
  console.log(`${CORES ? `cores ${CORES} of ${os.cpus().length}` : `${os.cpus().length} cores`}, ${Math.round(os.totalmem() / 2 ** 30)} GB, ${info.queue.slots} slots now, languages: ${ready.join(' ')}`);
  /** One press, and when what came. */
  async function one(person, body) {
    const from = Date.now(), { id, position, estimateMs } = await person.post(body), took = Date.now() - from, events = await person.watch(id), end = last(events), tests = events.filter((e) => e.type === 'test');
    if (end?.verdict !== 'accepted') { bad += 1; console.log(`  ${body.lang}: ${JSON.stringify(end).slice(0, 400)}`); }
    // What the page showed: each figure stands until the next one comes.
    const begun = events.find((e) => e.type === 'compiling')?.came, told = events.filter((e) => e.type === 'queued' && e.came < begun).map((e) => e.came + e.estimateMs), after = events.findLast((e) => e.type === 'queued' && e.came <= from + 1000);
    return { later: begun > from + 1000 && after ? begun - after.came - after.estimateMs : null, grew: told.length ? Math.max(...told) - told[0] : 0, lang: body.lang, took, position, estimateMs, begun: events.find((e) => e.type === 'compiling')?.came - from, first: tests[0]?.came - from, end: end?.came - from, compile: end?.compileMs, ms: end?.ms, memory: end?.memory, tests: tests.length };
  }

  for (const kind of ['run', 'submit']) {
    console.log(`\n${kind}, alone, the middle of ${TIMES}, ms after the press\n  language  in line  begins  compiled in  first test  last test  tests  its own ms  its MB`);
    for (const lang of ready) {
      const all = [];
      for (let i = 0; i < TIMES; i++) all.push(await one(stack.person(), { lang, slug: code.SLUG, kind, code: fresh(lang) }));
      const of = (key) => middle(all.map((a) => a[key]));
      console.log(`  ${lang.padEnd(8)} ${ms(of('took'))} ${ms(of('begun'))}      ${ms(of('compile'))}     ${ms(of('first'))}    ${ms(of('end'))}   ${String(all[0].tests).padStart(4)}     ${ms(of('ms'))} ${ms(of('memory') / 2 ** 20)}`);
    }
  }
  console.log('\nSubmit after Run with the same program, ms from the press to the last test, and without a Run before it');
  for (const lang of ready) {
    const all = [[], []];
    for (let i = 0; i < TIMES; i++) {
      const text = fresh(lang), me = stack.person(), submit = { lang, slug: code.SLUG, kind: 'submit' };
      await one(me, { lang, slug: code.SLUG, kind: 'run', code: text });
      all[0].push((await one(me, { ...submit, code: text })).end);
      all[1].push((await one(me, { ...submit, code: fresh(lang) })).end);
    }
    console.log(`  ${lang.padEnd(8)} ${ms(middle(all[0]))} ${ms(middle(all[1]))}`);
  }
  const again = { lang: ready[0], slug: code.SLUG, kind: 'submit', code: fresh(ready[0]) };
  await one(stack.person(), again);
  console.log(`\nthe same program once more: ${(await one(stack.person(), again)).end} ms`);

  // Everybody at once, each with another language than the one beside them.
  const site = async (list) => { const from = performance.now(); await (await fetch(`http://127.0.0.1:${stack.port}/api/health`)).arrayBuffer(); list.push(performance.now() - from); };
  const ours = async (list) => { const from = performance.now(); await stack.person().call('GET', '/languages'); list.push(performance.now() - from); };
  const quiet = [], busy = [], line = [];
  for (let i = 0; i < 200; i++) { await site(quiet); await sleep(10); }
  let asking = true;
  const asked = Promise.all([[site, busy], [ours, line]].map(async ([ask, list]) => { while (asking) { await ask(list); await sleep(20); } }));
  const from = Date.now(), all = await Promise.all(Array.from({ length: PEOPLE }, (_, i) => one(stack.person(), { lang: ready[i % ready.length], slug: code.SLUG, kind: 'submit', code: fresh(ready[i % ready.length]) })));
  const whole = Date.now() - from;
  asking = false;
  await asked;
  const off = all.map((a) => a.begun - a.estimateMs), seen = all.filter((a) => a.later !== null).map((a) => a.later);
  console.log(`\n${PEOPLE} people press Submit at the same moment
  all in the line after ${at(all.map((a) => a.took), 1)} ms, the first has a result after ${at(all.map((a) => a.end), 0)} ms, half of them after ${middle(all.map((a) => a.end))} ms, the last after ${whole} ms
  ${(PEOPLE / (whole / 60_000)).toFixed(1)} presses a minute
  the middle and the last result of each language: ${ready.map((l) => { const mine = all.filter((a) => a.lang === l).map((a) => a.end); return `${l} ${middle(mine)} and ${at(mine, 1)}`; }).join(', ')}
  the time told at the press was off by ${middle(off.map(Math.abs))} ms in the middle, at most ${Math.round(at(off, 1))} ms too short and ${Math.round(-at(off, 0))} ms too long
  the time it showed a second after the press was off by ${middle(seen.map(Math.abs))} ms in the middle, at most ${Math.round(at(seen, 1))} ms too short and ${Math.round(-at(seen, 0))} ms too long (${seen.length} still waited)
  while somebody waited the end of it moved away by ${middle(all.map((a) => a.grew))} ms in the middle, at most ${Math.round(at(all.map((a) => a.grew), 1))}
  the rest of the site answers in ${show(quiet)}; meanwhile in ${show(busy)}
  this section meanwhile in ${show(line)}
  the most memory: the judge ${most(stack.judge)} MB, the API ${most(stack.api)} MB`);
  if (/Error|broke|could not/i.test(stack.judge.log)) console.log(`\nwhat the judge said\n${stack.judge.log.slice(-3000)}`);
  await quit(stack.judge);
} finally { await stack.close(); }
console.log(bad ? `\n${bad} presses without the result they should have` : '\nevery press had its result');
process.exit(bad ? 1 : 0);
