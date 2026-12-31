// How fast the tables can grow: what one account, one address and one network may add in
// a day. A few people with many addresses must not fill the room of everybody.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const { DAY, MINUTE, address, browser, close, counted, db, later, player } = await import('./stand.mjs');
test.after(() => { const { totals, real, wrong } = counted(); assert.deepEqual(totals, real); assert.deepEqual(wrong, []); close(); });
beforeEach(() => { db.prepare('DELETE FROM swarm_rate').run(); });

const KB = 1024, big = 'x'.repeat(64 * KB), HERE = 'A lot was saved from here today. What is saved stays, and the rest can be saved tomorrow.';
const NEW = 'A new account has less room on its first day. What is saved stays, and the rest can be saved tomorrow.';
const save = (who, from, to, value = big) => who.put('/saves', { changes: Array.from({ length: to - from }, (_, i) => ({ key: `codex.game${from + i}.best`, value, rev: 0 })) });
const lines = (who, from, n) => who.put('/results', { results: Array.from({ length: n }, (_, i) => ({ game: 'golf', level: String(from + i), kind: 'strokes', value: 40, seconds: 0 })) });
const full = (a) => Object.keys(a.data.refused).length;
/** `n` accounts that were made yesterday, one after the other from the given addresses. */
async function people(n, from) { const all = []; for (let i = 0; i < n; i++) all.push(await player()); later(DAY); all.forEach((who, i) => { who.from = from(i); }); return all; }

test('on its first day an account takes 300 KB and 500 results, and the rest a day later', async () => {
  const ada = await player();
  const a = await save(ada, 0, 6); assert.deepEqual([full(a), a.message], [2, NEW]);
  assert.equal(full(await save(ada, 10, 11, 'x'.repeat(44 * KB))), 0, 'what is smaller still fits');
  assert.equal(full(await lines(ada, 0, 500)), 0);
  const b = await lines(ada, 499, 2); assert.deepEqual([b.data.refused, b.message, b.data.results[0].plays], [{ 1: 'FULL' }, NEW, 2]);
  later(DAY); assert.equal(full(await save(ada, 4, 6)), 0); assert.equal(full(await lines(ada, 500, 500)), 0);
});

test('8 MB a day from one address, over all accounts, and nobody else notices', async () => {
  const home = address(), all = await people(18, () => home);
  const refused = []; for (const who of all) refused.push(full(await save(who, 0, 8)));
  assert.deepEqual(refused, [...Array(16).fill(0), 8, 8]);
  const no = await save(all[17], 0, 1); assert.equal(no.message, HERE);
  assert.equal(full(await save(all[17], 0, 1, '')), 0, 'what takes no room is saved');
  const [other] = await people(1, address); all[17].from = address();
  assert.equal(full(await save(other, 0, 8)), 0);
  assert.equal(full(await save(all[17], 1, 8)), 0, 'the same account from elsewhere, and the next day from here');
  all[16].from = home; assert.equal(full(await save(all[16], 0, 8)), 0);
});

test('a customer with 256 addresses of IPv6 adds 16 MB a day, and 20,000 results', async () => {
  const all = await people(41, (i) => `2001:db8:9:${(i << 8).toString(16)}::1`);
  const refused = []; for (const who of all.slice(0, 34)) refused.push(full(await save(who, 0, 8)));
  assert.deepEqual(refused, [...Array(32).fill(0), 8, 8]);
  let some = 0; for (const who of all) some += 500 - full(await lines(who, 0, 500));
  assert.equal(some, 20_000);
  const no = await lines(all[40], 900, 1); assert.deepEqual([no.data.refused, no.message], [{ 0: 'FULL' }, HERE]);
  all[40].from = '2001:db8:a::1'; assert.equal(full(await lines(all[40], 900, 1)), 0);
});

test('what is written over and deleted again doesn\'t count', async () => {
  const [ada] = await people(1, address); let revs = {};
  for (let i = 0; i < 40; i++) {
    later(MINUTE);
    const a = await ada.put('/saves', { changes: Array.from({ length: 8 }, (_, k) => ({ key: `codex.game${k}.best`, value: i % 2 ? null : big, rev: revs[`codex.game${k}.best`] ?? 0 })) });
    assert.deepEqual([full(a), a.message], [0, 'OK'], `round ${i}`); revs = a.data.saved;
  }
});
