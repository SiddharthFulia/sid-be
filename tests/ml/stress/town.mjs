// The people of hundred.mjs, in processes of their own: each has a browser with a key, an address, a line of some speed and a file of 100 to 200 MB
// (big.mjs) or a small table, orders a run, watches it, sends the pieces it asks for as src/ml/data/send.js does, and does what people do on the
// way: leave and come back, reload, pause, stop, delete. What they saw goes to the main process as one plain object each.
//
//   const t = await town(S, people, { ear })          ear(what): { told } while it goes on, { one } when somebody is through
//   await t.done    t.tell({ … })    t.stop()
import { fork } from 'node:child_process';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bigFile, hashOfState, modelOf } from './big.mjs';
import { ROOT, sleep } from './stand.mjs';
import { chance, newKey, pack, visitor } from './visitor.mjs';

const me = fileURLToPath(import.meta.url), ENDS = ['run.done', 'run.failed', 'run.stopped'];
const trim = ({ http: code, ok, code: word, message, retryAfterMs, data, took }) => ({ http: code, ok, code: word, message, retryAfterMs, took: Math.round(took), ...(data && !data.run && { data }) });
/** Asks again when nothing came back at all: the server was being started again. */
async function surely(ask, ms = 60_000) { for (const end = Date.now() + ms; ;) { const a = await ask(); if (a.http || Date.now() > end) return a; await sleep(500 + Math.random() * 500); } }

/** Any event stream, opened again when it drops. hear(type, data). → { close(), drops, refused, opens, bytes } */
export function listen(S, v, route, hear, { again = true } = {}) {
  const l = { closed: false, drops: 0, refused: null, opens: 0, bytes: 0, req: null };
  const open = () => {
    if (l.closed) return;
    const req = http.request({ host: '127.0.0.1', port: S.port, path: `/api/ml${route}`, headers: v.headers(), agent: false }); l.req = req; let text = '';
    const gone = () => { if (l.req !== req) return; l.req = null; if (!l.closed && again) { if (!l.refused) l.drops += 1; setTimeout(open, l.refused?.retryAfterMs ?? 200 + Math.random() * 800); } };   // who is turned away comes back when it was told to
    req.on('error', gone);
    req.on('response', (res) => {
      if (res.statusCode !== 200) { let b = ''; res.on('data', (d) => { b += d; }); res.on('end', () => { let j = {}; try { j = JSON.parse(b); } catch { /* */ } l.refused = { http: res.statusCode, code: j.code, message: j.message, retryAfterMs: j.retryAfterMs }; (l.refusals ??= []).push(l.refused); gone(); }); return; }
      l.opens += 1; l.refused = null; res.setEncoding('utf8');
      res.on('data', (d) => { l.bytes += d.length; text += d; for (let i; (i = text.indexOf('\n\n')) >= 0;) { const block = text.slice(0, i); text = text.slice(i + 2); const type = /^event: (.*)$/m.exec(block)?.[1], data = /^data: (.*)$/m.exec(block)?.[1]; if (type) hear(type, data ? JSON.parse(data) : null, l); } });
      res.on('error', () => {}); res.on('close', gone);
    });
    req.end();
  };
  l.close = () => { l.closed = true; l.req?.destroy(); };
  open(); return l;
}

/** One line to the internet for everything somebody sends at the same time. speed: bytes a second, 0: as fast as it goes. */
class Line {
  constructor(speed) { Object.assign(this, { speed, free: 0, bytes: 0 }); }
  write(req, bytes) {
    if (!this.speed) { this.bytes += bytes.length; req.end(bytes); return; }
    let at = 0; const size = Math.max(1024, Math.min(65536, Math.round(this.speed / 20)));
    const step = () => { if (req.destroyed) return; const part = bytes.subarray(at, at + size); at += part.length; this.bytes += part.length; this.free = Math.max(this.free, Date.now()) + (part.length / this.speed) * 1000; if (at >= bytes.length) { setTimeout(() => { if (!req.destroyed) req.end(part); }, this.free - Date.now()); return; } req.write(part); setTimeout(step, this.free - Date.now()); };
    step();
  }
}

/** src/ml/data/send.js without its worker: one piece at a time at first, up to four where the line is quick; nothing without a wish; longer and longer pauses after a refusal. */
export function sender(v, id, f, run, r, line) {
  const s = { answers: {}, sent: 0, pieces: new Map(), over: false, rests: false }, way = new Map(), arrived = new Map(); let lanes = 1, until = 0, tries = 0, timer = 0, feed = null;
  const word = (w) => { s.answers[w] = (s.answers[w] ?? 0) + 1; };
  const wait = (ms = 0) => { const now = Date.now(), more = Math.min(15_000, 500 * 2 ** tries) * (0.5 + Math.random() / 2); if (now >= until) tries += 1; until = Math.max(until, now + ms + more); clearTimeout(timer); timer = setTimeout(next, Math.max(20, until - now)); };
  const cut = () => { for (const one of way.values()) one.req?.destroy(); };
  async function bring(key, pass, part) {
    const mine = {}; way.set(key, mine); const p = await f.piece(pass, part, run);
    if (s.over || s.rests || !feed?.want?.some(([a, b]) => a === pass && b === part)) { way.delete(key); next(); return; }
    const began = Date.now(), a = await v.put(`/runs/${id}/pieces/${pass}/${part}`, (req) => { mine.req = req; line.write(req, p.body); }, { headers: { ...p.headers, 'content-length': p.body.length }, timeout: 150_000 }), took = Date.now() - began;
    if (way.get(key) === mine) way.delete(key);
    if (s.over) return;
    if (a.ok) { s.onPiece?.(); word(a.data?.taken ? 'taken' : 'have'); s.sent += 1; s.pieces.set(key, (s.pieces.get(key) ?? 0) + 1); arrived.set(key, Date.now()); tries = 0; lanes = took < 1500 ? Math.min(4, lanes + 1) : took > 6000 ? Math.max(1, lanes - 1) : lanes; feed = { ...feed, want: (feed?.want ?? []).filter(([x, y]) => x !== pass || y !== part) }; } else {
      word(a.code ?? a.http);
      if (['OVER', 'NOT_FOUND'].includes(a.code)) { s.stop(); return; }
      if (a.code === 'NOT_WANTED') { feed = { ...feed, want: [], ...a.data?.feed }; if (feed.want.length) wait(); } else if (['VALIDATION', 'TOO_LARGE', 'UNFIT'].includes(a.code)) { s.wrong = `${a.http} ${a.code}: ${a.message}`; s.stop(); return; } else if (!s.rests) wait(a.retryAfterMs ?? 0);
    }
    next();
  }
  function next() {
    if (s.over || s.rests || Date.now() < until) return;
    for (const [pass, part] of feed?.want ?? []) {
      if (way.size >= lanes) return;
      const key = `${pass}/${part}`, since = Date.now() - (arrived.get(key) ?? -Infinity);
      if (way.has(key)) continue;
      if (since < 2500) { clearTimeout(timer); timer = setTimeout(next, 2500 - since); continue; }
      bring(key, pass, part);
    }
  }
  s.hear = (e) => { if (e.type === 'run.feed') { feed = e; next(); } else if (['run.queued', 'run.paused'].includes(e.type)) { feed = { ...feed, want: [] }; cut(); } };
  s.stop = () => { s.over = true; clearTimeout(timer); cut(); };
  if (r.feed) { feed = r.feed; next(); }
  return s;
}

/** A small table of somebody's own, and what its order looks like. */
export function smallTable({ rows, d, needs, seed }) {
  const r = chance(seed), X = new Float32Array(rows * d), y = needs === 'none' ? null : new Float32Array(rows), classes = needs === 'class' ? ['no', 'maybe', 'yes'] : null;
  for (let i = 0; i < rows; i++) { let s = 0; const k = Math.floor(r() * 3); for (let j = 0; j < d; j++) { const v = Math.fround(r() * 2 - 1 + (needs === 'none' ? k * 3 * (j % 2) : 0)); X[i * d + j] = v; s += v * ((j % 3) - 1); } if (y) y[i] = classes ? (s < -0.4 ? 0 : s < 0.4 ? 1 : 2) : Math.fround(s + r() * 0.1); }
  return { n: rows, d, X, y, classes, columns: Array.from({ length: d }, (_, j) => ({ name: `c${j + 1}`, kind: 'number' })), target: !y ? null : classes ? { name: 'kind', kind: 'class', classes } : { name: 'answer', kind: 'number' } };
}
const planOf = async (run) => { const core = await import(pathToFileURL(path.join(ROOT, 'services/ml/shared/core/stream.js')).href), model = await modelOf(run.model); return { seed: run.seed, mix: core.planOf(model, run.params, run.way, run.passes).mix }; };

/** Somebody from the order to the end. who: of hundred.mjs. → what they saw, as plain values */
export async function person(S, who, tell = () => {}) {
  const v = visitor(S, { ip: who.ip, key: who.key ?? newKey() }), f = who.file ? bigFile(who.file) : null, one = { i: who.i, act: who.act ?? null, where: who.where, speed: who.speed ?? 0, slug: who.model, size: f?.size ?? 0, answers: [], told: [], places: [], pauses: [], turns: 0, wrong: [], drops: 0, gaps: 0, resumed: 0, resumes: [], holds: [], ready: [], live: null };
  const line = new Line(who.speed ?? 0), wrong = (text) => { if (one.wrong.length < 12) one.wrong.push(text); };
  await sleep(who.at); if (S.stopped) return one;
  // ── the order, again and again while it is refused and there is patience ──
  const base = { model: who.model, way: who.way ?? undefined, params: who.params ?? {}, seed: who.seed, where: who.where, name: `file of ${who.i}`, look: true, request: newKey().slice(0, 22), ...(who.passes && { passes: who.passes }) };
  const small = f ? null : smallTable(who.table), { X, y, ...words } = small ?? {};
  const order = f ? { ...base, data: f.data } : pack({ ...words, type: 'f32', y: Boolean(y), run: base }, X, y ?? undefined);
  one.came = Date.now(); let run = null;
  while (!S.stopped) {
    const a = await v.post('/runs', order); if (a.http || !one.answers.length || one.answers.at(-1).http) one.answers.push({ at: Date.now() - one.came, ...trim(a) });
    if (a.ok) { run = a.data.run; break; }
    if (a.http && (!who.patient || ![429, 503].includes(a.http))) break;
    await sleep(a.http ? Math.min(Math.max(a.retryAfterMs ?? 5000, 2000), 15_000) * (0.7 + Math.random() * 0.6) : 700);
  }
  if (!run) { one.end = 'refused'; return one; }
  one.ordered = Date.now(); one.id = run.id; one.place = { position: run.position, inLine: run.inLine, estimateMs: run.estimateMs }; one.auto = run.auto; one.began = run.status === 'running' ? one.ordered : null; tell({ i: who.i, id: run.id, where: run.where });
  const meaning = f && await planOf(run); let r = null, s = null, resting = null, seen = null, over = null, lastTold = 0;
  const say = (ms, position) => { one.places.push([Date.now(), position ?? null, one.where]); if (one.places.length > 400) one.places.shift(); if (one.began || over) return; if (Date.now() - lastTold > 10_000 || !one.told.length || (one.told.at(-1)[1] === null && ms !== null)) { lastTold = Date.now(); one.told.push([Date.now() - one.ordered, ms ?? null, position ?? null, one.where]); } };
  say(run.estimateMs, run.position);
  // Ready: in the line with something to learn from already here, so that a free slot could be used at once. A small table always is.
  const ready = (on, when = Date.now()) => { const open = one.ready.at(-1)?.[1] === null; if (on && !open) one.ready.push([when, null, one.where]); else if (!on && open) one.ready.at(-1)[1] = Math.max(when, one.ready.at(-1)[0]); };
  if (!f && run.status !== 'running') ready(true);
  const watch = (after = 0) => {
    r = v.follow(run.id, { after }); const mine = r;
    mine.onEvent = (e) => {
      if (mine !== r) return;
      if (e.type === 'run.place') say(e.estimateMs, e.position);
      if (e.type === 'run.queued') { one.where = e.where ?? one.where; if (e.why === 'moved') (one.moved ??= []).push([Date.now() - one.ordered, e.where]); }
      if (e.type === 'run.started' && e.seq > (seen ?? 0)) { seen = e.seq; one.turns += 1; one.began ??= e.at; if (e.attempt > 1 && !e.goesOn) { one.anew = (one.anew ?? 0) + 1; (one.anewAt ??= []).push(e.at); } }
      if (e.type === 'run.started' && e.seq > (one.heldFrom ?? 0)) { one.heldFrom = e.seq; one.holds.push([e.at, null, e.where ?? one.where]); } else if (['run.queued', 'run.paused', ...ENDS].includes(e.type) && one.holds.length && one.holds.at(-1)[1] === null && e.seq > one.heldFrom) one.holds.at(-1)[1] = e.at;
      if (e.seq > (one.readyFrom ?? 0) && ['run.started', 'run.queued', 'run.paused', ...ENDS].includes(e.type)) { one.readyFrom = e.seq; one.works = e.type === 'run.started'; ready(false, e.at); if (!f && e.type === 'run.queued') ready(true, e.at); }
      if (e.type === 'run.log') one.logs = (one.logs ?? 0) + (e.lines?.length ?? 1);
      if (e.type === 'run.paused') { (one.rests ??= []).push([Date.now(), e.why]); one.pauses.push(`${e.why} at ${Math.round((Date.now() - one.ordered) / 1000)}`); if (!resting && e.seq > (one.pausedAt ?? 0)) { one.pausedAt = e.seq; if (who.act !== 'leave' || !one.away) goOn(); } }
      if (ENDS.includes(e.type)) { over = e; if (!(one.ends ??= []).includes(e.seq)) one.ends.push(e.seq); }
      s?.hear(e);
    };
    if (f) { s = sender(v, run.id, f, meaning, mine, line); s.onPiece = () => { if (!one.works && !over) ready(true); }; }
  };
  /** As the page: the run rests, somebody presses "go on" a second later. */
  const goOn = () => { resting = (async () => { await sleep(1000); const a = await surely(() => v.post(`/runs/${run.id}/resume`, { print: f?.print })); one.resumed += 1; one.resumes.push(a.ok ? 'ok' : `${a.http} ${a.code ?? ''}`); if (!a.ok && a.code !== 'NOT_NOW') { wrong(`resume: ${a.http} ${a.code} ${a.message}`); await sleep(Math.min(a.retryAfterMs ?? 5000, 20_000)); resting = null; if (!over) goOn(); return; } resting = null; })(); };
  const quit = () => { one.drops += r.drops; one.gaps += r.gaps ?? 0; r.close(); s?.stop(); };
  watch();
  // ── what they do on the way ──
  const until = async (test, ms) => { for (const end = Date.now() + ms; Date.now() < end && !over && !S.stopped; await sleep(200)) if (test()) return true; return false; };
  const works = () => one.turns > 0 && r.events.some((e) => e.type === 'run.progress');
  let left = false;
  if (who.act === 'leave') { await sleep(4000 + (who.i % 5) * 1500); if (!over) { one.away = true; quit(); await sleep(18_000); one.away = false; one.wasAway = true; const now = await surely(() => v.get(`/runs/${run.id}`)); watch(); if (now.data?.run?.status === 'paused') goOn(); } }
  if (who.act === 'reload' && await until(works, 600_000)) { quit(); const list = await surely(() => v.get('/runs')); if (!list.data?.items?.some((x) => x.id === run.id)) wrong(`after a reload the run is not in the list: ${list.http} ${list.code ?? ''}`); await sleep(300); watch(); one.reloaded = true; }
  if (who.act === 'pause' && f) { await until(() => works() || (Date.now() - one.ordered > 20_000 && !one.began), 600_000); if (!over) { const a = await surely(() => v.post(`/runs/${run.id}/pause`)); one.paused = a.ok ? 'yes' : `${a.http} ${a.code}`; } }
  if (who.act === 'stop' && await until(works, 900_000)) { const t = Date.now(), a = await surely(() => v.post(`/runs/${run.id}/stop`)); one.stop = { http: a.http, code: a.code }; await until(() => over, 30_000); one.stop.ms = Date.now() - t; }
  if (who.act === 'delete') { await (who.i % 2 ? until(works, 900_000) : sleep(8000)); const a = await surely(() => v.remove(`/runs/${run.id}`)); const then = await surely(() => v.get(`/runs/${run.id}`)); one.deleted = { http: a.http, then: then.http, while: one.began ? 'training' : 'waiting' }; if (!a.ok || then.http !== 404) wrong(`deleted: ${a.http}, then ${then.http}`); left = true; }
  if (!left) await until(() => false, who.most ?? 3_600_000);
  quit();
  Object.assign(one, { ended: Date.now(), end: left ? 'deleted' : over ? over.type.slice(4) : 'unfinished', code: over?.code ?? null, words: over?.message ?? null, notKept: over?.notKept ?? null, events: r.events.length, sent: s?.sent ?? 0, pieces: s?.answers ?? null, twice: s ? [...s.pieces.values()].filter((n) => n > 1).length : 0, up: line.bytes, refused: r.refused });
  if (s?.wrong) wrong(`a piece: ${s.wrong}`);
  if (over) {
    const a = await surely(() => v.get(`/runs/${run.id}`)), now = a.data?.run; if (!now) wrong(`its run is gone: ${a.http} ${a.code}`);
    else Object.assign(one, { where: now.where, run: { model: now.model, params: now.params, way: now.way, seed: now.seed, passes: now.passes, look: now.look, early: now.early, ms: now.ms, memory: now.memory, temperature: now.temperature, scores: now.scores, status: now.status }, hasResult: !!now.result });
    if (now?.modelId || ['done', 'stopped'].includes(now?.status)) { const m = await surely(() => v.get(`/runs/${run.id}/model`, { timeout: 60_000 })); if (m.ok) { one.hash = hashOfState(m.data.state); if (m.data.state?.log !== undefined) one.log = m.data.state.log; } else if (over.type === 'run.done' && !over.notKept) wrong(`no model: ${m.http} ${m.code}`); }
  }
  { const list = await surely(() => v.get('/runs')); one.listed = list.data?.items?.length ?? null; }                       // one order, one run, also after a restart
  ready(false); if (left && one.holds.at(-1)?.[1] === null) one.holds.at(-1)[1] = one.ended;                   // nobody tells the end of what is gone
  one.key = v.key; one.ip = v.ip; return one;
}

/** Somebody who only looks: the live stream where there is one, else the status every twelve seconds as the page does today. */
export function looker(S, { ip, modern, every = 12_000 }) {
  const v = visitor(S, { ip }), w = { first: null, changes: 0, runs: 0, strange: 0, quick: 0, asked: [], refused: {}, lastAt: 0 }; let on = true, l = null;
  const no = (a) => { const k = `${a.http} ${a.code ?? ''}`; w.refused[k] = (w.refused[k] ?? 0) + 1; };
  if (modern) { const begun = Date.now(); let told = null; l = listen(S, v, '/live', (type, data) => { const now = data.at ?? Date.now(); if (type === 'live.status') { if (w.first === null) w.first = Date.now() - begun; if (w.lastAt && now - w.lastAt < 700) w.quick += 1; w.lastAt = now; w.changes += 1; told = { ...told, server: { ...told?.server, ...data.server }, gpu: { ...told?.gpu, ...data.gpu } }; } else if (type === 'live.run') w.strange += 1; }); w.now = () => told; } else (async () => { await sleep(Math.random() * every); while (on) { const a = await v.get('/status'); w.asked.push(Math.round(a.took)); if (!a.ok) no(a); await sleep(every * (0.9 + Math.random() * 0.2)); } })();
  w.stop = () => { on = false; if (l) { if (l.refused) no(l.refused); w.drops = l.drops; w.opens = l.opens; w.bytes = l.bytes; l.close(); } return { first: w.first, changes: w.changes, strange: w.strange, quick: w.quick, refused: w.refused, drops: w.drops ?? 0, opens: w.opens ?? 0, bytes: w.bytes ?? 0, asked: w.asked, told: w.now?.()?.server ?? null }; };
  return w;
}

// ── A process with some of them ─────────────────────────────────

export async function town(S, people, { lookers = [], modern = false, ear = () => {} } = {}) {
  const child = fork(me, ['town'], { execArgv: [], env: { ...process.env, NODE_OPTIONS: '' } }); let all, gone = false; if (!process.env.SHORT) try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* as it is */ }
  const done = new Promise((r) => { all = r; }), figures = [];
  child.on('message', (m) => { if (m.one) { figures.push(m.one); ear({ one: m.one }); } else if (m.told) ear({ told: m.told }); else if (m.done) all(figures); else if (m.lookers) t.heard?.(m.lookers); });
  child.on('exit', (code) => { gone = true; if (code) ear({ broken: `a process of visitors ended with ${code}` }); all(figures); });
  const t = { done, pid: child.pid, lookers: () => new Promise((r) => { if (gone) r([]); else { t.heard = r; child.send({ lookers: true }); } }), halt: () => { if (!gone) child.send({ halt: true }); }, stop: () => new Promise((r) => { if (gone) r(); else { child.once('exit', r); child.kill(); } }) };
  child.send({ begin: { port: S.port, people, lookers, modern } }); return t;
}
if (process.argv[1] === me && process.argv[2] === 'town') {
  const S = { closing: new Set(), stopped: false }; let watching = [];
  process.on('message', async (m) => {
    if (m.begin) { S.port = m.begin.port; watching = m.begin.lookers.map((l) => looker(S, { ...l, modern: m.begin.modern })); await Promise.all(m.begin.people.map(async (who) => { let one; try { one = await person(S, who, (told) => process.send({ told })); } catch (e) { one = { i: who.i, end: 'broken', wrong: [e.stack.slice(0, 600)], answers: [], told: [], pauses: [] }; } process.send({ one }); })); process.send({ done: true }); }
    if (m.halt) S.stopped = true;
    if (m.lookers) process.send({ lookers: watching.map((w) => w.stop()) });
  });
  process.on('disconnect', () => process.exit(0));
}
