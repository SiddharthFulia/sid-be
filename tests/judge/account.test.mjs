// Somebody deletes their account, or the site's owner does: nothing of their programs is left, neither what is over nor what
// waits or runs. Over HTTP, with the account of services/player.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, before } from 'node:test';
import '../ownFolder.mjs';
import * as code from './code.mjs';
import { sleep, startStack } from './stack.mjs';

const only = ['Only the 0'], run = (text) => ({ lang: 'js', slug: code.SLUG, kind: 'run', only, code: text }), PASS = 'a long pass phrase 7';
let stack, n = 0;
before(async () => { stack = await startStack({ env: { JUDGE_SLOTS: '1', JUDGE_KEEP_BUILT: '1' } }); });
after(() => stack.close());

async function member() {
  const me = stack.person(), player = (method, url, body) => fetch(`http://127.0.0.1:${stack.port}/api/player${url}`, { method, headers: me.headers, body: JSON.stringify(body) });
  const joined = await player('POST', '/join', { id: `member${++n}`, name: 'Ada', password: PASS });
  assert.equal(joined.status, 201, await joined.clone().text());
  me.headers.cookie = joined.headers.get('set-cookie').split(';')[0];
  return Object.assign(me, { player });
}
const rows = (owner) => stack.ask('SELECT id, status FROM runs WHERE owner = ?', owner);
const everywhere = (word) => fs.readdirSync(path.join(stack.cwd, 'data', 'judge')).filter((f) => f.startsWith('judge.db')).filter((f) => fs.readFileSync(path.join(stack.cwd, 'data', 'judge', f)).includes(word));
const compiled = () => fs.readFileSync(path.join(stack.cwd, 'data', 'judge', 'compiled.txt'), 'utf8').split('\n').length - 1;

for (const [who, remove] of [
  ['the player', async (me) => { const r = await me.player('DELETE', '/me', { password: PASS }); assert.equal(r.status, 200, await r.text()); }],
  ['the owner of the site', async (_, owner) => stack.api.send({ remove: Number(owner.slice(2)) })],
]) test(`an account goes, deleted by ${who}, and everything it ran goes too`, async () => {
  const me = await member(), other = stack.person(), text = code.straw(5);
  const first = await me.post(run(text));
  assert.equal((await me.watch(first.id)).find((e) => e.type === 'done').verdict, 'accepted');
  const [{ owner, ip }] = stack.ask('SELECT owner, ip FROM runs WHERE id = ?', first.id), word = `only-in-the-program-of-${n}`;
  assert.match(owner, /^a:\d+$/);
  const alone = await me.post(run(`${text}\n// ${word}`));                // and one whose result nobody else has
  await me.watch(alone.id);
  assert.equal(stack.ask('SELECT id FROM results WHERE id = ?', alone.id).length, 1);
  const theirs = await other.post(run(text));                          // the same program: it has the same result
  // One runs, one is prepared, one waits.
  const streams = [];
  for (let i = 0; i < 3; i++) streams.push(me.watch((await me.post(run(`${code.straw(4000)}\n// ${word}`))).id));
  await stack.until('at work', () => rows(owner).filter((r) => r.status === 'running').length === 2 && stack.ask("SELECT id FROM runs WHERE status = 'running' AND startedAt > 0").length === 1);
  assert.ok(everywhere(word).length, 'the program is there as long as it is needed');
  await sleep(1200);
  const from = Date.now(), counted = stack.seconds(ip);
  await remove(me, owner);
  for (const events of await Promise.all(streams)) assert.ok((events.ended || events.http === 404) && !events.some((e) => e.type === 'done'), 'the page hears no result any more, and whoever asks only now finds nothing');
  assert.ok(Date.now() - from < 3500, 'what runs is ended');
  assert.deepEqual(rows(owner), []);
  assert.deepEqual(stack.ask('SELECT id FROM orders WHERE id NOT IN (SELECT id FROM runs)'), [], 'no program');
  assert.deepEqual(stack.ask('SELECT id FROM results WHERE id NOT IN (SELECT made FROM runs WHERE made IS NOT NULL)'), [], 'no result nobody has');
  assert.equal((await other.watch(theirs.id)).find((e) => e.type === 'done').verdict, 'accepted', 'somebody else keeps theirs');
  await stack.until('it is out of the log too', () => !everywhere(word).length);
  // Deleting gives no time back: the line and the limits of the address still know it.
  const nameless = stack.ask("SELECT startedAt, finishedAt FROM runs WHERE owner = '' AND ip = ?", ip);
  assert.equal(nameless.length, 3, 'the three that had the place');
  assert.ok(Math.max(...nameless.map((r) => r.finishedAt - r.startedAt)) >= 1200);
  assert.ok(stack.seconds(ip) >= counted + 2, `${counted}, then ${stack.seconds(ip)} s`);
  // The judge goes on, and what was compiled for them helps nobody.
  const times = compiled();
  assert.equal((await other.press({ ...run(text), only: ['Only the 1'] })).find((e) => e.type === 'done').verdict, 'accepted');
  assert.equal(compiled(), times + 1);
});
