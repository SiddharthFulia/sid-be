// Every model of the website that can learn from a file in pieces, once: the same model as in the browser.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

Object.assign(process.env, { ML_SERVER_SLICE_MS: '60000', ML_GUEST_RUNS: '200', ML_GUEST_RUNS_PER_DAY: '1000', ML_GUEST_SERVER_SECONDS_PER_DAY: '100000' });
const { browser, close } = await import('./stand.mjs');
const { feeder, here, madeFile } = await import('./file.mjs');
after(close);

const dir = new URL('../../services/ml/shared/models/', import.meta.url), models = [];
for (const slug of fs.readdirSync(dir)) if (fs.existsSync(new URL(`${slug}/model.js`, dir))) { const { default: m } = await import(new URL(`${slug}/model.js`, dir)); if (m?.stream && m.needs && m.where.includes('server')) models.push(m); }
const fileFor = ({ needs }) => madeFile({ rows: 3000, size: 1000, d: Math.min(4, needs.features?.[1] ?? 4), classes: needs.y === 'class' ? ['no', 'yes'] : null, counts: needs.low === 0, answers: needs.y !== 'none' });

test(`${models.length} models learn from a file on the server as in the browser`, async () => {
  const wrong = [];
  assert.ok(models.length > 15);
  for (const model of models) {
    const me = browser(), file = fileFor(model), a = await me.post('/runs', { model: model.slug, where: 'server', data: file.data, seed: 11, passes: 1 });
    if (a.http !== 202) { wrong.push(`${model.slug}: ${a.code} ${a.message}`); continue; }
    const { id } = a.data.run, f = feeder(me, id, file), run = await me.ends(id, 30_000); f.stop();
    if (run.status !== 'done') { wrong.push(`${model.slug}: ${run.status} ${run.code} ${run.error}`); continue; }
    const { state } = (await me.get(`/runs/${id}/model`)).data ?? {}, alone = await here(file, { model, passes: 1 });
    try { assert.deepEqual(state, alone.state); } catch (err) { wrong.push(`${model.slug}: another model than here ${err.message.slice(0, 300)}`); }
  }
  assert.deepEqual(wrong, []);
});
test('a file that does not fit the model is refused at the order, in its own words', async () => {
  const me = browser(), by = (slug) => models.find((m) => m.slug === slug), refused = async (slug, data, code, words) => { const a = await me.post('/runs', { model: slug, where: 'server', data }); assert.deepEqual([a.http, a.code], [400, code], slug); assert.match(a.message, words); };
  const line = fileFor(by('linear-regression')).data, two = fileFor(by('softmax-regression')).data;
  await refused('softmax-regression', line, 'UNFIT', /predicts classes, and “y” holds numbers/);
  await refused('linear-regression', two, 'UNFIT', /predicts a number, and “y” holds classes/);
  await refused('poisson-regression', line, 'UNFIT', /smallest answer in “y” is -21/);
  await refused('linear-regression', { ...line, file: { ...line.file, target: null } }, 'UNFIT', /needs a column with the number to predict/);
  for (const target of [undefined, null, {}, { mean: 1, scale: 0, min: 0, max: 1 }, { mean: 1, scale: 1, min: 0 }, { mean: '1', scale: 1, min: 0, max: 1 }]) await refused('linear-regression', { ...line, stats: { ...line.stats, target } }, 'VALIDATION', /column to predict/);
});

test('every sample set can be ordered, as it is and as large as it says', async () => {
  const { SETS, makeSet } = await import('../../services/ml/shared/data/server.js'), { problemWith } = await import('../../services/ml/shared/core/run.js'), { planFor } = await import('../../services/ml/plan.js'), { SLUGS, leastOf, modelOf } = await import('../../services/ml/models.js');
  const models = (await Promise.all(SLUGS.filter((s) => !s.startsWith('test-')).map(modelOf))).filter((m) => m.needs && (m.where ?? ['server']).includes('server'));
  for (const set of SETS.filter((s) => s.rows.server)) {
    const few = makeSet(set.id, { rows: Math.max(300, await leastOf(set.id)) }), plan = (rows) => (model) => planFor({ model: model.slug, where: 'server', params: {} }, { kind: 'set', set: set.id, rows, seed: null, noise: null }, { on: false });
    const some = models.filter((m) => !problemWith(m, few)).slice(0, 4);
    assert.ok(some.length, set.id);
    assert.ok((await Promise.allSettled(some.map(plan(null)))).some((a) => a.status === 'fulfilled' && a.value.rows === set.usual), set.id);
    for (const { reason } of await Promise.allSettled(some.map(plan(set.rows.server)))) if (reason) assert.ok(reason.code === 'TOO_BIG' || /takes at most/.test(reason.message), `${set.id}: ${reason.message}`);
  }
});

test('the largest table that is allowed here stays below the limit of the process', async (t) => {
  const me = browser(), { data, text } = await me.post('/runs', { model: 'ridge-regression', where: 'server', params: {}, data: { set: 'line-large', rows: 1_000_000 } });
  assert.ok(data?.run, text);
  const run = await me.ends(data.run.id, 90_000);
  assert.equal(run.status, 'done', run.code);
  assert.ok(run.memory < 300 * 1024 * 1024, `${Math.round(run.memory / 1e6)} MB`);
  t.diagnostic(`${Math.round(run.memory / 1048576)} MB`);
});
