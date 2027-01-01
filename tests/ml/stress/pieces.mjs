// What the taking in of pieces costs whoever asks something else, and nothing but that: two versions, by turns, on the same machine.
//
//   node tests/ml/stress/pieces.mjs <folder of the version before> <folder of the version after>        about 7 minutes
//   ROUNDS=3  SECONDS=20 (a step)  CORES=0,1  ASKERS=2,3  PIECES_KEEP=<folder for the figures>  PORT=4233
//
// Each round starts a fresh small server around takePiece() and the windows of that version: no line, no training, no database. Twenty
// people send at once, half of them packed, pieces of 2.9 and of 4.5 MB. What is here is taken out four times a second, as a training would.
//   quiet   nobody sends
//   same    the same amount for both versions: the twenty give 36 MB a second together (unpacked; SAME_MB=60 for more). That has to stay under
//           what a version allows itself at most, so that none of them looks better only because it takes less
// Four of the twenty are at work, two here and two on the card, the others are next in line: a version may let those come first.
//   full    each sends as fast as a line of 100 Mbit/s allows, one piece after the other. Here a version may refuse, and then they come again
// Fifty times a second somebody else asks something small. Through the real line only the runs at work and the next few may send, so twenty at
// once is more than the whole API lets happen: this shows what a piece costs, not what a visitor feels.
//
// "Better" or "worse" is only said when no round of the one version reaches into those of the other. Red is the version after with a round of
// the loop over 20 ms in any step (without the time it waited for a core), a refusal at the same amount, or an answer that should not be.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import { chance } from './visitor.mjs';

const me = fileURLToPath(import.meta.url), here = path.dirname(me), LINUX = process.platform === 'linux', PORT = Number(process.env.PORT ?? 4233);
const PEOPLE = 20, AT_WORK = 4, ROWS = 65_536, PARTS = 400, MB = 1_000_000, LINE = 12.5 * MB, SHARE = (Number(process.env.SAME_MB ?? 36) * MB) / PEOPLE, ROUNDS = Number(process.env.ROUNDS ?? 3), SECONDS = Number(process.env.SECONDS ?? 20), STILL = 20;
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); }), one = (n) => Math.round(n * 10) / 10, say = (...a) => console.log(...a);
const at = (list, p) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
const columns = (i) => (i % 2 ? 16 : 10), packed = (i) => i % 4 > 1;

// ── The server ──────────────────────────────────────────────────

async function server(root) {
  const own = (p) => import(pathToFileURL(path.join(root, p)).href), express = createRequire(path.join(root, 'package.json'))('express');
  const { takePiece } = await own('services/ml/feed.js'), { Window, heldNow } = await own('services/ml/window.js'), { PIECES } = await own('services/ml/config.js');
  globalThis.held = heldNow;
  const fresh = (i) => Object.assign(new Window({ parts: PARTS, passes: 50, d: columns(i), max: PIECES.windowBytes }), { atWork: i < AT_WORK }), windows = Array.from({ length: PEOPLE }, (_, i) => fresh(i));
  setInterval(() => { for (const w of windows) while (w.take()); }, 250);
  const app = express();
  app.get('/small', (_, res) => res.json({ ok: true, at: Date.now() }));
  app.get('/afresh', (_, res) => { windows.forEach((w, i) => { w.close(); windows[i] = fresh(i); }); res.json({ ok: true }); });
  app.put('/pieces/:who/:pass/:part', async (req, res) => {
    const who = Number(req.params.who), run = { parts: PARTS, columns: columns(who), rows: PARTS * ROWS, classes: null };
    try { res.json(await takePiece(req, { window: windows[who], run, pass: Number(req.params.pass), part: Number(req.params.part), answer: 'number', counted() {} })); } catch (err) { if (!res.headersSent) res.status(err.status ?? 500).json({ code: err.code ?? err.name, message: err.message, retryAfterMs: err.more?.retryAfterMs }); }
  });
  process.on('message', () => process.send({ figures: globalThis.figures() }));
  app.listen(PORT, '127.0.0.1', () => process.send({ ready: true }));
}

// ── The twenty ──────────────────────────────────────────────────

async function people() {
  // The numbers are made once. A piece is its own head and these, so making one costs next to nothing here. Two packed parts behind each other are one packed body.
  const kinds = [10, 16].map((d) => { const X = new Float32Array(ROWS * d), y = new Float32Array(ROWS); const r = chance(d); for (let i = 0; i < X.length; i++) X[i] = Math.floor(r() * 16) - 8; for (let i = 0; i < ROWS; i++) y[i] = (i % 97) / 3; const rest = Buffer.concat([Buffer.from(X.buffer), Buffer.from(y.buffer)]); return { d, rest, small: zlib.gzipSync(rest, { level: 1 }) }; });
  const made = (i, pass, part) => {
    const k = kinds.find((x) => x.d === columns(i)), text = Buffer.from(JSON.stringify({ n: ROWS, d: k.d, type: 'f32', y: true, pass, part, of: PARTS, from: part * ROWS })), head = Buffer.alloc((8 + text.length + 7) & ~7);
    head.write('MLP1', 0, 'latin1'); head.writeUInt32LE(text.length, 4); text.copy(head, 8);
    return { whole: head.length + k.rest.length, sum: zlib.crc32(k.rest, zlib.crc32(head)).toString(16).padStart(8, '0'), body: packed(i) ? [zlib.gzipSync(head), k.small] : [head, k.rest] };
  };
  let how = null, go = 0, f = null; const clear = () => { f = { taken: 0, bytes: 0, took: [], refused: {}, atOnce: [] }; }, flying = new Set(), next = Array(PEOPLE).fill(0), agents = next.map(() => new http.Agent({ keepAlive: true }));
  clear();
  setInterval(() => { if (how) f.atOnce.push(flying.size); }, 100);
  const put = (i, p, url) => new Promise((done) => {
    const size = p.body[0].length + p.body[1].length, speed = how === 'same' ? (SHARE * size) / p.whole : LINE, from = performance.now(), all = p.body;
    const req = http.request({ host: '127.0.0.1', port: PORT, method: 'PUT', path: url, agent: agents[i], headers: { 'content-type': 'application/octet-stream', 'content-length': size, 'x-piece-sum': p.sum, ...(packed(i) && { 'content-encoding': 'gzip' }) } });
    let over = false, which = 0, sent = 0, due = from, part = null; const size1 = how === 'same' ? 16_384 : 65_536; const end = (x) => { if (!over) { over = true; done({ ...x, took: performance.now() - from }); } };
    req.on('error', (err) => end({ http: 0, code: err.code ?? 'CUT' }));
    req.on('response', (res) => { let t = ''; res.on('data', (d) => { t += d; }); res.on('close', () => { let j = {}; try { j = JSON.parse(t); } catch { /* */ } end({ http: res.statusCode, ...j }); if (res.statusCode !== 200) req.destroy(); }); });
    const step = () => {
      for (;;) {
        if (over || req.destroyed) return;
        // A part leaves when a line of this speed would have carried it, the last one too.
        const t = performance.now(); if (!part) { part = all[which].subarray(sent, sent + size1); sent += part.length; due = Math.max(due, t - 50) + (part.length / speed) * 1000; }
        if (due > t + 1) { setTimeout(step, due - t); return; }
        const more = req.write(part); part = null;
        if (sent >= all[which].length) { which += 1; sent = 0; if (which === 2) { req.end(); return; } }
        if (!more) { req.once('drain', step); return; }
      }
    };
    step();
  });
  const person = async (i, mine) => {
    await sleep((i / PEOPLE) * 2000);
    while (go === mine) {
      const k = next[i], p = made(i, Math.floor(k / PARTS), k % PARTS); flying.add(i); const a = await put(i, p, `/pieces/${i}/${Math.floor(k / PARTS)}/${k % PARTS}`); flying.delete(i);
      if (go !== mine) return;
      if (a.http === 200) { next[i] += 1; f.taken += 1; f.bytes += p.whole; f.took.push(a.took); continue; }
      const why = `${a.http} ${a.code}${i < AT_WORK ? ' to a run at work' : ''}`; f.refused[why] = (f.refused[why] ?? 0) + 1; await sleep(a.retryAfterMs ?? 250);
    }
  };
  process.on('message', async (word) => {
    if (word === 'figures') { process.send({ figures: { taken: f.taken, mbASecond: one(f.bytes / MB), took: { p50: one(at(f.took, 0.5)), p99: one(at(f.took, 0.99)) }, refused: f.refused, atOnce: at(f.atOnce, 0.5) } }); clear(); return; }
    go += 1; how = ['same', 'full'].includes(word) ? word : null;
    if (how) for (let i = 0; i < PEOPLE; i++) person(i, go);
    else { for (let i = 0; i < 100 && flying.size; i++) await sleep(50); for (const a of agents) a.destroy(); next.fill(0); }
    process.send({ set: true });
  });
  process.send({ ready: true });
}

// ── Whoever asks something else, and the table ──────────────────

const small = () => new Promise((done) => { const from = performance.now(), req = http.get({ host: '127.0.0.1', port: PORT, path: '/small', agent: false, timeout: 10_000 }, (res) => { res.resume(); res.on('end', () => done({ ok: res.statusCode === 200, ms: performance.now() - from })); }); req.on('timeout', () => req.destroy()); req.on('error', () => done({ ok: false, ms: performance.now() - from })); });
async function asking(ms) {
  const took = [], all = [], from = performance.now(); let bad = 0;
  for (let n = 0; performance.now() - from < ms; n++) { const wait = from + n * 20 - performance.now(); if (wait > 0) await sleep(wait); all.push(small().then((a) => { took.push(a.ms); if (!a.ok) bad += 1; })); }
  await Promise.all(all); return { n: took.length, p50: one(at(took, 0.5)), p99: one(at(took, 0.99)), longest: one(Math.max(...took)), bad };
}
const talk = (child, name) => { const ears = []; child.on('message', (m) => ears.splice(0).forEach((f) => f(m))); child.on('exit', (code) => { child.over = true; ears.splice(0).forEach((f) => f({ fell: `${name} ended with ${code}` })); }); return (word) => new Promise((done, fail) => { if (child.over) { fail(new Error(`${name} is gone`)); return; } const timer = setTimeout(() => fail(new Error(`${name} says nothing to "${word}"`)), 30_000); ears.push((m) => { clearTimeout(timer); if (m.fell) fail(new Error(m.fell)); else done(m); }); if (word) child.send(word); }); };
const start = (cores, args, more = {}) => spawn(...(LINUX ? ['taskset', ['-c', cores, process.execPath, ...args]] : [process.execPath, args]), { stdio: ['ignore', 'inherit', 'inherit', 'ipc'], windowsHide: true, ...more });

async function round(root, cores, askers, home) {
  const folder = fs.mkdtempSync(path.join(home, 'round-')), keys = ['PATH', 'Path', 'HOME', 'TEMP', 'TMP', 'TMPDIR', 'SystemRoot', 'USERPROFILE'], env = Object.fromEntries(keys.filter((k) => process.env[k]).map((k) => [k, process.env[k]]));
  const s = start(cores, ['--import', pathToFileURL(path.join(here, 'pieces.inside.mjs')).href, me, 'server', root], { cwd: folder, env: { ...env, PORT: String(PORT), NODE_ENV: 'production' } }), tell = talk(s, 'the server'); await tell();
  const p = start(askers, [me, 'people'], { env: { ...env, PORT: String(PORT) } }), order = talk(p, 'the twenty'); await order();
  const threads = () => fs.readdirSync(folder).filter((f) => f.startsWith('thread-')).flatMap((f) => fs.readFileSync(path.join(folder, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
  const out = {};
  try {
    await asking(2000);                                                   // what is slow only the first time
    await order('full'); await sleep(4000); await order('rest'); await new Promise((r) => { http.get({ host: '127.0.0.1', port: PORT, path: '/afresh' }, (x) => { x.resume(); x.on('end', r); }); }); await sleep(1000);
    for (const step of ['quiet', 'same', 'full']) {
      if (step !== 'quiet') { await order(step); await sleep(3000); }
      await tell('figures'); await order('figures');
      const ask = await asking((step === 'quiet' ? 0.4 : 1) * SECONDS * 1000), { figures: inside } = await tell('figures'), { figures: sent } = await order('figures');
      await sleep(600); const there = threads().filter((t) => t.at > inside.from && t.at <= inside.to + 500), seconds = (inside.to - inside.from) / 1000;
      const apart = {}; for (const t of there) for (const [k, x] of Object.entries(t.steps)) { const a = apart[k] ??= { n: 0, ms: 0, most: 0 }; a.n += x.n; a.ms += x.ms; a.most = Math.max(a.most, x.most); }
      out[step] = { ask, sent: { ...sent, mbASecond: one(sent.mbASecond / seconds) }, seconds, ...inside, thread: { steps: apart, gcs: there.flatMap((t) => t.gcs) } };
      if (step !== 'quiet') { await order('rest'); await new Promise((r) => { http.get({ host: '127.0.0.1', port: PORT, path: '/afresh' }, (x) => { x.resume(); x.on('end', r); }); }); await sleep(1500); }
    }
  } finally { p.kill(); s.kill(); for (let i = 0; i < 50 && !(s.over && p.over); i++) await sleep(100); }
  return out;
}

const perSecond = (x, seconds) => one((x?.ms ?? 0) / seconds), gcOf = (gcs, kind) => { const l = gcs.filter((g) => !kind || g.kind === kind); return { n: l.length, ms: l.reduce((n, g) => n + g.ms, 0), most: Math.max(0, ...l.map((g) => g.ms)), outside: l.filter((g) => g.outside).length }; };
const top = (looks) => looks.reduce((a, b) => (b.all > (a?.all ?? 0) ? b : a), null), mb = (n) => Math.round(n / 1_048_576), over = (r) => r.still.filter((s) => s.ms > STILL), bare = (r) => over(r).filter((s) => s.ms - s.wait > STILL);
/** What is compared: [name, the figure of a step, more is better] */
const LINES = [
  ['99 of 100 small answers within, ms', (r) => r.ask.p99], ['the longest of them, ms', (r) => r.ask.longest],
  ['standstills over 20 ms', (r) => over(r).length], ...(LINUX ? [['… without the waiting for a core', (r) => bare(r).length]] : []), ['the longest standstill, ms', (r) => Math.max(0, ...r.still.map((s) => s.ms))],
  ['the loop was busy, % of the time', (r) => one(r.busy * 100)], ['the whole process, % of a core', (r) => one(r.core)],
  ['tidying up memory, ms a second', (r) => perSecond(gcOf(r.gcs), r.seconds)], ['… large collections, in all', (r) => gcOf(r.gcs, 'large').n], ['… the longest, ms', (r) => one(gcOf(r.gcs).most)],
  ['taken in, MB a second', (r) => r.sent.mbASecond, true], ['refused', (r) => Object.values(r.sent.refused).reduce((a, b) => a + b, 0)], ['one piece, half of them within, ms', (r) => r.sent.took.p50],
  ['memory of the process at most, MB', (r) => mb(top(r.looks)?.all ?? 0)], ['… outside the heap at most, MB', (r) => mb(Math.max(0, ...r.looks.map((l) => l.outside)))], ['… outside it beyond the windows, MB', (r) => mb(Math.max(0, ...r.looks.map((l) => l.outside - l.windows)))],
];

async function main([before, after]) {
  if (!before || !after) { say('pieces.mjs <folder of the version before> <folder of the version after>'); return 3; }
  const roots = { before: path.resolve(before), after: path.resolve(after) }, cores = process.env.CORES ?? '0,1', askers = process.env.ASKERS ?? '2,3', home = fs.mkdtempSync(path.join(process.env.STRESS_TEMP || os.tmpdir(), 'pieces-')), all = { before: [], after: [] };
  if (LINUX) spawnSync('taskset', ['-pc', askers, String(process.pid)]); else say('Not Linux: nothing is tied to cores here and the waiting for a core is not known. Good for a try, not for a judgement.\n');
  // A folder somebody is working in is not the version its last commit says. So that is said, and it makes the round one that doesn't count.
  const git = (root, ...a) => spawnSync('git', ['-C', root, ...a], { encoding: 'utf8' }).stdout?.trim() ?? '', changed = [];
  const named = (root) => { if (fs.existsSync(path.join(root, 'VERSION'))) return fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim(); const open = git(root, 'status', '--porcelain', '--', 'services', 'helpers', 'workers'); if (open) changed.push(root); return `${git(root, 'log', '-1', '--format=%h %s') || root}${open ? ', AND CHANGES THAT ARE NOT COMMITTED' : ''}`; };
  say(`${process.platform} ${process.arch}, Node ${process.version}, the server on ${cores}, the others on ${askers}\nbefore: ${named(roots.before)}\nafter:  ${named(roots.after)}\n`);
  const turns = Array.from({ length: ROUNDS }, (_, i) => (i % 2 ? ['after', 'before'] : ['before', 'after'])).flat();
  for (const [i, which] of turns.entries()) {
    const r = await round(roots[which], cores, askers, home); all[which].push(r);
    say(`${i + 1} of ${turns.length}, ${which}: ${['quiet', 'same', 'full'].map((s) => `${s} ${r[s].ask.p99} ms${s === 'quiet' ? '' : `, ${r[s].sent.mbASecond} MB/s, ${over(r[s]).length} standstills`}`).join(' | ')}`);
  }
  if (process.env.PIECES_KEEP) { fs.mkdirSync(process.env.PIECES_KEEP, { recursive: true }); fs.writeFileSync(path.join(process.env.PIECES_KEEP, `pieces-${Date.now()}.json`), JSON.stringify(all)); }

  const red = [];
  for (const step of ['quiet', 'same', 'full']) {
    say(`\n── ${{ quiet: 'quiet', same: `the same amount for both, ${one((PEOPLE * SHARE) / MB)} MB a second`, full: 'each as fast as their line' }[step]}${step === 'quiet' ? '' : `, ${at([...all.before, ...all.after].map((r) => r[step].sent.atOnce), 0.5)} sending at once`}`);
    for (const [name, f, more] of LINES) {
      if (step === 'quiet' && /taken|refused|piece/.test(name)) continue;
      const [b, a] = ['before', 'after'].map((k) => all[k].map((r) => f(r[step]))), lower = Math.max(...a) < Math.min(...b), higher = Math.min(...a) > Math.max(...b), verdict = lower || higher ? (lower !== !!more ? 'better' : 'worse') : 'no clear difference';
      say(`   ${name.padEnd(38)} ${b.join(' / ').padEnd(26)} ${a.join(' / ').padEnd(26)} ${ROUNDS < 3 ? '' : verdict}`);
    }
    if (step === 'quiet') continue;
    say('   the steps of a piece, ms on average (most)   before on the loop, after on the loop, after in the thread');
    const sum = (list) => { const t = {}; for (const s of list) for (const [k, x] of Object.entries(s)) { const o = t[k] ??= { n: 0, ms: 0, most: 0 }; o.n += x.n; o.ms += x.ms; o.most = Math.max(o.most, x.most); } return t; };
    const pieces = (k) => all[k].reduce((n, r) => n + r[step].sent.taken, 0) || 1, b = sum(all.before.map((r) => r[step].steps)), a = sum(all.after.map((r) => r[step].steps)), t = sum(all.after.map((r) => r[step].thread.steps)), cell = (x, k) => (x ? `${one(x.ms / pieces(k))} (${one(x.most)})` : '-').padEnd(16);
    for (const k of new Set([...Object.keys(b), ...Object.keys(a), ...Object.keys(t)])) say(`      ${k.padEnd(42)} ${cell(b[k], 'before')} ${cell(a[k], 'after')} ${cell(t[k], 'after')}`);
    for (const k of ['before', 'after']) {
      const g = ['small', 'steps', 'large'].map((kind) => { const x = all[k].map((r) => gcOf(r[step].gcs, kind)).reduce((p, q) => ({ n: p.n + q.n, ms: p.ms + q.ms, most: Math.max(p.most, q.most), outside: p.outside + q.outside })); return `${kind} ${x.n}x, ${Math.round(x.ms)} ms, most ${one(x.most)}${x.outside ? `, ${x.outside} because of buffers` : ''}`; });
      const m = all[k].map((r) => top(r[step].looks)).reduce((p, q) => (q.all > p.all ? q : p));
      say(`   ${k}: memory tidied up on the loop: ${g.join('; ')}`);
      say(`   ${k}: most memory ${mb(m.all)} MB = heap ${mb(m.heap)}, outside the heap ${mb(m.outside)} (pieces in the windows ${mb(m.windows)}), threads ${mb(m.threads)}, the rest ${mb(m.all - m.heap - m.outside - m.threads)}`);
      const worst = all[k].flatMap((r) => over(r[step])).sort((x, y) => y.ms - x.ms);
      say(`   ${k}: ${worst.length} standstills over ${STILL} ms in ${ROUNDS} rounds`); for (const s of worst.slice(0, 8)) say(`      ${String(s.ms).padStart(6)} ms${LINUX ? ` (${s.ran} at work, ${s.wait} without a core)` : ''}   ${s.what.slice(0, 5).join(' | ') || 'nothing that has a name'}`);
    }
    for (const r of all.after) { if (bare(r[step]).length) red.push(`${step}: ${bare(r[step]).length} standstills over ${STILL} ms${LINUX ? ', without the waiting for a core' : ''}`); for (const [why, n] of Object.entries(r[step].sent.refused)) if (step === 'same' || !/^503 BUSY$/.test(why)) red.push(`${step}: ${n} x ${why}`); if (r[step].ask.bad) red.push(`${step}: ${r[step].ask.bad} small questions without an answer`); }
  }
  const place = (k) => (all[k].some((r) => r.same.thread.steps['looking through the numbers']) ? 'in a thread' : 'on the loop'); say(`\nthe numbers are looked through: before ${place('before')}, after ${place('after')}`);
  say(); for (const r of red) say(`RED    the version after: ${r}`); say(red.length ? `RED: ${red.length} things` : 'GREEN');
  if (changed.length) { say(`UNSURE: there are changes that are not committed in ${changed.join(' and ')}, so nobody can say later what was measured`); return 2; }
  return red.length ? 1 : 0;
}

const [role, ...rest] = process.argv.slice(2);
if (role === 'server') await server(rest[0]); else if (role === 'people') await people(); else main([role, ...rest]).then((code) => process.exit(code), (err) => { say(`BROKEN: ${err.stack}`); process.exit(3); });
