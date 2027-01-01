// Who deletes their runs is also forgotten by the judge, where the programs of the last hour lie: first there, then here. In
// place of services/judge stands one that writes down who it was asked to forget, and can hand in a run at the last moment.
import { register } from 'node:module';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
const judge = { forgotten: [], runs: [], onForget: null };
globalThis.standInJudge = { all(owner) { judge.forgotten.push(owner); judge.onForget?.(owner); return true; }, one(...given) { judge.runs.push(given); return true; } };
const standIn = `data:text/javascript,${encodeURIComponent('export const forgetVisitor = (owner) => globalThis.standInJudge.all(owner), forgetRun = (owner, id) => globalThis.standInJudge.one(owner, id);')}`;
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (name, at, next) => (name === '../judge/index.js' && at.parentURL.endsWith('/services/algo/mine.js') ? { url: ${JSON.stringify(standIn)}, shortCircuit: true } : next(name, at));`)}`);
const { SLUGS, accounts, browser, close, judged, keep, look, wrongNumbers } = await import('./stand.mjs');
const { guestOwner } = await import('../../services/ml/who.js');

after(close);
const asked = () => judge.forgotten.splice(0);

test('a guest who deletes their runs is forgotten by the judge, and only then', async () => {
  const me = browser();
  await me.run(SLUGS[0]); await me.star(SLUGS[0]);
  await me.drop('/mine', {}); await me.drop('/mine', { sure: true, what: ['runs', 'everything'] });
  assert.deepEqual(asked(), [], 'nothing happens before it is clear what goes');
  await me.drop('/mine', { sure: true, what: ['stars', 'solved'] });
  assert.deepEqual(asked(), [], 'the runs stay');
  assert.equal((await me.drop('/mine', { sure: true, what: ['runs'] })).data.deleted.runs, 1);
  assert.deepEqual(asked(), [guestOwner(me.key)]);
  await browser().drop('/mine', { sure: true });
  assert.equal(asked().length, 1, 'also somebody who has nothing here: a program can still be waiting there');
});

test('in an account it is the account, and the browser from before the login', async () => {
  const me = browser(); await me.join('programs1');
  const { id } = accounts.prepare('SELECT id FROM player_accounts ORDER BY id DESC LIMIT 1').get();
  await me.drop('/mine', { sure: true });
  assert.deepEqual(asked(), [`a:${id}`, guestOwner(me.key)]);
});

test('a single run: only this one is forgotten there, never everything', async () => {
  const me = browser(); await me.join('programs2');
  const { id: number } = accounts.prepare('SELECT id FROM player_accounts ORDER BY id DESC LIMIT 1').get();
  const ids = []; for (let i = 0; i < 2; i++) ids.push((await me.run(SLUGS[i])).data.id);
  assert.deepEqual((await me.drop(`/runs/${ids[0]}`)).data, { deleted: true });
  assert.deepEqual(judge.runs.splice(0), [[`a:${number}`, ids[0]], [guestOwner(me.key), ids[0]]]);
  assert.equal((await me.drop('/runs/NOT-A-RUN')).http, 404);
  assert.deepEqual([judge.runs.length, asked()], [0, []], 'what is no run is not asked for, and nobody is forgotten as a whole');
  assert.equal((await me.get('/runs')).data.total, 1);
  await me.drop('/mine', { sure: true }); asked();
});

test('a run that the judge hands in at that very moment goes as well', async () => {
  for (let i = 0; i < 20; i++) {
    const me = browser(), owner = guestOwner(me.key);
    await me.run(SLUGS[1], { verdict: 'wrong-answer', passed: 0 });
    let handed; judge.onForget = () => { handed = keep(judged({ ...me, owner }, SLUGS[1])); };
    const { data } = await me.drop('/mine', { sure: true });
    assert.ok((await handed).id, 'it was written down');
    assert.deepEqual(data.deleted, { runs: 2, solved: 1, stars: 0 }, 'and deleted again');
    judge.onForget = null;
    assert.equal((await me.get('/runs')).data.total, 0);
  }
  assert.deepEqual(look('SELECT COUNT(*) AS n FROM algo_runs'), [{ n: 0 }]);
  assert.deepEqual(wrongNumbers(), []);
});
