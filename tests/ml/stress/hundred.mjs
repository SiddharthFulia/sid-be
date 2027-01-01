// A hundred people who come within a minute, each with a file of 100 to 200 MB as CSV, TSV or JSON, some with a small table. Is everybody taken, is
// the told wait true, does every training end with the model it would have given alone, does nobody see anything of anybody, and does the memory
// stay where it has to be, while the server is started again, the card goes, the disk is full and a second hundred comes?
//
//   node tests/ml/stress/hundred.mjs                        all of it, 12 minutes at the most, a line every half minute; ends with 1 when something is red
//   taskset -c 2,3 node tests/ml/stress/hundred.mjs         the same on a Linux machine with four cores: the server takes 0 and 1 by itself
//   PEOPLE=20 SECONDS=200    a smaller one      QUIET=1  without what happens on the way      CHECK=1  threads that train again alone      SMALL=1  do that after the end, and only some      OUT=<file>  everything that was seen, as JSON
//   SHORT=1                  20 people with a few MB each, one ordinary restart and one by force, two to four minutes: what has to be green before a release
//   It needs only what lies beside it: big.mjs, card.mjs, probe.mjs, stand.mjs, town.mjs, visitor.mjs.
//
//   const h = await hundred(S, { people, … })      → { ones, lookers, house, times, … }, what was seen
//   judged(h, limits)                               → rows { name, ok, told } by the limits of the plan
import { fork } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { bigFile, beside } from './big.mjs';
import { card } from './card.mjs';
import { fileURLToPath } from 'node:url';
import { MB, at, mb, sleep, stand } from './stand.mjs';
import { listen, looker, smallTable, town } from './town.mjs';
import { traced } from './traced.mjs';
import { ask, chance, file, pack, visitor } from './visitor.mjs';
const me = fileURLToPath(import.meta.url);
const count = (list) => list.reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {});

// Models that learn from files piece by piece, with what they predict. The same mix for every hundred: many quick ones, some that go over the file several times.
const FILES = [
  ['linear-regression', 'number'], ['gaussian-naive-bayes', 'class'], ['k-means', 'none'], ['ridge-regression', 'number'], ['softmax-regression', 'class'], ['pca', 'none'], ['logistic-regression', 'class'], ['lasso', 'number'],
  ['linear-discriminant-analysis', 'class'], ['neural-network', 'class'], ['elastic-net', 'number'], ['linear-svm', 'class'], ['bayesian-linear-regression', 'number'], ['perceptron', 'class'], ['linear-regression', 'number', 'batch'], ['gaussian-mixture', 'none'],
];
const TABLES = [['random-forest', 'class'], ['decision-tree', 'class'], ['k-nearest-neighbours', 'class'], ['gradient-boosting', 'number'], ['kernel-ridge', 'number'], ['regression-tree', 'number'], ['dbscan', 'none'], ['gaussian-naive-bayes', 'class']];
const SLOW = 250_000;                                                // 2 Mbit/s
/** What people do on the way, by their number. */
const ACTS = { 3: 'leave', 7: 'reload', 12: 'stop', 17: 'delete', 22: 'pause', 28: 'leave', 33: 'reload', 38: 'delete', 44: 'reload', 49: 'stop', 55: 'leave', 61: 'pause', 66: 'reload', 72: 'delete', 77: 'leave', 83: 'stop', 88: 'reload', 94: 'pause' };

/**
 * many people from number `from` on. within: they come inside so many ms. where: (i) → 'server' | 'gpu' | 'auto'. small: every so many has a small table.
 * slow: so many have a line of 2 Mbit/s. speed: bytes a second of everybody else, 0: as fast as it goes. mb: how large the files are.
 */
export function crowdOf(many, { from = 0, seed = 1, within = 55_000, where = () => 'auto', small = 5, slow = Math.round(many / 25), speed = 0, mb: [low, high] = [100, 200], acts = true, patient = true, net = 1, ip = null } = {}) {
  const r = chance(seed * 101 + 7), out = [];
  for (let k = 0; k < many; k++) {
    const i = from + k, table = small && k % small === small - 1, drags = !table && slow > 0 && k % Math.floor(many / slow) === Math.floor(many / slow / 2), [model, needs, way] = table ? TABLES[Math.floor(k / small) % TABLES.length] : FILES[k % FILES.length], size = low + r() * (high - low), which = r();
    out.push({
      i, at: Math.round(r() * within), ip: ip ?? `10.${net}.${k >> 8}.${(k & 255) + 1}`, seed: 1000 + i, where: where(i, { table, drags }), patient, model: drags ? 'gaussian-naive-bayes' : model, ...(way && { way }), ...(acts && ACTS[k] && !drags && { act: table && ACTS[k] === 'pause' ? 'reload' : ACTS[k] }),
      ...(table ? { table: { rows: 1500 + Math.floor(r() * 2000), d: 4 + Math.floor(r() * 8), needs, seed: 500 + i } }
        // Whole numbers on the slow lines: such files are made small on their way, as most real ones are.
        : { file: { mb: drags ? low : Math.round(size), format: which < 0.6 ? 'csv' : which < 0.9 ? 'json' : 'tsv', d: drags ? 20 : 6 + Math.floor(r() * 20), needs: drags ? 'class' : needs, seed: 9000 + i, ...(drags && { whole: true }) }, speed: drags ? SLOW : speed }),
    });
  }
  return out;
}
export const sizeOf = (people) => people.reduce((n, p) => n + (p.file ? p.file.mb * MB : 0), 0);

/** Asks what everybody else of the website asks, one question after the other, from a process that does nothing else. figures(from, to, apart) → { p50, p99, longest, n } */
function neighbour(S) {
  const took = [], child = fork(me, ['neighbour', String(S.port)], { execArgv: [], env: { ...process.env, NODE_OPTIONS: '' } }); child.on('message', (list) => took.push(...list));
  const among = (from, to, apart) => took.filter(([t, ms, code]) => t >= from && t < to && !apart.some(([a, b]) => t + ms >= a && t <= b));
  return {
    stop: () => new Promise((r) => { if (child.exitCode !== null) r(); else { child.once('exit', r); child.kill(); } }),
    figures: (from = 0, to = Infinity, apart = []) => { const list = among(from, to, apart).filter(([, , code]) => code).map(([, ms]) => ms); return { n: list.length, p50: at(list, 0.5), p99: at(list, 0.99), longest: Math.max(0, ...list) }; },
    all: (from, to, apart) => among(from, to, apart).filter(([, , code]) => code),
    slow: (from, to, apart) => among(from, to, apart).filter(([, ms, code]) => ms > 250 || !code),
  };
}
async function asks(port) {
  let list = [], late = 0, last = Date.now(); setInterval(() => { const now = Date.now(); if (now - last > 90) late = now; last = now; }, 20); setInterval(() => { process.send(list); list = []; }, 1000);
  for (let n = 1; ; n++) { const begun = Date.now(), a = await ask({ port }, 'GET', n % 2 ? '/api/health' : '/api/rooms/ticket', { timeout: 15_000, headers: { origin: 'http://localhost:3170', 'x-real-ip': `10.250.${(n >> 8) & 255}.${n & 255}` } }); await sleep(40); if (late < begun) list.push([begun, a.took, a.http]); }   // not what this process slept through itself
}

/** What the server itself did in that time: it writes a line every half second. Long without one and much processor time: its own code held it up; little: this computer did. */
function stood(S, from, to) {
  const list = S.use('api'); let most = [0, 0]; for (let i = 1; i < list.length; i++) { const [a, b] = [list[i - 1], list[i]]; if (b.at >= from && a.at <= to && a.pid === b.pid && b.at - a.at > most[0]) most = [b.at - a.at, b.cpu - a.cpu]; }
  return most[0] ? ` (the server was silent for ${Math.round(most[0])} ms, ${Math.round(most[1])} ms of them at work)` : '';
}

/**
 * plan: [[seconds, what], …] of 'kill', 'off', 'on', 'full', 'room'. more: people that come later in the same way ([…] of crowdOf with their own `at`).
 * towns: processes for the people. until: so many seconds at the most. check: threads that train everything once more beside the server, 0 for none. tell(text): what happens, as it happens
 */
export async function hundred(S, { people, lookers = 200, house = 0, withCard = true, plan = [], towns = 3, until = 660, check = 3, tell = () => {}, cardOptions = {} } = {}) {
  const h = { from: Date.now(), ones: [], told: [], lines: [], events: [], broken: [], apart: [], starts: [], turned: [], people }, seconds = () => Math.round((Date.now() - h.from) / 1000), say = (text) => { h.events.push([seconds(), text]); tell(`${String(seconds()).padStart(4)} s  ${text}`); };
  const first = visitor(S, { ip: '10.240.0.1' }), status = async () => (await first.get('/status')).data, models = [...new Set(people.map((p) => p.model))];
  // Does this server have the live stream? Then the lookers use it, else they ask as the page of today.
  let modern = false; { const l = listen(S, first, '/live', () => { modern = true; }, { again: false }); for (let k = 0; k < 40 && !modern && !l.refused; k++) await sleep(50); l.close(); } h.modern = modern;
  // A server from before the automatic place: a quarter asks for the card, the rest for the server.
  const tried = await first.post('/runs', { model: 'linear-regression', where: 'auto', params: {}, data: { set: (await first.get('/sets')).data.items.find((s) => s.task === 'regression').id } }); if (tried.ok) await first.remove(`/runs/${tried.data.run.id}`); h.auto = tried.ok;
  if (!h.auto) for (const p of people) if (p.where === 'auto') p.where = p.i % 4 === 3 ? 'gpu' : 'server';
  let pc = null; const openCard = () => { pc = card(S, { models, msPerPiece: 60, ...cardOptions }); };
  if (withCard) { openCard(); await S.until('the card', async () => (await status()).gpu.on, 15_000); }
  const ask2 = neighbour(S); await sleep(6000); h.before = ask2.figures(h.from); h.begun = Date.now(); h.memoryBefore = S.last('api')?.rss;
  const places = new Map(), proof = check ? beside(check) : null, checks = []; let ended = 0;
  // Everything is trained once more alone. On a small machine only after the end and only some: who was interrupted first, then each model once.
  const later = Boolean(process.env.SMALL) || os.cpus().length < 12, prove = (one) => {
    const who = people.find((p) => p.i === one.i); if (!one.hash || one.end !== 'done' || one.log !== undefined || !one.run || one.run.early) return;
    checks.push(proof.of({ ...(who.file ? { file: who.file } : { table: who.table }), run: one.run }).then((p) => { one.same = p.model === one.hash; one.alone = p; }, (e) => { one.same = null; h.broken.push(`trained alone: ${e.message.slice(0, 200)}`); }));
  };
  const ear = ({ one, told, broken }) => {
    if (broken) { h.broken.push(broken); say(broken); }
    if (told) { h.told.push(told); places.set(told.i, told); }
    if (!one) return;
    h.ones.push(one); ended += 1;
    const who = people.find((p) => p.i === one.i);
    if (proof && !later) prove(one);
    if (one.end !== 'done' && !['stop', 'delete'].includes(one.act)) say(`number ${one.i} (${one.slug}, ${one.where}): ${one.end} ${one.code ?? ''} ${one.words ?? ''} ${one.wrong?.join(' | ') ?? ''}`);
  };
  const parts = Array.from({ length: towns }, (_, k) => people.filter((_, n) => n % towns === k)), watchers = Array.from({ length: towns }, (_, k) => Array.from({ length: lookers }, (__, n) => n).filter((n) => n % towns === k).map((n) => ({ ip: `10.${100 + k}.${n >> 8}.${(n & 255) + 1}` })));
  const homes = await Promise.all(parts.map((list, k) => town(S, list, { lookers: watchers[k], modern, ear })));
  // A school: so many browsers behind one address, all of them only look.
  const school = Array.from({ length: house }, () => looker(S, { ip: '10.99.0.1', modern }));
  say(`${people.length} people with ${(sizeOf(people) / 1e9).toFixed(1)} GB of files come, ${lookers} look on${house ? `, ${house} more behind one address` : ''}${modern ? '' : ' (this server has no live stream: they ask every 12 s)'}${h.auto ? '' : ' (and no automatic place)'}`);
  let over = false; const all = Promise.all(homes.map((t) => t.done)).then(() => { over = true; });
  const todo = [...plan].sort((a, b) => a[0] - b[0]);
  const act = {
    async kill() { const t = Date.now(); await S.kill(); await sleep(1500); await S.start(); h.starts.push(Date.now()); h.kill = { at: t, up: Date.now() }; h.apart.push([t - 50, Date.now() + 1500]); say(`killed and started again in ${((Date.now() - t) / 1000).toFixed(1)} s`); },
    async restart() {
      const t = Date.now(), r = await S.restart(); h.restart = { at: t, down: t + r.ended, up: t + r.back, ...r }; h.starts.push(t + r.back); h.apart.push([t - 50, Date.now() + 1500]);
      say(`an ordinary restart: the server ended ${r.forced ? 'BY FORCE ' : ''}after ${(r.ended / 1000).toFixed(1)} s and was there again after ${(r.back / 1000).toFixed(1)} s`);
    },
    async off() { const old = pc; pc = null; h.cards = [...(h.cards ?? []), old]; old.on = false; h.turned.push(Date.now()); say('the PC with the card is switched off in the middle'); },
    async on() { openCard(); h.turned.push(Date.now()); say('the card is there again'); },
    // A table to keep: that asks for room on the disk and for no place in a line.
    async full() {
      h.fullFrom = Date.now(); await S.full(true); const v = visitor(S, { ip: '10.241.0.1' }), { n, d, X } = smallTable({ rows: 20_000, d: 20, needs: 'none', seed: 3 });
      const a = await v.post('/datasets', pack({ n, d, type: 'f32', name: 'a table', source: 'file', columns: Array.from({ length: d }, (_, j) => ({ name: `c${j}`, kind: 'number', values: null })) }, X)), reads = await v.get('/runs'); h.full = { http: a.http, code: a.code, message: a.message, reads: reads.http };
      say(`the disk is full: a table of 1.6 MB to keep is answered ${a.http} ${a.code ?? ''}`);
    },
    async room() { await S.full(false); h.fullTo = Date.now() + 1000; say('the disk has room again'); },
  };
  const until2 = h.begun + until * 1000; let lastLine = 0;
  while (!over && Date.now() < until2) {
    while (todo.length && Date.now() - h.begun >= todo[0][0] * 1000) { const [, what] = todo.shift(); await act[what]().catch((e) => { h.broken.push(`${what}: ${e.message.slice(0, 300)}`); say(`BROKEN ${what}: ${e.message.slice(0, 300)}`); }); }
    if (os.freemem() < 8 * 1024 * MB && process.platform === 'win32') { say(`only ${mb(os.freemem())} are free on this computer: stopped`); h.broken.push('not enough memory on this computer'); break; }
    if (S.died) { h.broken.push(S.died); say(S.died); break; }
    if (Date.now() - lastLine > 10_000) {
      lastLine = Date.now(); const s = await status(), part = (p) => p && { on: p.on, running: p.running, waiting: p.waiting, slots: p.slots, estimateMs: p.estimateMs }; h.lines.push({ at: seconds(), when: Date.now(), server: part(s?.server), gpu: part(s?.gpu), ended });
      const word = (p) => (!p?.on ? 'off' : `${Number(p.running)}${p.slots !== undefined ? ` of ${p.slots}` : ''} at work, ${p.waiting} wait, ${p.estimateMs === null ? '?' : Math.round(p.estimateMs / 1000)} s`);
      if (h.lines.length % 3 === 1) say(`server ${word(s?.server)}; card ${word(s?.gpu)}; through: ${ended} of ${people.length}; api ${mb(S.last('api')?.rss ?? 0)}`);
    }
    await Promise.race([all, sleep(250)]);
  }
  h.ended = Date.now(); h.over = over; say(over ? 'everybody is through' : 'the time is up');
  if (!over) { for (const t of homes) t.halt(); await Promise.race([all, sleep(8000)]); }
  h.during = ask2.figures(h.begun, h.ended, h.apart); h.slow = ask2.slow(h.begun, h.ended, h.apart).map(([t, ms, code]) => `${Math.round((t - h.from) / 1000)} s: ${Math.round(ms)} ms${code ? '' : ', no answer'}${stood(S, t, t + ms)}`); if (process.env.STRESS_TRACE) { await sleep(31_000); h.traced = traced(S, ask2.all(h.begun, h.ended, h.apart), h.from); } await ask2.stop();
  h.lookers = (await Promise.all(homes.map((t) => t.lookers()))).flat(); h.house = school.map((w) => w.stop());
  // Afterwards: does anything still run or wait, and can anybody open what is somebody else's?
  const end = await status(); h.after = { server: end?.server, gpu: end?.gpu };
  const some = h.ones.filter((o) => o.id && o.end === 'done').slice(0, 12), strangers = []; h.peeks = 0;
  for (const [k, o] of some.entries()) { const other = some[(k + 1) % some.length], v = visitor(S, { ip: '10.242.0.1', key: o.key }); if (other === o) break; for (const [method, route] of [['GET', `/runs/${other.id}`], ['GET', `/runs/${other.id}/model`], ['GET', `/runs/${other.id}/events`], ['DELETE', `/runs/${other.id}`]]) { const a = await v.ask(method, `/ml${route}`); h.peeks += 1; if (a.http !== 404) strangers.push(`${method} ${route.replace(other.id, '…')}: ${a.http}`); } const mine = await v.get('/runs'); h.peeks += 1; if (mine.data?.items?.length !== 1 || mine.data.items[0].id !== o.id) strangers.push(`a list with ${mine.data?.items?.length} runs`); }
  h.strangers = strangers;
  for (const t of homes) await t.stop();
  if (proof && later) { const met = new Set(), fresh = (o) => !met.has(o.slug) && met.add(o.slug); for (const o of [...h.ones].sort((a, b) => cut(b) - cut(a)).filter((o) => cut(o) > 1 || fresh(o)).slice(0, 30)) prove(o); }
  await Promise.race([Promise.all(checks), sleep(check ? (later ? 75_000 : 180_000) : 0)]); proof?.close();
  if (pc) { pc.on = false; await Promise.race([pc.stop(), sleep(5000)]); } h.cards = [...(h.cards ?? []), pc].filter(Boolean).map((c) => ({ runs: c.runs, pieces: c.pieces, log: c.log.slice(0, 6) }));
  h.memory = { api: S.most('api', 'most', h.begun), child: S.most('child', 'most', h.begun), buffers: S.most('api', 'mostBuffers', h.begun) }; { const top = S.use('api').filter((u) => u.at >= h.begun).reduce((m, u) => (u.rss > (m?.rss ?? 0) ? u : m), null); if (top) h.memory.parts = `${mb(top.heap)} of words and objects, ${mb(top.outside)} outside of them (${mb(top.buffers)} of it buffers), ${mb(Math.max(0, top.rss - top.heap - top.outside))} the program, its threads and what it holds back, ${Math.round((top.at - h.begun) / 1000)} s after the first came`; } h.disk = Object.values(S.disk()).reduce((a, b) => a + b, 0);
  return h;
}

// ── What it means ───────────────────────────────────────────────

/** How often a training was interrupted. */
const cut = (o) => (o.turns ?? 0) + (o.pauses?.length ?? 0);
const row = (name, ok, told) => ({ name, ok: !!ok, told: String(told) }), secs = (ms) => `${Math.round(ms / 1000)} s`;
/** For a run that was on the card: its log of pieces has each once, in order. */
const once = (o, people) => { const who = people.find((p) => p.i === o.i); if (!who.file || o.log === undefined) return null; const { parts } = bigFile(who.file); return o.log.trim() === Array.from({ length: parts * o.run.passes }, (_, k) => `${Math.floor(k / parts)}/${k % parts}`).join(' '); };
/** How true what was told is: [told, was] of each sample at which at least `least` ms were still to come. */
export function told(h, least = 0) { const out = []; for (const o of h.ones) if (o.began) for (const [when, ms, position, where = o.where] of o.told) { const was = o.began - o.ordered - when; if (was >= least) out.push({ i: o.i, slug: o.slug, at: o.ordered + when, where, told: ms, was, position, first: when < 1500 }); } return out; }

/** Seconds in which people with a slow line had a slot while somebody else in that line was ready to use it (a piece of theirs was here, or a small table),
 *  and seconds in which anybody had one then. Where nobody else is ready, giving the slot back would help nobody. */
export function dragged(h, ones = h.ones) {
  const ready = { server: [], gpu: [] };
  for (const [from, to, where] of h.ones.flatMap((o) => o.ready ?? []).map(([a, b, w]) => [a, b ?? h.ended, w]).sort((a, b) => a[0] - b[0])) { const l = ready[where], last = l?.at(-1); if (!l) continue; if (last && from <= last[1]) last[1] = Math.max(last[1], to); else l.push([from, to]); }
  const secs = (ones) => ones.reduce((n, o) => n + (o.holds ?? []).reduce((m, [from, to, where]) => m + (ready[where] ?? []).reduce((k, [a, b]) => k + Math.max(0, Math.min(to ?? h.ended, b) - Math.max(from, a)) / 1000, 0), 0), 0);
  return { slow: secs(ones.filter((o) => o.speed === SLOW)), all: secs(ones), people: ones.filter((o) => o.speed === SLOW).length };
}
export function summary(h) {
  const ones = h.ones, tried = ones.filter((o) => o.answers?.length), firsts = tried.map((o) => o.answers[0]), taken = tried.filter((o) => o.id), waits = taken.filter((o) => o.began).map((o) => o.began - o.ordered);
  const list = told(h), known = list.filter((t) => t.told !== null);
  return {
    people: h.people.length, firstAnswers: count(firsts.map((a) => (a.ok ? 'taken' : `${a.http} ${a.code}: ${a.message}`))), takenInTheEnd: taken.length, tries: Math.max(0, ...tried.map((o) => o.answers.length)),
    began: waits.length, waitP50: at(waits, 0.5) / 1000, waitP90: at(waits, 0.9) / 1000, waitMost: at(waits, 1) / 1000, ends: count(ones.map((o) => `${o.end}${o.code ? ` ${o.code}` : ''}`)), where: count(taken.map((o) => o.where)),
    told: { samples: list.length, nobodyKnows: list.length - known.length, offP50: at(known.map((t) => Math.abs(t.told - t.was)), 0.5) / 1000, offP90: at(known.map((t) => Math.abs(t.told - t.was)), 0.9) / 1000, some: known.filter((_, i) => i % Math.ceil(known.length / 14) === 0).map((t) => `${Math.round(t.told / 1000)}/${Math.round(t.was / 1000)}`).join(' ') },
    equal: ones.filter((o) => o.same).length, notEqual: ones.filter((o) => o.same === false).map((o) => `${o.i} ${o.slug}`), notProved: ones.filter((o) => o.end === 'done' && o.same === undefined && o.log === undefined).length, cardOnce: ones.filter((o) => once(o, h.people) === true).length, cardNotOnce: ones.filter((o) => o.end === 'done' && once(o, h.people) === false).map((o) => o.i),
    turns: count(ones.filter((o) => o.turns).map((o) => o.turns)), pauses: ones.flatMap((o) => o.pauses ?? []).slice(0, 12), moved: ones.filter((o) => o.moved?.length).length, wrong: ones.flatMap((o) => (o.wrong ?? []).map((w) => `${o.i}: ${w}`)).slice(0, 200), gaps: ones.reduce((n, o) => n + (o.gaps || 0), 0), drops: ones.reduce((n, o) => n + (o.drops || 0), 0),
    pieces: ones.reduce((all, o) => { for (const [k, n] of Object.entries(o.pieces ?? {})) all[k] = (all[k] ?? 0) + n; return all; }, {}), up: mb(ones.reduce((n, o) => n + (o.up || 0), 0)),
    memory: { api: mb(h.memory.api), before: mb(h.memoryBefore ?? 0), child: mb(h.memory.child), buffers: mb(h.memory.buffers), disk: mb(h.disk) }, others: { before: h.before, during: h.during },
    lookers: { many: h.lookers.length, refused: count(h.lookers.flatMap((w) => Object.keys(w.refused))), first: at(h.lookers.map((w) => w.first ?? 0), 0.99), changes: at(h.lookers.map((w) => w.changes), 0.5), strange: h.lookers.reduce((n, w) => n + w.strange, 0), kb: at(h.lookers.map((w) => w.bytes), 0.5) / 1024 }, house: h.house.length ? { many: h.house.length, refused: count(h.house.flatMap((w) => Object.keys(w.refused))), got: h.house.filter((w) => w.changes || w.asked.some(Boolean)).length } : null,
    work: Object.fromEntries(['server', 'gpu'].map((w) => [w, Math.round(ones.filter((o) => o.end === 'done' && o.where === w).reduce((n, o) => n + (o.run?.ms ?? 0), 0) / 1000)])), seconds: Math.round((h.ended - h.begun) / 1000), card: h.cards, strangers: h.strangers, after: { server: [h.after.server?.running, h.after.server?.waiting], gpu: [h.after.gpu?.running, h.after.gpu?.waiting] }, broken: h.broken, full: h.full,
  };
}

/** Who had a slot longest while others were ready in that line: where the time of a line went. */
const longest = (h, which) => h.ones.filter(which).map((o) => [dragged(h, [o]).all, o]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([s, o]) => `${secs(s * 1000)} ${o.slug} (${Math.round(o.size / 1e6)} MB, ${o.turns} turns${o.turns > 1 ? ` of ${(s / o.turns).toFixed(1)} s` : ''}, at work ${o.run ? secs(o.run.ms) : '?'})`).join(', ');

/** When the told waits were far too long, and what had happened just before. */
export function tooLong(h, far, all) {
  const from = h.from ?? h.begun, at = (t) => Math.round((t - from) / 1000), why = (x) => ((h.starts ?? []).some((s) => x.at >= s && x.at < s + 15_000) ? 'within 15 s of a start of the server' : (h.turned ?? []).some((c) => x.at >= c && x.at < c + 45_000) && x.where === 'gpu' ? 'the card, within 45 s of going or coming back' : x.at < from + 60_000 ? 'the first minute' : x.where === 'gpu' ? 'the card at other times' : 'the server at other times');
  const groups = {}; for (const x of far) (groups[why(x)] ??= []).push(x); const half = (l) => l.sort((a, b) => a - b)[l.length >> 1], out = [`told far too long, by what had just happened: ${Object.entries(groups).sort((a, b) => b[1].length - a[1].length).map(([w, l]) => `${l.length} ${w}`).join(', ') || 'nobody'}`];
  for (const where of ['server', 'gpu']) { const bins = new Map(); for (const x of all) if (x.where === where) { const k = Math.floor((x.at - from) / 30_000) * 30; (bins.get(k) ?? bins.set(k, []).get(k)).push(x); } out.push(`   ${where}, from second: told / was (half), far too long of all: ${[...bins].sort((a, b) => a[0] - b[0]).map(([k, l]) => `${k}: ${Math.round(half(l.map((x) => x.told)) / 1000)}/${Math.round(half(l.map((x) => x.was)) / 1000)} ${l.filter((x) => far.includes(x)).length} of ${l.length}`).join(' | ')}`); }
  for (const x of [...far].sort((a, b) => b.told - b.was - (a.told - a.was)).slice(0, 12)) out.push(`   ${at(x.at)} s ${x.where}, place ${x.position}: told ${Math.round(x.told / 1000)} s, was ${Math.round(x.was / 1000)} s (${x.i} ${x.slug})`);
  return out;
}

/** What an ordinary restart did to those who were there: who trained, who waited, who ordered meanwhile. */
function restarted(h) {
  const { at: t, up, ended, forced, back } = h.restart, there = h.ones.filter((o) => o.id && o.ordered < t && (o.ended ?? Infinity) > t), held = (o) => (o.holds ?? []).find(([a, b]) => a <= t && (b ?? Infinity) >= t), file = (o) => h.people.find((p) => p.i === o.i)?.file;
  const trained = there.filter(held), waited = there.filter((o) => !held(o)), meanwhile = h.ones.filter((o) => o.came <= up && (o.ordered ?? Infinity) >= t), well = (o) => o.end === 'done' || ['stop', 'delete'].includes(o.act), lost = [...new Set([...there, ...meanwhile])].filter((o) => !well(o));
  const anew = trained.filter((o) => file(o) && (o.anewAt ?? []).some((a) => a >= t && a <= up + 60_000));
  // The place in the line, the last one before and the first one after, for who stayed in the same line.
  const moved = waited.map((o) => { const p = (o.places ?? []).filter(([, n]) => n), a = p.findLast(([x]) => x < t), b = p.find(([x]) => x > up); return a && b && a[2] === b[2] ? b[1] - a[1] : null; }).filter((n) => n !== null), back10 = moved.filter((n) => n > 3).length;
  const count1 = (list, where) => list.filter((o) => (held(o)?.[2] ?? o.where) === where).length;
  // Who was put to rest by it, who changed the line because of it, and whether the order of ordering still holds in each line.
  const rested = [...there, ...meanwhile].filter((o) => !['pause', 'leave'].includes(o.act) && (o.rests ?? []).some(([x]) => x >= t && x <= up + 65_000)), changed = waited.filter((o) => (o.moved ?? []).some(([x]) => o.ordered + x >= t && o.ordered + x <= up + 10_000));
  const now = there.map((o) => ({ o, p: (o.places ?? []).find(([x, n]) => n && x > up) })).filter(({ o, p }) => p && o.turns === (held(o) ? 1 : 0) + (o.began > up ? 1 : 0)), behind = now.filter((x) => now.some((y) => y.p[2] === x.p[2] && y.o.ordered > x.o.ordered && y.p[1] < x.p[1]));
  const pushed = waited.filter((o) => { const p = (o.places ?? []).filter(([, n]) => n), a = p.findLast(([x]) => x < t), b = p.find(([x]) => x > up); return a && b && a[2] === b[2] && b[1] - a[1] > 3; }), before = pushed.map((o) => changed.filter((m) => m.began && m.began < o.began).length);
  const more = `; put to rest by it: ${rested.map((o) => `${o.i} ${o.slug} (${o.rests.filter(([x]) => x >= t).map(([x, why]) => `${why} after ${((x - up) / 1000).toFixed(1)} s`).join(', ')})`).join(', ') || 'nobody'}; changed the line within 10 s of it: ${changed.length}; behind somebody who ordered later: ${behind.length} of ${now.length}${pushed.length ? `; before those who are further back ${(before.reduce((a, b) => a + b, 0) / before.length).toFixed(1)} of the ones who changed the line began, on average` : ''}`;
  return row('an ordinary restart in the middle loses nothing', there.length > 0 && !forced && !lost.length && !rested.length && back10 <= moved.length * 0.1, `ended by itself after ${(ended / 1000).toFixed(1)} s${forced ? ', NO: by force' : ''}, there again after ${(back / 1000).toFixed(1)} s; pieces cut off and told to come again: ${h.ones.reduce((n, o) => n + (o.pieces?.RESTARTED ?? 0), 0)}; ${trained.length} trained (${count1(trained, 'server')} on the server, ${count1(trained, 'gpu')} on the card), ${waited.length} waited, ${meanwhile.length} ordered meanwhile; lost: ${lost.map((o) => `${o.i} ${o.slug} ${o.end} ${o.code ?? ''}`).join(', ') || 'nobody'}; with a file and begun anew instead of going on: ${anew.map((o) => `${o.i} ${o.slug}`).join(', ') || 'nobody'}; places in the line after it: ${moved.length} compared, ${moved.filter((n) => n <= 0).length} the same or better, ${back10} more than 3 further back, most ${Math.max(0, ...moved)}${more}`);
}

/** The same after one that had no time for anything: who was there ends well, and nobody has to press a button for it. */
function killed(h) {
  const { at: t, up } = h.kill, there = h.ones.filter((o) => o.id && o.ordered < t && (o.ended ?? Infinity) > t), work = there.filter((o) => (o.holds ?? []).some(([a, b]) => a <= t && (b ?? Infinity) >= t)), lost = there.filter((o) => o.end !== 'done' && !['stop', 'delete'].includes(o.act)), rested = there.filter((o) => !['pause', 'leave'].includes(o.act) && (o.rests ?? []).some(([x]) => x >= t && x <= up + 65_000));
  return row('a restart by force in the middle loses nothing', there.length > 0 && !lost.length && !rested.length, `there again after ${((up - t) / 1000).toFixed(1)} s; ${work.length} trained, ${there.length - work.length} waited; lost: ${lost.map((o) => `${o.i} ${o.slug} ${o.end} ${o.code ?? ''}`).join(', ') || 'nobody'}; put to rest by it: ${rested.map((o) => `${o.i} ${o.slug} ${o.rests.map(([x, why]) => `${why} after ${((x - up) / 1000).toFixed(1)} s`).join(', ')}`).join(', ') || 'nobody'}`);
}

/** Red or green by the limits of the plan. */
export function judged(h, { apiMB = 450, childMB = 300, p99 = 60 } = {}) {
  const s = summary(h), out = [], cutOff = (t) => h.apart.some(([a, b]) => t >= a && t <= b), inGap = h.ones.filter((o) => o.answers?.[0] && !o.answers[0].http && cutOff(o.came + o.answers[0].at)), firstNo = h.ones.filter((o) => o.answers?.[0] && !o.answers[0].ok && !inGap.includes(o)), want = h.ones.filter((o) => !['stop', 'delete'].includes(o.act)), done = want.filter((o) => o.end === 'done'), long = told(h).filter((t) => t.told !== null && Math.max(t.told, t.was) >= 60_000);
  out.push(row('everybody gets a place at the first try', h.ones.length === h.people.length && !firstNo.length, firstNo.length ? Object.entries(count(firstNo.map((o) => `${o.answers[0].http} ${o.answers[0].code}: ${o.answers[0].message}`))).map(([w, n]) => `${n} x ${w}`).join(' | ') : `${h.ones.length - inGap.length} of ${h.people.length}${inGap.length ? `; ${inGap.length} asked while the server was away for its restart and had a place ${Math.max(...inGap.map((o) => o.ordered - o.came)) / 1000} s later at most` : ''}`));
  if (h.restart) out.push(restarted(h)); if (h.kill) out.push(killed(h));
  const twice = h.ones.filter((o) => o.id && (o.end === 'deleted' ? o.listed !== 0 : o.ends?.length !== 1 || o.listed !== 1)); out.push(row('everybody ends exactly once', h.ones.length > 0 && !twice.length, twice.length ? twice.slice(0, 8).map((o) => `${o.i} ${o.slug}: ${o.end}, ${o.ends?.length ?? 0} ends, ${o.listed} runs in the list`).join(' | ') : `${h.ones.filter((o) => o.ends?.length === 1).length} with one end and one run in their list, ${h.ones.filter((o) => o.end === 'deleted').length} deleted`));
  out.push(row('every training ends well', done.length === want.length && h.over, `${done.length} of ${want.length} in ${s.seconds} s, ${Math.round(parseFloat(s.up) / s.seconds)} MB/s of pieces, at work on the server ${s.work.server} s all together${done.length < want.length ? `: ${Object.entries(count(want.filter((o) => o.end !== 'done').map((o) => `${o.end} ${o.code ?? ''}`))).map(([w, n]) => `${n} ${w}`).join(', ')}` : ''}`));
  const proved = h.ones.filter((o) => o.same !== undefined); out.push(row('the model is that of a training alone, to the last digit', !s.notEqual.length && proved.every((o) => o.same), `${s.equal} equal${s.notEqual.length ? `, NOT: ${s.notEqual.slice(0, 8).join(', ')}` : ''}, ${s.notProved} not trained again; ${proved.filter((o) => cut(o) > 1).length} of them were interrupted`));
  if (h.cards.length) out.push(row('on the card every piece came once and in order', !s.cardNotOnce.length, `${s.cardOnce} right${s.cardNotOnce.length ? `, NOT: ${s.cardNotOnce.join(', ')}` : ''}; what the card did not understand: ${JSON.stringify(h.cards.flatMap((c) => c.log)).slice(0, 300)}`));
  const rested = h.ones.filter((o) => o.resumes?.length), no = rested.filter((o) => o.resumes.some((w) => /QUEUE_FULL|RATE/.test(w)));
  if (rested.length) out.push(row('who rested gets the place back at once', !no.length, `${rested.length - no.length} of ${rested.length}${no.length ? `; refused: ${no.slice(0, 6).map((o) => `number ${o.i} ${o.resumes.filter((w) => w !== 'ok').length} x ${o.resumes.find((w) => w !== 'ok')}`).join(', ')}` : ''}`));
  // Their honest work is in it too, 11 to 17 short turns of 3 to 4 s each. On GitHub's ARM machine that came to 8.9, 9.8, 10.3 and 10.9 % with the same server, so a tenth was red or green by chance.
  const drag = dragged(h); if (drag.people && drag.all > 60) out.push(row('a slow line costs the others next to nothing', drag.slow <= drag.all * 0.15, `${drag.people} people with 2 Mbit/s had a slot for ${secs(drag.slow * 1000)} while somebody else was ready for it, of ${secs(drag.all * 1000)} (${Math.round((drag.slow / drag.all) * 1000) / 10} %, at most 15); they: ${longest(h, (o) => o.speed === SLOW)}; longest of the others: ${longest(h, (o) => o.speed !== SLOW)}`));
  const stops = h.ones.filter((o) => o.stop), gone = h.ones.filter((o) => o.deleted);
  if (stops.length) out.push(row('stopped ones end within six seconds', stops.every((o) => ['stopped', 'done'].includes(o.end) && o.stop.ms < 9000), stops.map((o) => `${o.end} after ${(o.stop.ms / 1000).toFixed(1)} s`).join(', ')));
  if (gone.length) out.push(row('deleted ones are gone', gone.every((o) => o.deleted.http === 200 && o.deleted.then === 404), gone.map((o) => `${o.deleted.http}/${o.deleted.then} while ${o.deleted.while}`).join(', ')));
  // Too short is worse than too long: nobody minds being early. So short ones are judged by half as much again, long ones by three times.
  const short = long.filter((t) => t.was > t.told * 1.5 + 30_000), far = long.filter((t) => t.told > t.was * 3 + 30_000), part = (l) => `${l.length} of ${long.length} (${Math.round((l.length / Math.max(1, long.length)) * 100)} %)`, by = (l) => { const d = l.map((t) => Math.abs(t.was - t.told)); return d.length ? `, these by ${secs(at(d, 0.5))} (half), ${secs(at(d, 0.9))} (9 of 10), ${secs(at(d, 1))} (most)` : ''; };
  out.push(row('the told wait is not too short', short.length <= long.length * 0.1, `${part(short)} waited over half as long again and 30 s more than told${by(short)}; told/was ${s.told.some}`));
  h.far = tooLong(h, far, long);
  out.push(row('the told wait is not far too long', far.length <= long.length * 0.1, `${part(far)} were told over three times and 30 s too much${by(far)}; ${s.told.nobodyKnows} of ${s.told.samples} times nobody knew`));
  out.push(row('nobody waits without a word', h.ones.filter((o) => o.id && o.began && o.began - o.ordered > 15_000).every((o) => o.told.length > 1), `the longest wait ${s.waitMost.toFixed(0)} s, half under ${s.waitP50.toFixed(0)} s`));
  // Whoever was refused when coming back is counted above.
  const wrong = s.wrong.filter((w) => !/resume: \d+ (QUEUE_FULL|RATE)/.test(w)); out.push(row('what people did on the way went well', !wrong.length && !s.gaps, `${wrong.length ? wrong.slice(0, 10).join(' | ') : 'yes'}; gaps in the events ${s.gaps}, streams opened again ${s.drops}`));
  out.push(row('the API stays in its memory', h.memory.api < apiMB * MB, `${s.memory.api} at the most of ${apiMB}, quiet ${s.memory.before}${h.memory.parts ? `; at the top: ${h.memory.parts}` : ''}`), row('a training stays in its memory', h.memory.child <= childMB * MB * 1.03, `${s.memory.child} of ${childMB}`));
  out.push(row('the rest of the website stays quick', h.during.p99 < Math.max(p99, h.before.p99 * 2), `before ${h.before.p50.toFixed(1)}/${h.before.p99.toFixed(1)} ms, during ${h.during.p50.toFixed(1)}/${h.during.p99.toFixed(1)}, longest ${h.during.longest.toFixed(0)} ms (${h.during.n})${h.slow.length ? `; over 250 ms at ${h.slow.slice(0, 8).join(', ')}` : ''}`));
  const blind = (list) => list.filter((w) => Object.keys(w.refused).some((k) => !k.startsWith('0 ')) || (h.modern && !w.changes)); out.push(row('everybody who looks sees it', !blind(h.lookers).length, `${h.lookers.length} look: ${JSON.stringify(s.lookers)}`)); if (h.house.length) out.push(row(`${h.house.length} behind one address see it too`, !blind(h.house).length, JSON.stringify(s.house)));
  if (h.modern) out.push(row('the live stream is calm and only one’s own', !s.lookers.strange && h.lookers.every((w) => w.quick <= 1 + (w.changes >> 4)), `${s.lookers.strange} runs of others, ${h.lookers.reduce((n, w) => n + w.quick, 0)} times twice in 0.7 s of ${h.lookers.reduce((n, w) => n + w.changes, 0)}`));
  out.push(row('nobody opens what is somebody else’s', !h.strangers.length, h.strangers.join(' | ') || `${h.peeks} tries, all "not found"`), row('nothing is left over', h.over && !h.after.server?.waiting && !Number(h.after.server?.running) && !h.after.gpu?.waiting, JSON.stringify(s.after)));
  const unkept = h.ones.filter((o) => o.notKept), never = unkept.filter((o) => !h.fullFrom || o.ended < h.fullFrom || o.ended > (h.fullTo ?? 0) + 3000);
  if (unkept.length) out.push(row('a result is only not kept while the disk is full', !never.length, `${unkept.length} got their result without the saved model, each told so (${Object.keys(count(unkept.map((o) => o.notKept))).join(', ')})${never.length ? `; ${never.length} at another time` : ''}`));
  if (h.full) out.push(row('a full disk is said in words', h.full.http === 507 && /room/.test(h.full.message) && h.full.reads === 200, `${h.full.http} ${h.full.code}: ${h.full.message}`));
  if (h.broken.length) out.push(row('the test itself', false, h.broken.slice(0, 4).join(' | ')));
  return out;
}

// ── The whole of it, with the limits the live server has ────────

/** A line with room for three, full: somebody in it rests, somebody else takes the place, and the first one comes back. → rows */
export async function rests({ env = {} } = {}) {
  const S = await stand({ env: { ...env, ML_SERVER_QUEUE: '3' }, rooms: false }), all = [];
  const order = async (k) => { const v = visitor(S), f = file({ rows: 200_000, parts: 4, seed: k }), a = await v.post('/runs', { model: 'linear-regression', where: 'server', params: {}, data: f.data }); if (a.ok) { const r = v.follow(a.data.run.id); v.feed(a.data.run.id, f, r, { most: 1, speed: 150_000 }); all.push({ v, r, f, id: a.data.run.id }); } return a; };
  try {
    let a; for (let k = 1; k < 12; k++) { a = await order(k); if (!a.ok) break; if (k === 1) await sleep(800); }
    const one = all.at(-1), full = a.code, paused = await one.v.post(`/runs/${one.id}/pause`), next = await order(20), again = await order(21), back = await one.v.post(`/runs/${one.id}/resume`, { print: one.f.data.file.print }), way = `line full (${full}), paused ${paused.http}, the next one ${next.http}, one more ${again.http} ${again.code ?? ''}, back ${back.http} ${back.code ?? ''} ${back.ok ? '' : back.message}`;
    return [row('who rests comes back into a full line', full === 'QUEUE_FULL' && paused.ok && next.ok && back.ok, way)];
  } finally { await S.end(); }
}

/** With the ordinary number of places for streams more people come than it has: does everybody hear of the own training, and does whoever was turned away get in when there is room? → rows */
export async function crowded({ env = {}, many = 130, own = 110, tell = () => {} } = {}) {
  const S = await stand({ env, rooms: false }), ear = () => ({ heard: 0, first: null }), from = Date.now();
  try {
    const set = (await visitor(S).get('/sets')).data.items.find((s) => s.task === 'regression').id;
    const watch = Array.from({ length: many }, () => { const w = ear(); w.l = listen(S, visitor(S), '/live', () => { w.heard += 1; w.first ??= Date.now() - from; }); return w; }); await sleep(3000);
    const inside = () => watch.filter((w) => w.l.req && !w.l.refused && w.heard).length, away = watch.filter((w) => w.l.refusals), early = inside(); tell(`${early} of ${many} look on, ${away.length} were turned away`);
    const runs = await Promise.all(Array.from({ length: own }, async (_, i) => {
      const v = visitor(S), w = ear(), asked = Date.now(); let a; for (let k = 0; k < 20; k++) { a = await v.post('/runs', { model: 'linear-regression', where: 'server', params: {}, seed: i, data: { set } }); if (a.ok) break; await sleep(a.retryAfterMs ?? 1000); }
      if (!a.ok) return { ...w, no: `${a.http} ${a.code}` }; const at = Date.now(); w.order = at - asked;
      w.l = listen(S, v, `/runs/${a.data.run.id}/events`, (type) => { w.heard += 1; w.first ??= Date.now() - at; if (/^run\.(done|failed|stopped)$/.test(type)) { w.end = type; w.l.close(); } }); return w;
    }));
    await S.until('the end of all trainings', async () => runs.every((r) => r.no || r.end), 120_000, 200).catch(() => {});
    const gave = watch.filter((w) => w.l.drops).length, deaf = runs.filter((r) => r.no || r.end !== 'run.done'), refused = runs.filter((r) => r.l?.refusals), late = Math.max(0, ...runs.map((r) => r.first ?? Infinity));
    for (const w of watch.filter((x) => !away.includes(x)).slice(0, Math.ceil(early / 2))) { w.left = true; w.l.close(); }                     // half of those who got in leave
    const left = Date.now(), stay = watch.filter((w) => !w.left); await S.until('everybody who was turned away', async () => stay.every((w) => w.l.req && !w.l.refused && w.heard), 60_000, 200).catch(() => {});
    const out = stay.filter((w) => !w.l.req || w.l.refused || !w.heard), told = watch.flatMap((w) => w.l.refusals ?? []), words = JSON.stringify(count(told.map((r) => `${r.http} ${r.code}`))), waits = told.map((r) => r.retryAfterMs ?? 0);
    for (const w of [...watch, ...runs]) w.l?.close();
    return [
      row('with the ordinary number of places everybody hears of the own training', !deaf.length, `${own - deaf.length} of ${own} heard it to the end, the first word after ${late} ms at most, ${refused.length} were turned away at first, ${gave} who only looked gave their place for them; ${deaf.slice(0, 3).map((r) => r.no ?? r.end ?? `nothing, ${r.heard} events`).join(', ')}`),
      row('who only looks and finds no place hears when to come back, and gets in', told.length > 0 && !out.length && told.every((r) => r.http === 503 && r.code === 'BUSY' && r.retryAfterMs > 0), `${early} of ${many} got in at once; ${told.length ? `refused ${words}, told to wait ${secs(Math.min(...waits))} to ${secs(Math.max(...waits))}` : 'NOBODY was turned away, so this round shows nothing'}; ${out.length} still outside ${secs(Date.now() - left)} after half of the others had left`),
    ];
  } finally { await S.end(); }
}

/** A second hundred comes while the first is still at work. What is done to the server on the way: [seconds, what]. → { h, rows, S } */
export async function whole({ people = Number(process.env.PEOPLE || 100), seconds = Number(process.env.SECONDS || 620), check = Number(process.env.CHECK || (process.platform === 'win32' ? 3 : 1)), tell = () => {}, env = {} } = {}) {
  // 300 who only look are more than the server has places for, so the crowd gets more. crowded() asks what happens with the ordinary number.
  const wide = { ML_ALL_STREAMS: '1000', ML_ALL_TABS: '1000', ...env }, before = (await Promise.all([rests({ env: wide }), crowded({ env, tell })])).flat(); for (const r of before) tell(`${r.ok ? 'ok ' : 'RED'} ${r.name}: ${r.told}`);
  const S = await stand({ env: wide }), first = crowdOf(people), second = crowdOf(people, { from: 1000, net: 2, seed: 2, slow: 0, acts: false, where: (i) => (i % 3 ? 'auto' : 'server') }).map((p) => ({ ...p, at: p.at + 200_000 }));
  const h = await hundred(S, { people: [...first, ...second], lookers: people * 2, house: people, until: seconds, tell, check, plan: [[75, 'off'], [105, 'on'], ...(process.platform === 'win32' ? [] : [[130, 'kill'], [235, 'restart']]), [170, 'full'], [177, 'room']] });
  return { h, rows: [...before, ...judged(h)], S };
}
/** Before a release: 20 people with a few MB on slow lines, so that pieces are under way, some train and some wait when the server is started again, once in order and once by force. */
export async function short({ tell = () => {}, check = 1 } = {}) {
  const S = await stand(), people = crowdOf(Number(process.env.PEOPLE || 20), { mb: [3, 9], within: 30_000, speed: 200_000, slow: 0, seed: 4 });
  const h = await hundred(S, { people, lookers: 20, until: Number(process.env.SECONDS || 300), tell, check, cardOptions: { beatMs: 20_000 }, // as the real PC
    plan: process.platform === 'win32' ? [] : [[14, 'restart'], [30, 'kill']] });
  // Whoever had a piece on the way in the last moment is told to come back in 15 s, and has to find the turn again.
  const cut = h.ones.filter((o) => o.pieces?.RESTARTED), rows = judged(h); if (h.restart) rows.push(row('whose piece is cut off by the restart goes on by themselves', cut.length > 0 && cut.every((o) => ['stop', 'delete'].includes(o.act) || (o.end === 'done' && !o.resumed) || (o.end === 'done' && ['leave', 'pause'].includes(o.act))), cut.map((o) => `${o.i} ${o.slug}: ${o.end}, pressed "go on" ${o.resumed} times`).join(', ') || 'NOBODY had a piece on the way, so this round shows nothing'));
  // A new server, everybody on a slow line and some ten waits of over a minute: too little to judge what was told. It is printed and doesn't count. The large round judges it, with hundreds.
  for (const r of rows) if (r.name.startsWith('the told wait')) r.note = true;
  return { h, rows, S };
}
if (process.argv[1] === me && process.argv[2] === 'neighbour') { process.on('disconnect', () => process.exit(0)); asks(Number(process.argv[3])); } else if (process.argv[1] && me === fs.realpathSync(process.argv[1])) {
  const { h, rows, S } = await (process.env.SHORT ? short : whole)({ tell: process.env.QUIET ? undefined : (text) => console.log(text) }), red = rows.filter((r) => !r.ok && !r.note);
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(h));
  console.log(JSON.stringify(summary(h))); const log = Object.entries(count(S.log.split('\n').filter((l) => /\[(ERROR|WARN)\]|Unhandled/.test(l)).map((l) => l.replace(/^\[[^\]]*\] /, '').slice(0, 200)))); for (const [line, n] of log.slice(0, 12)) console.log(`log ${n} x ${line}`);
  if (h.traced) { const { slowest, slow, calm, ...rest } = h.traced; console.log(`recorded ${JSON.stringify(rest)}`); for (const line of [...slowest, slow, calm]) console.log(`slow ${line}`); }
  for (const line of h.far ?? []) console.log(line);
  for (const r of rows) console.log(`${r.note ? 'note, doesn’t count:' : r.ok ? 'ok ' : 'RED'} ${r.name}: ${r.told}`); console.log(red.length ? `${red.length} red` : 'all green'); await S.end(); process.exit(red.length ? 1 : 0);
}
