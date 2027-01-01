// The judge and the history of the algorithms section together, over HTTP: a run of the judge comes into the history, and who
// deletes their runs is rid of them in both places, also of the one that is at work right then.
import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import '../ownFolder.mjs';
import * as code from './code.mjs';
import { sleep, startStack } from './stack.mjs';

let stack;
before(async () => { stack = await startStack({ env: { JUDGE_SLOTS: '1' } }); });
after(() => stack.close());
const program = (text) => ({ lang: 'js', slug: code.SLUG, kind: 'submit', code: text });           // a run of chosen tests only is not for the history
const algo = async (me, method, url, body) => (await fetch(`http://127.0.0.1:${stack.port}/api/algo${url}`, { method, headers: me.headers, body: body && JSON.stringify(body) })).json();
const total = async (me) => (await algo(me, 'GET', '/runs')).data.total;

test('a run of the judge is in the history, and deleted it is gone in both', async () => {
  const me = stack.person(), other = stack.person();
  const first = await me.post(program(code.straw(5))), theirs = await other.post(program(code.straw(5)));
  for (const [who, { id }] of [[me, first], [other, theirs]]) assert.equal((await who.watch(id)).find((e) => e.type === 'done').verdict, 'accepted');
  for (const who of [me, other]) await stack.until('it is in the history', async () => (await total(who)) === 1);
  await algo(me, 'DELETE', '/mine', { sure: true, what: ['stars'] });
  assert.ok((await me.watch(first.id)).some((e) => e.type === 'done'), 'who deletes their stars keeps the runs');

  const long = await me.post(program(`${code.straw(4000)}\n// of mine`)), heard = me.watch(long.id);
  await stack.until('it is at work', () => stack.ask("SELECT id FROM runs WHERE id = ? AND status = 'running' AND startedAt > 0", long.id).length === 1);
  assert.deepEqual((await algo(me, 'DELETE', '/mine', { sure: true, what: ['runs'] })).data.deleted, { runs: 1, solved: 0, stars: 0 });
  assert.ok(!(await heard).some((e) => e.type === 'done'), 'no result comes any more');
  for (const { id } of [first, long]) assert.equal((await me.watch(id)).http, 404);
  await sleep(4500);                                     // longer than the one at work would have taken
  assert.equal(await total(me), 0, 'and none comes into the history afterwards');
  assert.equal(await total(other), 1);
  assert.ok((await other.watch(theirs.id)).some((e) => e.type === 'done'), 'somebody else keeps theirs');
});

test('one run deleted from the history is gone at the judge too, and the others stay', async () => {
  const me = stack.person(), ids = [];
  for (const n of [1, 2]) { const { id } = await me.post(program(`${code.straw(5)}\n// number ${n}`)); ids.push(id); await me.watch(id); await stack.until('it is in the history', async () => (await total(me)) === n); }
  const [newest] = (await algo(me, 'GET', '/runs')).data.runs;
  assert.deepEqual((await algo(me, 'DELETE', `/runs/${newest.id}`)).data, { deleted: true });
  assert.ok((await me.watch(ids[0])).some((e) => e.type === 'done'), 'the other one is still there');
  assert.equal(await total(me), 1);
  assert.equal((await me.watch(ids[1])).http, 404);
});
