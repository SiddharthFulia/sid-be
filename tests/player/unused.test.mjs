// When every place is taken, accounts that nobody ever used give up theirs, and only
// those: whoever keeps the least thing here, or came back once, stays.
process.env.PLAYER_MOST_ACCOUNTS = '9';
import test from 'node:test';
import assert from 'node:assert/strict';
const { DAY, browser, close, counted, db, later, log, player, rowOf } = await import('./stand.mjs');
const { makePlace } = await import('../../services/player/store.js');
test.after(close);

const ids = () => db.prepare('SELECT handle FROM player_accounts ORDER BY id').pluck().all();

test('only who keeps nothing and never came back in 90 days goes, and only when there is no place', async () => {
  const [unused, alsoUnused, saved, empty, played, back, renamed] = [await player(), await player(), await player(), await player(), await player(), await player(), await player()];
  assert.equal((await saved.put('/saves', { changes: [{ key: 'golf-best', value: '7', rev: 0 }] })).http, 200);
  assert.equal((await empty.put('/saves', { changes: [{ key: 'golf-best', value: '', rev: 0 }] })).http, 200);
  assert.equal(rowOf(empty.id).bytes, 0, 'an empty text has no bytes and is a save all the same');
  assert.equal((await played.put('/results', { results: [{ game: 'golf', difficulty: '', level: '1', kind: 'strokes', value: 4, seconds: 0 }] })).http, 200);
  later(1000); assert.equal((await renamed.ask('PATCH', '/player/me', { name: 'Bea' })).http, 200);
  later(DAY); assert.equal(await back.who(), back.id);

  later(88 * DAY); const young = await player();
  assert.equal(ids().length, 8);
  later(DAY + 1000);
  assert.equal(await browser().join('nine').then((a) => a.http), 201);
  assert.equal(ids().length, 9, 'there was a place, so nobody had to go');

  const ten = browser(); assert.equal((await ten.join('ten')).http, 201);
  assert.deepEqual(ids(), [saved, empty, played, back, renamed, young].map((p) => p.id).concat('nine', 'ten'));
  assert.deepEqual(counted().totals, counted().real); assert.deepEqual(counted().wrong, []);
  for (const table of ['player_secrets', 'player_sessions']) assert.equal(db.prepare(`SELECT COUNT(*) FROM ${table} WHERE playerId NOT IN (SELECT id FROM player_accounts)`).pluck().get(), 0, table);
  assert.ok(log.some((l) => /2 accounts that were never used/.test(l))); assert.ok(!log.some((l) => l.includes(unused.id) || l.includes(alsoUnused.id)), 'no ID in the log');

  // The old browser is a guest now, also when somebody else has the ID.
  assert.equal(await unused.who(), null); assert.equal((await unused.login(unused.id)).code, 'WRONG');
  assert.equal((await browser().join(unused.id)).http, 201); assert.equal(await unused.who(), null);
});

test('when nobody can go, it says that there is no place', async () => {
  assert.equal(ids().length, 9);
  const no = await browser().join('eleven'); assert.deepEqual([no.http, no.code], [503, 'NO_PLACE']);
  makePlace(); assert.equal(ids().length, 9);
  later(91 * DAY); assert.equal((await browser().join('eleven')).http, 201);
  assert.ok(!ids().includes('nine') && ids().includes('player3') && ids().includes('eleven'));
});
