// The judge as it runs on the server: with the real room (services/judge/room.js), not with the one that stands in for it in
// the other tests. Where the room is set up it gets ready. Where it isn't, it says so, stays up, and runs nothing.
import assert from 'node:assert/strict';
import test from 'node:test';
import '../ownFolder.mjs';
import * as code from './code.mjs';
import { kill, sleep, startStack } from './stack.mjs';
import { state } from '../../services/judge/room.js';

const order = (text) => ({ lang: 'js', slug: code.SLUG, kind: 'submit', code: text });

test('the real judge takes up the line, or says that there is no room here and touches nothing in it', async () => {
  const stack = await startStack({ env: { JUDGE_SLOTS: '1' } });
  try {
    // Somebody waits already, so that there is something it could run.
    const first = stack.person(), me = stack.person();
    await first.post(order(code.straw(20_000)));
    const { id } = await me.post(order(code.GOOD));
    const mine = () => stack.ask('SELECT status, startedAt FROM runs WHERE id = ?', id)[0];
    assert.equal(mine().startedAt, null);
    await kill(stack.judge);

    stack.startJudge({ JUDGE_TEST_ROOM: '' }).catch(() => {});       // without a room it never gets as far as that
    const { judge } = stack;
    await stack.until('the real one is at work', () => /\[judge\] at work, process/.test(judge.log));
    // Asked here and not read out of the log: a judge that runs without walls wouldn't say so.
    if (state().ok) {
      assert.equal((await me.watch(id)).at(-1).verdict, 'accepted');
      return;
    }
    assert.match(judge.log, /\[judge\] no room, nothing runs: \S/);
    await sleep(3000);
    assert.equal(judge.exitCode, null, 'it stays up');
    assert.equal(mine().startedAt, null);
    assert.deepEqual(stack.ask("SELECT COUNT(*) AS n FROM runs WHERE status <> 'queued'"), [{ n: 0 }], 'nothing is begun');
    assert.deepEqual(stack.ask('SELECT COUNT(*) AS n FROM results'), [{ n: 0 }], 'and nothing has an end');
    const { data } = await me.call('GET', '/languages'), no = await me.call('POST', '/runs', order(code.GOOD));
    assert.deepEqual([data.ready, data.languages.filter((l) => l.ready)], [false, []]);
    assert.deepEqual([no.http, no.code, no.data], [503, 'NOT_READY', null]);
  } finally { await stack.close(); }
});
