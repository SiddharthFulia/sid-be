// Proves by stress that a restart loses nothing: work of every kind from many visitors, and the
// server restarted in the middle of it, again and again. At the end every order is counted. It
// was done exactly once, or its visitor was told in plain words, or the test is red.
//
//   node tests/drain/stress.mjs                          about 12 minutes: 50 normal and 50 force restarts, then the scenes
//   node tests/drain/stress.mjs --seed 7f3a              the same orders and the same moments again
//   node tests/drain/stress.mjs --normal 5 --force 5     fewer restarts          --only join,chat   only these kinds
//   node tests/drain/stress.mjs --table                  each kind by itself in the middle of a restart, as a table
//   node tests/drain/stress.mjs --scenes disk,poison     only these scenes        --scenes none     none of them
//
// ffmpeg and ffprobe have to be in the PATH. Nothing outside this computer is asked (preload.mjs).
// PORT (4179) and the two after it are used for each lane; --lanes 2 runs two servers at once.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { HOME, startStand } from './stand.mjs';
import { Cut, Refused } from './work.mjs';
import { markOf } from './outside.mjs';
import { scenes } from './scenes.mjs';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((a) => { const [k, ...v] = a.trim().split(/[ =]+/); return [k, v.join(' ') || 'yes']; }));
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const PORT = Number(args.port ?? process.env.PORT ?? 4179), LANES = Number(args.lanes ?? 1), lane = Number(args.lane ?? 0);
// It starts and ends processes all the time and takes the whole processor, so its place is GitHub's machine.
if (process.env.GITHUB_ACTIONS !== 'true' && process.env.STRESS_HERE !== 'yes') {
  console.log('This goes on GitHub\'s machine: push a branch named linux-check-drain-<n>. With STRESS_HERE=yes it starts here all the same.');
  process.exit(2);
}
const seed = args.seed && args.seed !== 'yes' ? args.seed : randomBytes(3).toString('hex');
const born = Date.now(), say = (text) => console.log(`${((Date.now() - born) / 1000).toFixed(0).padStart(4)} s ${LANES > 1 || args.lane ? `[${lane}] ` : ''}${text}`);

/** The same numbers for the same seed. */
export function dice(text) {
  let a = 2166136261; for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ── Orders ──────────────────────────────────────────────────────

/** Words a visitor can read, and not those of a program. */
const MACHINE = /ffmpeg|ffprobe|\bexit\b|signal|SIG[A-Z]{3}|E[A-Z]{5,}|Error:|undefined|\bnull\b|\[object|\/home\/|[A-Z]:\\|libx264|Lavf|\bBE\b|worker restarted|SQLITE|http \d/;
export const plain = (say) => !!say && say.length > 12 && !MACHINE.test(say);

export function bookOf(S, { rand = Math.random, tag = seed } = {}) {
  const orders = []; let n = 0;
  /** state: ordering | open | done | failed | gone | refused | cut, and later: twice | half | hangs */
  const give = (kind, more = {}) => {
    const v = S.visitor(), k = S.kinds[kind], o = { kind, n: n += 1, v, state: 'ordering', say: '', from: Date.now(), ...more };
    v.mark = markOf(tag, o.n);
    o.turn = (async () => {
      try { o.what = await k.order(v); o.id = o.what.id; o.state = 'open'; o.ordered = Date.now(); if (k.waits) { o.state = 'done'; o.to = Date.now(); } } catch (err) {
        o.to = Date.now(); o.say = err.message; o.http = err.http;
        o.state = err instanceof Refused ? (err.http === 503 || plain(err.message) ? 'refused' : 'failed') : err instanceof Cut ? 'cut' : 'broken';
      }
    })();
    orders.push(o); EVERY.push(o);
    return o;
  };
  let on = true;
  const follow = (async () => {
    while (on) {
      const open = orders.filter((o) => o.state === 'open' && !o.asking);
      await Promise.all(open.map(async (o) => {
        o.asking = true;
        const seen = await S.kinds[o.kind].look(o.v, o.what).catch(() => null);
        if (seen && seen.state !== 'open') {
          // A page stops asking at the first end it reads, so that one counts.
          o.say = seen.say || ''; o.seen = seen; o.to = Date.now();
          const wrong = seen.state === 'done' ? await S.kinds[o.kind].whole?.(o.what, o.v, seen).catch((err) => err.message) : null;
          o.wrong = wrong; o.state = wrong ? 'half' : seen.state;
        } else if (seen) { o.at = seen.at; }
        o.asking = false;
      }));
      await sleep(700);
    }
  })();
  const book = {
    orders, give,
    /** Until every order has its end, or nothing has ended for `patience`. */
    async settle(patience = 75_000, tell) {
      await Promise.all(orders.map((o) => o.turn));
      let last = Date.now(), before = -1, told = Date.now();
      for (;;) {
        const open = orders.filter((o) => o.state === 'open');
        if (!open.length) break;
        if (open.length !== before) { before = open.length; last = Date.now(); }
        if (Date.now() - last > patience) break;
        if (tell && Date.now() - told > 15_000) { told = Date.now(); tell(`${open.length} orders are still open: ${[...new Set(open.map((o) => o.kind))].join(', ')}`); }
        await sleep(300);
      }
      for (const o of orders) if (o.state === 'open') { o.state = 'hangs'; o.say = `still "${o.at ?? 'open'}"`; }
      for (const o of orders) if (o.id !== undefined && S.kinds[o.kind].times) { try { o.times = S.kinds[o.kind].times(o.what, o.v); o.asked = S.kinds[o.kind].asked?.(o.what, o.v); o.hair = o.times === 2 && S.kinds[o.kind].hair?.(o.what, o.v); } catch { /* no list of it */ } }
    },
    async close() { on = false; await follow; for (const o of orders) await o.what?.close?.().catch(() => {}); },
  };
  void rand;
  return book;
}

/** What became of an order, in the words of the table. */
export function verdict(o, { force = false } = {}) {
  // Done, and yet nobody outside ever saw it: then this test counts wrong, and "once" would be a guess.
  if (o.state === 'done' && o.times === 0) return 'done but never seen';
  if (o.state === 'done') return o.times > 1 || o.asked > 3 ? 'twice' : 'once';
  if (o.state === 'refused') return 'told';
  if (o.state === 'failed') return plain(o.say) ? 'told' : 'machine words';
  if (o.state === 'cut') return force || !o.cutByNormal ? 'line broke' : 'line broke in a normal restart';
  if (o.state === 'half') return 'half a result';
  // A match ends with a server that is killed without notice, and its page says so. In every other restart it goes on.
  if (o.state === 'gone') return o.unannounced && plain(o.say) ? 'told' : 'lost';
  if (o.state === 'hangs') return 'hangs for ever';
  return 'broken test';
}
const RED = ['half a result', 'lost', 'hangs for ever', 'machine words', 'line broke in a normal restart', 'done but never seen', 'broken test'];

/** Times something was done that costs, for orders that ended well: no fault after a force restart, but worth knowing. */
const sum = (orders, test) => orders.reduce((n, o) => n + (test(o) ? 1 : 0), 0);

function tableOf(orders, how) {
  const kinds = [...new Set(orders.map((o) => o.kind))], words = ['once', 'twice', 'told', 'machine words', 'line broke', 'line broke in a normal restart', 'half a result', 'lost', 'hangs for ever', 'done but never seen', 'broken test'];
  const used = words.filter((w) => orders.some((o) => verdict(o) === w));
  const lines = [`${how.padEnd(10)}${used.map((w) => w.padStart(w.length + 2)).join('')}`];
  for (const k of kinds) lines.push(`${k.padEnd(10)}${used.map((w) => String(sum(orders, (o) => o.kind === k && verdict(o) === w) || '·').padStart(w.length + 2)).join('')}`);
  for (const k of kinds) { const again = orders.filter((o) => o.kind === k && o.asked > 1); if (again.length) lines.push(`${k}: ${again.length} were asked for again elsewhere because the answer was cut off, ${Math.max(...again.map((o) => o.asked))} times at most`); }
  return lines.join('\n');
}
/** One fall after the other lets PM2 wait longer and longer. Somebody who restarts once doesn't see that, so it is told apart. */
const restPause = (all) => { if (!all.some((a) => a.pause > 0)) return ''; const own = all.map((a) => a.gap - a.pause).sort((a, b) => a - b); return `; without the growing wait of PM2 ${(own[own.length >> 1] / 1000).toFixed(1)} s as a rule and ${(own.at(-1) / 1000).toFixed(1)} s at most`; };
/** For the end of a run: what became of every order that was given in it. */
const EVERY = [];
function totals() {
  const v = EVERY.map((o) => verdict(o)), n = (...w) => v.filter((x) => w.includes(x)).length;
  return `In all ${v.length} orders: ${n('once')} done once, ${n('twice')} twice${EVERY.some((o) => o.hair) ? ` (${EVERY.filter((o) => o.hair).length} of them killed less than 0.15 s after the paid answer was out)` : ''}, ${n('lost', 'half a result')} lost, ${n('hangs for ever')} hanging, ${n('told')} told honestly that it did not work out, ${n('machine words')} told in words nobody understands, ${n('line broke', 'line broke in a normal restart')} whose line broke before the answer${n('broken test') ? `, ${n('broken test')} where the test itself failed` : ''}`;
}
const faults = (orders) => orders.filter((o) => RED.includes(verdict(o)) || (verdict(o) === 'twice' && !o.hair));
const tellFault = (o) => `  ${o.kind} ${o.v.mark}: ${verdict(o)}${o.times > 1 ? ` (${o.times} times)` : o.asked > 3 ? ` (asked for ${o.asked} times)` : ''}${o.wrong ? `, ${o.wrong}` : ''}${o.say ? `, the visitor reads "${o.say.slice(0, 110).replace(/\s+/g, ' ')}"` : ''}, ordered at ${((o.from - born) / 1000).toFixed(1)} s`;

// ── One round without a restart: does everything work, and how long does it take? ──

async function calm(S, names) {
  const book = bookOf(S, { tag: `${seed}c` });
  for (const k of names) { book.give(k); await sleep(150); }
  await book.settle(60_000);
  const takes = {}, wrong = [];
  for (const o of book.orders) {
    // A match counts as done once it goes on, so its middle is a few seconds later.
    takes[o.kind] = o.kind === 'match' ? 8000 : Math.max(800, o.to - o.from);
    if (verdict(o) !== 'once') wrong.push(`${tellFault(o)}, state ${o.state}`);
  }
  if (wrong.length) throw new Error(`Something is wrong without any restart:\n${wrong.join('\n')}`);
  await book.close();
  return takes;
}

// ── The long run ────────────────────────────────────────────────

async function longRun(S, names, takes, { normal, force }) {
  const rand = dice(`${seed}/${lane}`), book = bookOf(S, { rand, tag: `${seed}${lane}` });
  const plan = [...Array(normal).fill('normal'), ...Array(force).fill('force')].map((how) => [rand(), how]).sort((a, b) => a[0] - b[0]).map(([, how]) => how);
  const away = { normal: [], force: [] }, pcCuts = { n: 0 };
  let k = 0;
  for (const how of plan) {
    k += 1; S.calm();
    // Eight orders of any kind; each is caught at another point of its life.
    const some = Array.from({ length: 8 }, () => { const kind = names[Math.floor(rand() * names.length)]; return { kind, lead: Math.min(9000, takes[kind]) * rand() }; }).sort((a, b) => b.lead - a.lead);
    const at = Date.now() + some[0].lead;
    const given = (async () => { for (const s of some) { await sleep(Math.max(0, at - s.lead - Date.now())); book.give(s.kind); } })();
    await sleep(Math.max(0, at - Date.now()));
    S.pulse();
    const open = book.orders.filter((o) => o.state === 'ordering');
    const pcToo = rand() < 0.1;
    if (pcToo) { pcCuts.n += 1; await S.pc.cut(); }
    const r = await S.restart(how, { hold: 25_000 });
    if (pcToo) await S.pc.start();
    await given;
    for (const o of open) if (o.state === 'cut' && how === 'normal') o.cutByNormal = true;
    const seen = S.pulse(); away[how].push({ ...seen, ms: r.ms, pause: r.pause });
    await sleep(500 + rand() * 2500);
    if (k % 10 === 0 || k === plan.length) { const now = book.orders; say(`${k} of ${plan.length} restarts, ${now.length} orders: ${sum(now, (o) => o.state === 'done')} done, ${sum(now, (o) => ['open', 'ordering'].includes(o.state))} at work, ${faults(now.filter((o) => !['open', 'ordering'].includes(o.state))).length} faults`); }
  }
  await book.settle(80_000, say);
  await book.close();
  return { orders: book.orders, away, pcCuts };
}

// ── The table: each kind alone in the middle ────────────────────

async function table(S, names, takes, times = 4) {
  const out = [];
  // short: a restart in order that has a second and no more, so nothing can simply end before it.
  for (const how of (args.how ?? 'normal,crash').split(',')) {
    const rand = dice(`${seed}/${how}`), book = bookOf(S, { rand, tag: `${seed}${how.slice(0, 2)}` }), inOrder = ['normal', 'plain', 'short'].includes(how);
    for (let i = 0; i < times; i += 1) {
      S.calm();
      const mid = names.map((kind) => ({ kind, lead: takes[kind] * (0.25 + 0.5 * rand()) })).sort((a, b) => b.lead - a.lead), at = Date.now() + mid[0].lead;
      for (const m of mid) { await sleep(Math.max(0, at - m.lead - Date.now())); book.give(m.kind); }
      await sleep(Math.max(0, at - Date.now()));
      const open = book.orders.filter((o) => o.state === 'ordering');
      S.pulse();
      const r = await S.restart(how === 'short' ? 'normal' : how, how === 'short' ? { hold: 1000 } : {});
      if (how === 'crash') for (const o of book.orders) if (o.state === 'open') o.unannounced = true;
      await Promise.all(open.map((o) => o.turn));
      if (inOrder) for (const o of open) if (o.state === 'cut') o.cutByNormal = true;
      const p = S.pulse(); say(`${how} ${i + 1} of ${times}: away for ${(p.gap / 1000).toFixed(1)} s, ${p.refused} calls refused${r.waited ? `, ${(r.waited / 1000).toFixed(1)} s were given to open work before` : ''}`);
      await book.settle(inOrder ? 60_000 : 75_000, say);
    }
    await book.close();
    console.log(`\n${tableOf(book.orders, how)}\n${faults(book.orders).map(tellFault).join('\n')}\n`);
    out.push(...book.orders);
  }
  return out;
}

// ── Here it begins ──────────────────────────────────────────────

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const normal = Number(args.normal ?? 50), force = Number(args.force ?? 50);
  if (LANES > 1) {
    console.log(`Seed ${seed}. ${normal} normal and ${force} force restarts on ${LANES} servers at once.`);
    const share = (n, i) => Math.floor(n / LANES) + (i < n % LANES ? 1 : 0);
    const names = args.scenes === 'none' ? [] : (args.scenes ?? Object.keys(scenes).join(',')).split(',');
    const codes = await Promise.all(Array.from({ length: LANES }, (_, i) => new Promise((done) => {
      const mine = names.filter((_n, j) => j % LANES === i).join(',') || 'none';
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--lane', String(i), '--port', String(PORT + 3 * i), '--seed', seed, '--normal', String(share(normal, i)), '--force', String(share(force, i)), '--scenes', mine, ...(args.only ? ['--only', args.only] : [])], { stdio: ['ignore', 'inherit', 'inherit'] });
      child.once('exit', done);
    })));
    process.exit(codes.some(Boolean) ? 1 : 0);
  }
  let S, red = 0;
  try {
    say(`Seed ${seed}. Run it again with --seed ${seed}${args.lane ? ` --lane ${lane} --normal ${normal} --force ${force}` : ''}`);
    S = await startStand({ port: PORT, name: `lane${lane}`, say });
    const all = Object.keys(S.kinds), names = args.only ? args.only.split(',').filter((k) => all.includes(k)) : all;
    const takes = await calm(S, names);
    EVERY.length = 0;      // the round without a restart is not part of the count
    say(`Everything works without a restart. Seconds each kind takes: ${Object.entries(takes).map(([k, ms]) => `${k} ${(ms / 1000).toFixed(1)}`).join(', ')}`);
    if (args.table) { red += faults(await table(S, names, takes, Number(args.times ?? 4))).length; }
    else {
      if (normal + force > 0) {
        const { orders, away, pcCuts } = await longRun(S, names, takes, { normal, force }), bad = faults(orders);
        console.log(`\n${tableOf(orders, `seed ${seed}`)}`);
        for (const how of ['normal', 'force']) if (away[how].length) { const gaps = away[how].map((a) => a.gap).sort((a, b) => a - b); say(`${how}: ${gaps.length} restarts, away for ${(gaps[gaps.length >> 1] / 1000).toFixed(1)} s as a rule and ${(gaps.at(-1) / 1000).toFixed(1)} s at most, ${Math.round(away[how].reduce((x, a) => x + a.refused, 0) / gaps.length)} ordinary calls refused each time${restPause(away[how])}`); }
        if (pcCuts.n) say(`The PC was pulled out of the wall ${pcCuts.n} times in between.`);
        if (bad.length) console.log(`\nNOT OK, ${bad.length} of ${orders.length} orders:\n${bad.slice(0, 60).map(tellFault).join('\n')}`);
        red += bad.length;
      }
      for (const name of args.scenes === 'none' ? [] : (args.scenes ?? Object.keys(scenes).join(',')).split(',')) {
        if (!scenes[name]) { console.log(`There is no scene "${name}"`); red += 1; continue; }
        const wrong = await scenes[name](S, { book: (tag) => bookOf(S, { tag: `${seed}${tag}` }), verdict, faults, tellFault, say, takes, PORT }).catch((err) => [`it broke: ${err.message.slice(0, 600)}`]);
        say(`${wrong.length ? 'NOT OK' : 'ok    '} ${name}${wrong.length ? `\n${wrong.slice(0, 20).join('\n')}` : ''}`); red += wrong.length;
      }
    }
  } catch (err) { red += 1; console.log(`\nThe run broke: ${err.stack}`); } finally { await S?.close().catch(() => {}); }
  if (EVERY.length) say(totals());
  say(red ? `RED: ${red} faults. Seed ${seed}${process.env.STRESS_HOME ? `, the log lies in ${path.join(HOME, `lane${lane}-…`)}` : ''}` : `GREEN. Seed ${seed}`);
  process.exit(red ? 1 : 0);
}
void fs;
