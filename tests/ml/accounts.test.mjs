// The work of a guest goes along into an account, as a whole or not at all, and everything goes with the account.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_ACCOUNT_DATASETS: '5' });
const { PASS, browser, bytes, close, config, db, remains, sleep, tables, until } = await import('./stand.mjs');
const { roomOf } = await import('../../services/ml/store.js');

after(close);
const mine = async (me) => Object.fromEntries(await Promise.all(['datasets', 'runs', 'models'].map(async (w) => [w, (await me.get(`/${w}?limit=50`)).data.items.map((i) => i.id).sort()])));
const work = async (me, name = 'Mine') => { const set = (await me.save(name)).id, run = await me.ends((await me.order({ model: 'k-means', data: { dataset: set } })).id); return { datasets: [set], runs: [run.id], models: [run.modelId] }; };

test('joining takes everything along, and it is kept longer', async () => {
  const me = browser(), had = await work(me), end = db.prepare('SELECT endsAt FROM ml_datasets WHERE id = ?').pluck().get(had.datasets[0]);
  assert.deepEqual((await me.get('/status')).data.you.signedIn, false);
  await me.join('ann');
  const status = (await me.get('/status')).data.you;
  assert.deepEqual([status.signedIn, await mine(me)], [true, had]);
  assert.ok(db.prepare('SELECT endsAt FROM ml_datasets WHERE id = ?').pluck().get(had.datasets[0]) > end + 30 * config.DAY);
  assert.equal(db.prepare("SELECT COUNT(*) FROM ml_room WHERE owner LIKE 'k:%' AND bytes > 0").pluck().get(), 0);
  assert.ok(roomOf('a:ann').bytes > 0 || roomOf(tables().q.runById.get({ id: had.runs[0] }).owner).bytes > 0);
});
test('a run that is at work when somebody joins goes on, and the page listens again with the login', async () => {
  const me = browser(), { id } = await me.slow({ steps: 60, ms: 20 }), ears = me.listen(id);
  await me.runs(id);
  await me.join('bob');
  assert.equal((await me.run(id)).status, 'running');
  await ears.done;                                                       // the key alone opens nothing any more, so its stream is closed
  const rest = me.listen(id, ears.events.findLast((e) => e.seq).seq), run = await me.ends(id); await rest.done;
  const seqs = [...ears.events, ...rest.events].map((e) => e.seq).filter(Boolean);
  assert.deepEqual([run.status, rest.events.at(-1).type, seqs], ['done', 'run.done', seqs.map((_, i) => i + 1)]);
  assert.deepEqual((await mine(me)).models, [run.modelId]);
});
test('logging in on another computer: what was made there as a guest comes in as well', async () => {
  const me = browser(), first = await work(me); await me.join('cat');
  const other = browser(), second = await work(other, 'From the phone'); await other.login('cat');
  const all = await mine(other);
  for (const w of ['datasets', 'runs', 'models']) assert.deepEqual(all[w], [...first[w], ...second[w]].sort(), w);
  assert.deepEqual(await mine(me), all);
});
test('no room in the account: nothing is taken apart and nothing is lost, and the page is told', async () => {
  const me = browser(); await me.join('dan');
  for (let i = 0; i < 4; i++) await me.save(`Own ${i}`);
  const other = browser(), set = [await other.save('One'), await other.save('Two')]; await other.login('dan');
  const { you } = (await other.get('/status')).data;
  assert.equal((await mine(other)).datasets.length, 4);
  assert.deepEqual([you.left?.datasets, you.signedIn], [2, true], JSON.stringify(you));
  // Without the account they are still there, and with room they come.
  assert.equal((await browser({ key: other.key }).get(`/datasets/${set[0].id}`)).http, 200);
  await me.del(`/datasets/${(await mine(me)).datasets[0]}`);
  assert.equal((await mine(other)).datasets.length, 5);
  assert.equal((await other.get('/status')).data.you.left, null);
});
test('two browsers log in at the same moment, again and again: everything is there once', async () => {
  const me = browser(); await me.join('fay'); const had = await work(me);
  const guest = browser(), made = await work(guest); await guest.login('fay');
  await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? guest : me).get('/runs')));
  assert.deepEqual((await mine(me)).runs, [...had.runs, ...made.runs].sort());
});
test('the copy of everything names the work, without the rows', async () => {
  const me = browser(); await work(me, 'Cats and dogs'); await me.join('gil');
  const a = await me.ask('GET', '/player/export'), all = JSON.parse(a.text).machineLearning;
  assert.deepEqual([all.dataSets.length, all.dataSets[0].name, all.runs[0].model, all.runs[0].status, all.models.length], [1, 'Cats and dogs', 'k-means', 'done', 1]);
  assert.ok(!a.text.includes('owner') && !a.text.includes(me.key));
});
test('deleting the account deletes all of it at once, also a run at work and its child', async () => {
  const me = browser(), had = await work(me); await me.join('hal');
  const { id } = await me.slow({ steps: 1e6, ms: 2 }), ears = me.listen(id); await me.runs(id);
  const a = await me.ask('DELETE', '/player/me', { password: PASS });
  assert.equal(a.http, 200, a.text);
  const ids = [...had.datasets, ...had.runs, ...had.models, id];
  for (const t of ['ml_datasets', 'ml_runs', 'ml_models']) assert.equal(db.prepare(`SELECT COUNT(*) FROM ${t} WHERE id IN (SELECT value FROM json_each(?))`).pluck().get(JSON.stringify(ids)), 0, t);
  await until('the stream ends', () => ears.ended, 3000);
  await until('the numbers are gone', () => ids.every((one) => remains(one) === 0), 5000);
  // The line goes on, and somebody who takes the name later finds nothing.
  const next = browser(); assert.equal((await next.ends((await next.slow({ steps: 1 })).id)).status, 'done');
  await sleep(50);
  const same = browser();
  const again = await same.ask('POST', '/player/join', { id: 'hal', name: 'Another', password: PASS });
  if (again.http === 201) assert.deepEqual(await mine(same), { datasets: [], runs: [], models: [] });
});
test('an account that is deleted while something is on its way gets nothing any more', async () => {
  const me = browser(); await me.join('ivy');
  const X = Float64Array.from({ length: 400_000 }, (_, i) => i), ways = [() => me.post('/datasets', bytes({ columns: [{ name: 'late', kind: 'number' }], name: 'late' }, X)), () => me.post('/runs', bytes({ run: { model: 'test-slow', where: 'server', params: { steps: 1 } }, d: 1, columns: [{ name: 'late', kind: 'number' }] }, X))];
  const sent = Promise.all([...ways, ...ways].map((go) => go())), gone = await me.ask('DELETE', '/player/me', { password: PASS });
  assert.equal(gone.http, 200);
  await sent;
  assert.equal(db.prepare("SELECT COUNT(*) FROM ml_room WHERE owner LIKE 'a:%' AND NOT EXISTS (SELECT 1 FROM player_accounts a WHERE 'a:' || a.id = ml_room.owner) AND datasets + runs > 0").pluck().get(), 0);
});
test('a data set goes with its runs and their models, a run with its model, and the answer says how many', async () => {
  const me = browser(), had = await work(me), a = await me.del(`/datasets/${had.datasets[0]}`);
  assert.deepEqual(a.data, { deleted: true, runs: 1, models: 1 });
  assert.deepEqual(await mine(me), { datasets: [], runs: [], models: [] });
  const two = await work(me); await me.del(`/models/${two.models[0]}`);
  assert.deepEqual([(await me.run(two.runs[0])).modelId, (await me.get(`/runs/${two.runs[0]}/model`)).code], [null, 'NO_RESULT']);
  await me.del(`/runs/${two.runs[0]}`);
  assert.deepEqual(await mine(me), { datasets: two.datasets, runs: [], models: [] });
});
