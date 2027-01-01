// The rules of a message alone, without programs around them: thousands of random steps in every order, and after each
// one the promises of services/queues/README.md. A number in CHECK_SEED gives the same steps again.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), VERSION = path.resolve(process.env.CHECK_VERSION ?? path.join(here, '../..'));
const home = path.join(process.env.CHECK_HOMES ?? os.tmpdir(), `sid-be-tests-${process.pid}-rules-${Date.now()}`);
fs.mkdirSync(path.join(home, 'data'), { recursive: true }); process.chdir(home);
const load = (f) => import(pathToFileURL(path.join(VERSION, f)).href);
const { db } = await load('services/aiVideo/db.js'), q = await load('services/queues/messages.js'), { LANES } = await load('services/queues/lanes.js');
const { createMeshJob, updateMeshJob } = await load('services/aiVideo/meshStore.js');
let seed = Number(process.env.CHECK_SEED ?? 20270102); const from = seed;
const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return Math.floor((seed / 0x7fffffff) * n) % n; };
const pick = (a) => a[rnd(a.length)];
const own = (id) => db.prepare('SELECT * FROM mesh_jobs WHERE jobId = ?').get(id), line = (id) => q.messageOf('mesh', id);
const fresh = () => { const id = createMeshJob({ prompt: 'a boat', model: 'shap-e', status: 'queued' }).jobId; q.put('mesh', id, { jobId: id, model: 'shap-e' }); return id; };
const over = (id) => db.prepare('UPDATE messages SET until = 1 WHERE key = ? AND state = ?').run(id, 'processing');
const finish = (id, attempt, url) => q.settle('mesh', id, { attempt, state: 'finished' }, () => updateMeshJob(id, { status: 'completed', glbUrl: url }));
const fail = (id, attempt) => q.settle('mesh', id, { attempt, state: 'failed', error: 'it broke' }, () => updateMeshJob(id, { status: 'failed', error: 'it broke' }));

test('thousands of random steps: one at a time, one result, and both tables always say the same', () => {
  const seen = {};
  for (let job = 0; job < 400; job++) {
    const id = fresh(), has = new Map(), steps = []; let begun = 0, back = 0, results = 0, last = 0, good = null;
    for (let i = 0; i < 25; i++) {
      const w = pick(['a', 'b', 'c']), mine = has.get(w), was = line(id), what = pick(['claim', 'claim', 'claim', 'finish', 'fail', 'alive', 'back', 'late', 'late', 'put']);
      let r = null;
      if (what === 'claim') {
        r = q.claim('mesh', id, w);
        if (r.claim === 'taken') { begun += 1; assert.equal(r.attempt, was.attempt + 1, steps.join()); assert.ok(was.state === 'queued' || was.until <= Date.now(), `taken from somebody at work: ${steps}`); has.set(w, r.attempt); }
        if (r.claim === 'yours') assert.equal(r.attempt, mine, `${steps}`);
      } else if (what === 'finish' && mine) { const url = `${w}${i}`; r = finish(id, mine, url); if (r.taken) { results += 1; good = url; assert.equal(mine, was.attempt); } } else if (what === 'fail' && mine) { r = fail(id, mine); if (r.taken) assert.equal(mine, was.attempt); } else if (what === 'alive' && mine) { r = q.alive('mesh', id, mine); if (r) assert.equal(mine, was.attempt); } else if (what === 'back' && mine) { r = q.giveBack('mesh', id, mine, w); if (r) { back += 1; assert.equal(mine, was.attempt); } } else if (what === 'late') { over(id); q.late(); } else if (what === 'put' && ['queued', 'processing'].includes(was.state)) q.put('mesh', id, { jobId: id });
      steps.push(`${what} ${w}${mine ?? ''} ${JSON.stringify(r?.claim ?? r?.taken ?? r)}`); seen[what] = (seen[what] ?? 0) + 1;
      const m = line(id), o = own(id);
      assert.equal(LANES.mesh.own(id), m.state, `the job says ${o.status}, its message ${m.state}: ${steps}`);
      assert.ok(m.attempt >= last, 'an attempt never goes down'); last = m.attempt;
      assert.ok(results <= 1, `two results taken: ${steps}`); if (good) { assert.equal(o.glbUrl, good); assert.equal(m.state, 'finished'); }
      if (m.state === 'queued') assert.ok(m.attempt < m.most, `it waits and nobody may take it: ${steps}`);
    }
  }
  console.log(`   ${JSON.stringify(seen)}, seed ${from}`);
});
test('C8 the same program, which dies from it each time: asking again wins no time, so it is given up', () => {
  const id = fresh(); let n = 0;
  for (; n < 30; n++) {
    const r = q.claim('mesh', id, 'pc.pictures'); if (r.claim === 'drop') break;
    assert.equal(r.claim, 'taken');
    db.prepare('UPDATE messages SET until = ? WHERE key = ?').run(Date.now() + 5000, id);
    for (let i = 0; i < 3; i++) { const again = q.claim('mesh', id, 'pc.pictures'); assert.deepEqual([again.claim, again.attempt], ['yours', r.attempt]); }
    assert.ok(line(id).until <= Date.now() + 5000, 'only a sign of life moves its time on');
    over(id); q.late();
  }
  assert.equal(n, 3, `begun ${n} times`); assert.equal(line(id).state, 'failed'); assert.equal(own(id).status, 'failed'); assert.match(own(id).error, /given up/);
});
test('the version before has run in between: its word is believed, and nothing finished is sent again', () => {
  for (const now of ['queued', 'processing', 'completed', 'failed']) for (const before of ['queued', 'processing', 'finished', 'failed']) {
    const id = fresh(); if (before !== 'queued') { const { attempt } = q.claim('mesh', id, 'w'); if (before === 'finished') finish(id, attempt, 'x'); if (before === 'failed') fail(id, attempt); }
    db.prepare('UPDATE mesh_jobs SET status = ? WHERE jobId = ?').run(now, id);
    db.prepare('UPDATE messages SET due = 1 WHERE key = ?').run(id);
    const sent = q.toSend().some((m) => m.key === id && (q.stillWaits ? q.stillWaits(m.queue, m.key) : m)), c = q.claim('mesh', id, 'n');
    if (now === 'completed') { assert.equal(c.why, 'finished'); assert.equal(sent, false, `${before} then ${now}`); } else if (now === 'failed') { assert.equal(c.why, 'failed', `${before} then ${now}`); assert.equal(sent, false, `${before} then ${now}: sent`); } else if (now === 'queued') assert.equal(c.claim, 'taken', `${before} then ${now}: ${JSON.stringify(c)}`);
  }
});
test('deleted: nothing of it waits, and nothing brings it back', () => {
  const id = fresh(), { attempt } = q.claim('mesh', id, 'w'); db.prepare('DELETE FROM mesh_jobs WHERE jobId = ?').run(id);
  assert.equal(finish(id, attempt, 'x').taken, false); assert.equal(q.alive('mesh', id, attempt), false); assert.equal(q.claim('mesh', id, 'w'), null); assert.equal(own(id), undefined); assert.ok(!line(id) || line(id).state === 'stopped');
});
test('two programs at the same moment: the lock to write comes before the question', () => {
  for (const name of ['claim', 'settle', 'alive', 'giveBack', 'put']) assert.match(String(q[name]), /immediate/, name);
});
test('two weeks after its end a message goes, one that waits never does', () => {
  const old = fresh(), waits = fresh(); finish(old, q.claim('mesh', old, 'w').attempt, 'x');
  db.prepare('UPDATE messages SET finished_at = ? WHERE key = ?').run(Date.now() - 15 * 86_400_000, old); db.prepare('UPDATE messages SET queued_at = ? WHERE key = ?').run(Date.now() - 90 * 86_400_000, waits);
  q.clear(); assert.equal(line(old), null); assert.ok(line(waits));
});
test('what the log says: no file, no computer, no key and nobody\'s address, and never more than 200 lines', async () => {
  const { plain, note, linesOf } = await load('services/queues/log.js');
  for (const [said, hidden] of [
    ['Loading C:\\Users\\somebody\\ComfyUI\\models\\flux.safetensors', /somebody|flux|Users/], ['No such file: /home/ubuntu/sid-be/data/room-jobs/room_x/in.mp4', /ubuntu|data|in\.mp4/], ["HTTPSConnectionPool(host='10.0.0.7', port=8188): Max retries exceeded", /10\.0/],
    ['Bearer sk-abcdef0123456789abcdef', /sk-|abcdef/], ['File "E:/somebody/x/worker.py", line 3, in run', /somebody|worker/], ['500 for someone@example.com', /someone|example/], ['from https://x.test/a?token=1 on', /x\.test|token/], ['D:\\a b\\c d.mp4: no such file', /a b|c d/], ['peer fe80::1ff:fe23:4567:890a left', /fe80|890a/],
    ['user somebody@host left', /somebody@|host/], ['cwd=/root', /root/], ['from \\\\server\\share\\x', /server|share/], ['localhost:8188 said no', /localhost|8188/], ['sk-abcdefghijklmnop', /abcdef/], ['api_key=abc12345xyz', /abc123/],
    ['hf_token: "abcdefgh"', /abcdefgh/], ['data/room-jobs/room_x/in.mp4 is broken', /room_x|in\.mp4/], ['Authorization: Basic dXNlcjpwYXNz', /dXNl/], ['it was 10.0.0.7.', /10\.0/],
  ]) assert.doesNotMatch(plain(said), hidden, `${said} -> ${plain(said)}`);
  for (const said of ['Sampling 12/30 at 1.5 it/s', 'Loading the model (2 of 3)', 'step 4: 75%', '12:30:45 done', 'and/or', 'The PC has begun.', 'Wan 2.2 and Shap-E', 'a key photograph of the secret underground', 'Qwen/Qwen2.5-7B', '12.5/30.25 MB', 'two portraits @ 50 mm, 3:4']) assert.equal(plain(said), said);
  const id = fresh(), m = line(id); q.claim('mesh', id, 'w');
  for (let i = 0; i < 500; i++) note(m.id, 'work', `${'abcdefghijklmnopqrstuvwxyz'.split('').map((c, k) => ((i >> (k % 9)) & 1 ? c : '')).join('')} now`, { at: Date.now() + i * 2000 });
  const all = linesOf(m.id); assert.ok(all.length <= 200 && all.length > 100, `${all.length} lines`); assert.deepEqual(all.slice(0, 3).map((l) => l.step), ['received', 'line', 'taken']);
});
test('words made to be slow are not: the owner\'s list reads fifty prompts of any visitor each second', async () => {
  const { plain } = await load('services/queues/log.js');
  for (const bit of ['a+', 'a-', 'a.', 'a', 'a/', '/a', '/', ':', '0:', '1.', '1', 'key', 'key=', 'key ', ' ', '@', 'a@', '@a.', '\\', 'c:', 'c:\\', "'", '\u4e00', 'a_', 'sk-', 'a1-', 'localhost', '://', 'a://']) {
    const text = bit.repeat(Math.ceil(2000 / bit.length)); let best = Infinity;
    for (let i = 0; i < 8; i++) { const from = performance.now(); for (let k = 0; k < 50; k++) plain(text, 300); best = Math.min(best, performance.now() - from); }
    assert.ok(best < 20, `fifty times "${bit}${bit}${bit}...": ${best.toFixed(1)} ms`);
  }
  assert.ok(plain('\u4e00'.repeat(3000), 80).length === 80, 'a language without spaces is not cut to nothing'); assert.equal(plain('a'.repeat(3000), 80).length, 80);
});
