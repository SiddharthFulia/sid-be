// When every place is taken, accounts that nobody ever used give up theirs, and only
// those: whoever keeps the least thing here, or came back once, stays.
process.env.PLAYER_MOST_ACCOUNTS = '9';
import test from 'node:test';
import assert from 'node:assert/strict';
const { DAY, browser, close, counted, db, later, log, player, rowOf } = await import('./stand.mjs');
const { SQL, makePlace } = await import('../../services/player/store.js');
const { setLike, whoHash } = await import('../../services/games/likes.js');
const algo = await import('../../services/algo/store.js'), { questions } = await import('../../services/algo/list.js');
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

test('who only liked a game has used the account, and stays', async () => {
  db.exec('DELETE FROM player_accounts; UPDATE player_totals SET accounts = 0, bytes = 0, results = 0; DELETE FROM swarm_rate');
  const liker = await player(), took = await player(), nobody = await player();
  await liker.post('/like', { game: 'golf', on: true }); await took.post('/like', { game: 'golf', on: true }); await took.post('/like', { game: 'golf', on: false });
  for (let i = 0; i < 6; i++) await player();
  later(91 * DAY); const { id } = rowOf(liker.id);
  assert.equal((await browser().join('newcomer')).http, 201);
  assert.ok(rowOf(liker.id) && !rowOf(took.id) && !rowOf(nobody.id));
  assert.deepEqual(db.prepare('SELECT whoHash FROM game_likes').pluck().all(), [whoHash({ account: id })]);
  assert.deepEqual(counted().totals, counted().real);
});

test('while the stars and runs are not open yet nobody goes and nobody is noted as used, and a newcomer waits for them', async () => {
  db.exec('DELETE FROM player_accounts; UPDATE player_totals SET accounts = 0, bytes = 0, results = 0; DELETE FROM swarm_rate');
  const starred = await player(), nobody = await player(), slug = [...questions().keys()][0];
  assert.equal((await starred.ask('PUT', `/algo/stars/${slug}`, {})).http, 200);
  for (let i = 0; i < 7; i++) await player();
  later(91 * DAY); await algo.close(); assert.equal(algo.isOpen(), false);
  const all = () => db.prepare('SELECT handle, updatedAt FROM player_accounts ORDER BY id').all(), was = all();
  makePlace(); assert.deepEqual(all(), was);
  assert.equal((await browser().join('patient')).http, 201); assert.equal(algo.isOpen(), true);
  assert.ok(rowOf(starred.id) && !rowOf(nobody.id) && rowOf('patient'));
  // The export waits for them as well.
  const back = await starred.login(starred.id); assert.equal(back.http, 200); await algo.close();
  const { text } = await starred.get('/export'); assert.deepEqual(JSON.parse(text).algorithms.questions.map((x) => x.question), [slug]);
});

test('hundreds who only liked something are not in the way of finding one who did nothing, and are asked for once', async () => {
  const old = '2026-01-01T00:00:00.000Z', make = db.prepare("INSERT INTO player_accounts (handle, name, bare, figure, createdAt, updatedAt, seenAt) VALUES (?, 'Ada', 'ada', '', ?, ?, ?)");
  const ids = Array.from({ length: 450 }, (_, i) => Number(make.run(`liker${i}`, old, old, old.slice(0, 10)).lastInsertRowid));
  for (const id of ids) setLike('tetris', whoHash({ account: id }), true);
  make.run('did.nothing', '2026-01-02T00:00:00.000Z', '2026-01-02T00:00:00.000Z', '2026-01-02');
  db.exec('UPDATE player_totals SET accounts = (SELECT COUNT(*) FROM player_accounts)');
  makePlace();
  assert.equal(rowOf('did.nothing'), undefined); assert.equal(db.prepare("SELECT COUNT(*) FROM player_accounts WHERE handle LIKE 'liker%'").pluck().get(), 450);
  assert.equal(db.prepare(SQL.unused).all(new Date().toISOString()).filter(({ id }) => ids.includes(id)).length, 0);
});

test('while nobody can say who likes what, nobody has to go', async () => {
  const old = '2026-01-03T00:00:00.000Z';
  db.prepare("INSERT INTO player_accounts (handle, name, bare, figure, createdAt, updatedAt, seenAt) VALUES ('perhaps', 'Ada', 'ada', '', ?, ?, ?)").run(old, old, old.slice(0, 10));
  db.exec('ALTER TABLE game_likes RENAME TO set_aside'); makePlace(); assert.ok(rowOf('perhaps'));
  db.exec('ALTER TABLE set_aside RENAME TO game_likes'); makePlace(); assert.equal(rowOf('perhaps'), undefined);
});
