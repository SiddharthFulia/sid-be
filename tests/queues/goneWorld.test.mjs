// The rule about programs that are gone, without programs and without a network around it: three made-up programs with a clock of
// their own, answers and questions that are late, lost or out of order, programs that end at any moment and come back under their
// name, with or without what they had finished. Nothing is ever taken from a program that really has it, and nothing stays with
// nobody. Some orders come by next-job, whose number nobody knows before the answer: while such a question is open the program
// gives its sign without a list (CHECK_OPEN=1: with one, to see what that rule is for). CHECK_SEED gives the same run again, CHECK_RUNS says how many.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), VERSION = path.resolve(process.env.CHECK_VERSION ?? path.join(here, '../..'));
const real = Date.now; let now = 1_800_000_000_000; Date.now = () => now;
const load = (f) => import(pathToFileURL(path.join(VERSION, f)).href);
const { db } = await load('services/aiVideo/db.js'), q = await load('services/queues/messages.js'), P = await load('services/queues/programs.js');
const { createMeshJob, updateMeshJob } = await load('services/aiVideo/meshStore.js');
let seed = 1; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const between = (a, b) => a + rnd() * (b - a), often = (p) => rnd() < p, S = 1000, MIN = 60 * S;
const line = (id) => q.messageOf('mesh', id);

function run(from, { kills = true, loss = 0.08, minutes = 90, next: asks = true } = {}) {
  seed = from; db.exec("DELETE FROM mesh_jobs; DELETE FROM messages"); now += 3_600_000;
  const events = [], at = (ms, fn) => { events.push({ t: now + ms, n: events.n = (events.n ?? 0) + 1, fn }); }, told = [], seen = { takenBack: 0, sure: 0, silent: 0, killed: 0, results: 0, late: 0, yours: 0, next: 0, cut: 0 };
  let calm = false; const say = (s) => told.push(`${((now - start) / S).toFixed(1)} ${s}`), start = now, orders = [], made = new Map(), by = new Set();
  // The way there and back. Most are quick, some are slow, some very slow, some get lost, each way on its own.
  const way = () => (calm ? between(5, 200) : often(loss) ? null : often(0.9) ? between(5, 400) : often(0.8) ? between(400, 12 * S) : between(12 * S, 90 * S));
  function ask(p, what, done, { timeout = 15 * S } = {}) {          // `done(answer)` once, undefined: no answer came in time
    let open = true; const end = (a) => { if (!open) return; open = false; if (p.alive) done(a); }, there = now < p.cut ? p.cut - now + between(0, 60) : way(); at(timeout, () => end(undefined));
    if (there !== null) at(there, () => { const a = what(), back = way(); if (back !== null) at(back, () => end(a)); });
  }
  const names = ['pc.a', 'pc.b', 'pc.c'], of = new Map();
  function program(name, holds = new Map(), before = []) {
    const p = { name, alive: true, holds, after: 0, open: 0, cut: 0 }; of.set(name, p); say(`${name} begins with [${[...holds.keys()]}]`);
    const cuts = () => { if (!p.alive || calm) return; p.cut = now + between(8 * S, 70 * S); seen.cut += 1; at(between(2 * MIN, 9 * MIN), cuts); }; at(between(0, 6 * MIN), cuts);          // for a while nothing goes out, and then all of it at once, in any order
    const sign = () => { if (!p.alive) return; const t = now, after = p.after, list = p.open && !process.env.CHECK_OPEN ? undefined : [...p.holds.keys()].map((jobId) => ({ queue: 'mesh_queue', jobId })); ask(p, () => P.sign(name, list, after), (a) => { if (a) p.after = a.now; at(Math.max(50, 10 * S - (now - t)), sign); }); };
    sign();
    const send = (id, one) => { const url = `${name}-${one.attempt}-${start}`; ask(p, () => { const r = q.settle('mesh', id, { attempt: one.attempt, state: 'finished' }, () => updateMeshJob(id, { status: 'completed', glbUrl: url })); if (r.taken) { seen.results += 1; made.set(id, (made.get(id) ?? 0) + 1); } else if (r.there) seen.late += 1; return r; }, (r) => { if (r) p.holds.delete(id); else at(2 * S, () => p.alive && send(id, one)); }); };
    for (const [id, one] of holds) at(between(0, 20 * S), () => p.alive && send(id, one));                     // what it had finished before it ended
    const begins = (id, c, how) => {
      if (c.claim === 'yours') seen.yours += 1;
      const m = line(id), one = { attempt: c.attempt, made: false }; p.holds.set(id, one); say(`${name} has ${id.slice(-6)} ${c.claim} ${c.attempt} by ${how}`);
      assert.ok(m.attempt === c.attempt && (m.state !== 'queued' || !by.has(`${id} ${c.attempt}`)), `seed ${from}: ${id.slice(-6)} was taken from ${name} while the answer was on its way:\n${told.filter((x) => x.includes(name) || x.includes(id.slice(-6))).slice(-14).join('\n')}`);
      at(often(0.7) ? between(2 * S, 60 * S) : between(MIN, 20 * MIN), () => { if (!p.alive) return; one.made = true; send(id, one); });
    };
    const next = () => { const has = new Set(p.holds.keys()); p.open += 1; ask(p, () => {
      for (const id of q.heldBy('mesh', name)) if (!has.has(id)) { const mine = q.claim('mesh', id, name); if (mine && mine.claim !== 'drop') return { id, ...mine }; }
      const id = orders.find((o) => line(o).state === 'queued'), c = id && q.claim('mesh', id, name); return c && c.claim !== 'drop' ? { id, ...c } : null;
    }, (c) => { p.open -= 1; if (c) { seen.next += 1; begins(c.id, c, 'next-job'); } }); };
    const claim = (id) => ask(p, () => q.claim('mesh', id, name), (c) => {
      if (c === undefined) return at(2 * S, () => p.alive && claim(id));
      if (!c || c.claim === 'drop') { p.holds.delete(id); return null; }
      return begins(id, c, 'claim');
    });
    const again = (id) => { p.holds.set(id, { attempt: null }); claim(id); };
    for (const id of before) if (often(0.5)) at(between(0, 60 * S), () => p.alive && !p.holds.has(id) && again(id));          // its message comes to it once more
    const work = () => {
      if (!p.alive) return; at(between(S, 15 * S), work); if (p.holds.size >= 3 || p.open) return; if (asks && often(0.3)) return next();
      const all = orders.filter((id) => !p.holds.has(id)), can = all.filter((id) => line(id).state === 'queued'), id = can.length ? can[Math.floor(rnd() * can.length)] : often(0.1) ? all[Math.floor(rnd() * all.length)] : null;
      if (id) again(id);          // into the list before asking
    };
    at(between(0, 5 * S), work);
    if (kills && !calm) at(between(MIN, 25 * MIN), () => {
      if (!p.alive || calm) return; p.alive = false; seen.killed += 1; say(`${name} ends`);
      const had = [...p.holds.keys()], disk = often(0.5) ? new Map([...p.holds].filter(([, one]) => one.made)) : new Map(); at(often(0.7) ? between(S, 30 * S) : between(MIN, 12 * MIN), () => program(name, disk, had));
    });
  }
  names.forEach((n) => program(n));
  const order = () => { if (calm) return; const id = createMeshJob({ prompt: 'a boat', model: 'shap-e', status: 'queued' }).jobId; q.put('mesh', id, { jobId: id }); orders.push(id); at(between(5 * S, 90 * S), order); }; order();
  const lost = new Map();                                                 // since when nobody has it
  const look = () => {
    at(often(0.5) ? 30 * S : 3 * S, look);
    for (const m of P.goneOnes()) {
      const before = db.prepare('SELECT * FROM messages WHERE id = ?').get(m.id), p = of.get(before.worker), had = p?.alive && p.holds.get(before.key), one = had?.attempt ? had : null;       // without an answer yet it has nothing, and the claim decides
      const given = q.gone(m), after = db.prepare('SELECT * FROM messages WHERE id = ?').get(m.id);
      if (after.state === 'processing') continue;
      seen.takenBack += 1; if (m.sure) by.add(`${before.key} ${before.attempt}`); seen[m.sure ? 'sure' : 'silent'] += 1; say(`${before.key.slice(-6)} back from ${before.worker}, ${m.sure ? 'not in its lists' : 'silent'}, now ${after.state}`);
      if (given) assert.equal(after.state, 'failed');
      assert.ok(!one, `seed ${from}: ${before.key.slice(-6)} was taken from ${before.worker}, which has it (${JSON.stringify(one)}):\n${told.filter((x) => x.includes(before.worker) || x.includes(before.key.slice(-6))).slice(-14).join('\n')}`);
    }
    for (const id of orders) {
      const m = line(id), p = m.state === 'processing' && of.get(m.worker), has = !p || (p.alive && p.holds.has(id)); if (has) lost.delete(id); else if (!lost.has(id)) lost.set(id, now);
      assert.ok(!lost.has(id) || now - lost.get(id) < 25 * MIN, `seed ${from}: nobody has ${id.slice(-6)} for 25 minutes:\n${told.filter((x) => x.includes(id.slice(-6)) || x.includes(m.worker)).slice(-14).join('\n')}`);
    }
  };
  look(); at(minutes * MIN, () => { calm = true; });
  const until = now + (minutes + 120) * MIN;
  while (events.length) {
    let best = 0; for (let i = 1; i < events.length; i++) if (events[i].t < events[best].t || (events[i].t === events[best].t && events[i].n < events[best].n)) best = i;
    const e = events[best]; events[best] = events.at(-1); events.pop(); if (e.t > until) break; now = Math.max(now, Math.round(e.t)); e.fn();
    if (calm && orders.every((id) => ['finished', 'failed'].includes(line(id).state))) break;
  }
  const states = orders.map((id) => line(id)); assert.ok(states.every((m) => ['finished', 'failed'].includes(m.state)), `seed ${from}: ${JSON.stringify(states.filter((m) => !['finished', 'failed'].includes(m.state)).map((m) => [m.key.slice(-6), m.state, m.worker, m.attempt]))}\n${told.slice(-20).join('\n')}`);
  assert.ok([...made.values()].every((n) => n === 1)); return { ...seen, orders: orders.length, failed: states.filter((m) => m.state === 'failed').length };
}
const sum = (all) => all.reduce((a, b) => { for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v; return a; }, {}), RUNS = Number(process.env.CHECK_RUNS ?? 5), SEED = Number(process.env.CHECK_SEED ?? 1);
test('programs that end and a way that loses answers: nothing is taken from who has it, and nothing stays with nobody', () => {
  const t = real(), all = []; for (let i = 0; i < RUNS; i++) all.push(run(SEED + i)); const n = sum(all); console.log(`   ${JSON.stringify(n)} in ${((real() - t) / 1000).toFixed(0)} s`);
  assert.ok(n.sure > 20 && n.silent > 0 && n.late > 0, 'each way was there');
});
test('a bad way only, nobody ends: nothing goes back at all', () => {
  const all = []; for (let i = 0; i < RUNS / 2; i++) all.push(run(1000 + SEED + i, { kills: false, loss: 0.25, next: false })); const n = sum(all); console.log(`   ${JSON.stringify(n)}`);
  assert.equal(n.takenBack, 0); assert.equal(n.failed, 0);
});
