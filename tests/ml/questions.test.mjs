// Every question to the two databases is asked with everything it wants. One that was changed, and a place in the code
// that was forgotten, would only be noticed when a visitor comes by there.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const { asked, browser, close, config: { DATA_DIR, DAY }, db, lanes, tables, until, wrong } = await import('./stand.mjs');
const { QUERIES } = await import('../../services/ml/queries.js'), { PRIVATE } = await import('../../services/ml/private.js');
const store = await import('../../services/ml/store.js'), large = await import('../../services/ml/large.js'), { sweep } = await import('../../services/ml/sweep.js'), { exportOf } = await import('../../services/ml/account.js');

after(close);
const SQL = { ...QUERIES, ...PRIVATE }, wants = (name) => [...new Set([...SQL[name].matchAll(/@(\w+)/g)].map((m) => m[1]))];
const source = (f) => new URL(`../../${f}`, import.meta.url), folder = (f) => fs.readdirSync(source(f)).filter((n) => /\.m?js$/.test(n)).map((n) => `${f}/${n}`);

/** The parts of `a, b: c(d, e), ...f`, or null when it isn't an object that is written out. */
function keysOf(text) {
  if (!text) return [];
  if (!/^\{[^]*\}$/.test(text)) return null;
  const parts = []; let depth = 0, part = '';
  for (const c of `${text.slice(1, -1)},`) { if (c === ',' && !depth) { if (part.trim()) parts.push(part.trim()); part = ''; continue; } if ('([{'.includes(c)) depth += 1; else if (')]}'.includes(c)) depth -= 1; part += c; }
  return parts.some((p) => p.startsWith('...')) ? null : parts.map((p) => /^['"]?(\w+)/.exec(p)[1]);
}
/** Every place that asks a question by its name: { name, where, keys }. */
function places() {
  const out = [];
  const files = [...folder('services/ml'), ...folder('controllers/ml'), ...folder('tests/ml'), 'controllers/gpuWorker/ml.js', 'controllers/admin/ml.js', 'crons/mlSweeper.js'].map((f) => [f, fs.readFileSync(source(f), 'utf8')]);
  for (const [file, text] of files) for (const m of text.matchAll(/\.(\w+)(?:\.(?:pluck|raw)\(\))?\.(?:run|get|all)\(/g)) {
    if (!Object.hasOwn(SQL, m[1])) continue;
    const from = m.index + m[0].length; let to = from;
    for (let depth = 0; to < text.length; to++) { if ('([{'.includes(text[to])) depth += 1; else if (')]}'.includes(text[to])) { if (!depth) break; depth -= 1; } }
    out.push({ name: m[1], where: `${file}:${text.slice(0, m.index).split('\n').length}`, keys: keysOf(text.slice(from, to).trim()) });
  }
  return out;
}
const all = places();

test('where it is written out what a question gets, nothing is missing', () => {
  const names = Object.keys(SQL);
  assert.equal(new Set(names).size, Object.keys(QUERIES).length + Object.keys(PRIVATE).length, 'no name stands for two questions');
  // `models` is also the name of something else, in pace.js.
  const bad = all.filter((p) => p.keys && !p.where.includes('pace.js')).flatMap((p) => wants(p.name).filter((k) => !p.keys.includes(k)).map((k) => `${p.where}: ${p.name} without ${k}`));
  assert.deepEqual(bad, []);
  assert.ok(all.length > 100, `${all.length} places`);
});

test('a run that is moved takes nothing along, and one that could not be moved has lost nothing', async () => {
  const me = browser(), busy = await me.slow({ steps: 1e6, ms: 1 }); await me.runs(busy.id);
  const { id } = await me.slow({ steps: 2 }), { q, p } = tables(), file = `${id}.${store.newId()}`;
  // Something it has learned, as after a pause.
  await large.write('keeps', file, Buffer.from('what it has learned'));
  p.setKeep.run({ id, pass: 0, part: 1, file, bytes: 19 }); p.addEvent.run({ id, seq: 50, at: 1, type: 'run.progress', body: '{}' });
  db.prepare("UPDATE ml_runs SET lane = 'gpu' WHERE id = ?").run(id);
  const look = () => JSON.stringify([db.prepare('SELECT * FROM ml_runs WHERE id = ?').get(id), p.keep.get({ id }), p.events.all({ id, after: 0, limit: 99 }), fs.readFileSync(path.join(DATA_DIR, 'keeps', file), 'utf8'), lanes.gpu.placeOf(id)]);
  const before = look();
  for (const [questions, name, code, http] of [[q, 'move', 'SQLITE_FULL', 507], [q, 'move', 'SQLITE_IOERR', 500], [p, 'drop_keeps', 'SQLITE_IOERR', 500]]) {
    const real = questions[name].run;
    questions[name].run = () => { throw Object.assign(new Error('the disk'), { code }); };
    const no = await me.post(`/runs/${id}/move`, { where: 'server' });
    questions[name].run = real;
    assert.equal(no.http, http, `${name} ${code}: ${no.text}`);
    assert.equal(look(), before, `${name} ${code}`);
  }
  const yes = await me.post(`/runs/${id}/move`, { where: 'server' });
  assert.deepEqual([yes.http, yes.data.run.where, yes.data.run.status], [200, 'server', 'queued'], yes.text);
  assert.equal(p.keep.get({ id }), undefined);
  await until('its old curves and its file are gone', async () => !p.events.all({ id, after: 0, limit: 99 }).some((e) => e.type === 'run.progress') && !await large.has('keeps', file));
  await me.post(`/runs/${busy.id}/stop`);
  assert.equal((await me.ends(id)).status, 'done');
});

test('every other question is asked once, for real', async () => {
  const me = browser(), set = await me.save(), run = await me.ends((await me.slow({ steps: 2 })).id);
  await me.ends((await me.order({ model: 'linear-regression', data: { d: 2, x: Array.from({ length: 200 }, (_, i) => i % 13), y: Array.from({ length: 100 }, (_, i) => i % 7) } })).id);
  for (const url of ['/datasets', '/runs', `/runs?dataset=${set.id}`, '/runs?model=test-slow', '/runs?status=done', '/models', '/models?model=test-slow', `/runs/${run.id}`]) assert.equal((await me.get(url)).http, 200, url);
  // Their work goes to an account, and is given out from there.
  await me.join('questions1');
  const account = db.prepare("SELECT id FROM player_accounts WHERE handle = 'questions1'").pluck().get();
  await until('the work has moved', () => exportOf(account)?.runs?.length);
  // Everything ends, and something lies about without a line.
  await large.write('inputs', store.newId(), Buffer.from('x')); await large.write('keeps', `${store.newId()}.x`, Buffer.from('x'));
  db.prepare('UPDATE ml_runs SET endsAt = 5').run(); db.prepare('UPDATE ml_datasets SET endsAt = 5').run();
  await sweep(Date.now() + DAY); await store.clear();
  assert.deepEqual(wrong, []);
  const written = new Set(all.filter((p) => p.keys).map((p) => p.name)), open = new Set([...Object.keys(SQL).filter((name) => !written.has(name)), ...all.filter((p) => !p.keys).map((p) => p.name)]);
  assert.deepEqual([...open].filter((name) => !asked.has(name)), []);
});
