// What an account keeps: progress from several browsers, results, how much of both
// there may be, and that the counters say what is there.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env, { PLAYER_MOST_BYTES: String(1024 ** 2), PLAYER_MOST_RESULTS: '4000', PLAYER_MOST_ACCOUNTS: '20' });
const { DAY, GB, PASS, browser, clock, close, counted, db, disk, later, player, rowOf } = await import('./stand.mjs');
test.after(() => { const { totals, real, wrong } = counted(); assert.deepEqual(totals, real); assert.deepEqual(wrong, []); close(); });
beforeEach(() => { db.prepare('DELETE FROM swarm_rate').run(); });

const save = async (who, ...changes) => (await who.put('/saves', { changes: changes.map(([key, value, rev = 0]) => ({ key, value, rev })) }));
const kept = async (who) => (await who.get('/saves')).data.saves;
const GOLF = { game: 'golf', difficulty: 'Easy', level: '', kind: 'strokes', value: 40, seconds: 60 };
const send = (who, ...results) => who.put('/results', { results: results.map((r) => ({ ...GOLF, ...r })) });
/** An account that was made yesterday: on the first day there is less room (growth.test.mjs). */
const older = async () => { const who = await player(); later(DAY); return who; };
const end = async (who) => assert.equal((await who.ask('DELETE', '/player/me', { password: PASS })).http, 200);

test('two browsers change the same thing: nobody overwrites what they haven\'t seen', async () => {
  const ada = await player(), phone = browser(); await phone.login(ada.id);
  const first = await save(ada, ['codex.golf.best', '41']);
  assert.deepEqual(first.data, { saved: { 'codex.golf.best': clock.now }, conflicts: {}, refused: {} }); assert.equal(first.message, 'OK');
  const rev = clock.now; later(1000);
  const late = await save(phone, ['codex.golf.best', '45'], ['golf-best', '45']);
  assert.deepEqual(late.data, { saved: { 'golf-best': clock.now }, conflicts: { 'codex.golf.best': { value: '41', rev } }, refused: {} });
  assert.equal((await save(phone, ['codex.golf.best', '40', rev])).data.saved['codex.golf.best'], clock.now);
  assert.deepEqual(await kept(ada), { 'codex.golf.best': { value: '40', rev: clock.now }, 'golf-best': { value: '45', rev: clock.now } });
  assert.deepEqual((await save(ada, ['codex.golf.best', '40', 5])).data.saved, { 'codex.golf.best': clock.now }, 'the same value is no conflict');
  await end(ada);
});

test('ten browsers at the same moment: one is saved, nine are told', async () => {
  const ada = await player();
  const all = await Promise.all(Array.from({ length: 10 }, (_, i) => save(ada, ['golf-best', `${i}`])));
  assert.equal(all.filter((a) => a.data.saved['golf-best']).length, 1);
  assert.equal(all.filter((a) => a.data.conflicts['golf-best']).length, 9);
  await end(ada);
});

test('deleting a key, and a key that was deleted meanwhile', async () => {
  const ada = await player(); const { data } = await save(ada, ['golf-best', '41']); const rev = data.saved['golf-best'];
  assert.deepEqual((await save(ada, ['golf-best', null, 5])).data.conflicts, { 'golf-best': { value: '41', rev } });
  assert.deepEqual((await save(ada, ['golf-best', null, rev])).data.saved, { 'golf-best': 0 });
  assert.deepEqual((await save(ada, ['golf-best', null, 0])).data.saved, { 'golf-best': 0 }, 'gone is gone');
  assert.deepEqual((await save(ada, ['golf-best', '39', rev])).data.conflicts, { 'golf-best': { value: null, rev: 0 } });
  later(5); const again = await save(ada, ['golf-best', '39', 0]);
  assert.ok(again.data.saved['golf-best'] > rev, 'the number of the deleted one doesn\'t come again');
  await end(ada);
});

test('what doesn\'t fit is named, and the rest is saved', async () => {
  const ada = await player();
  const keys = ['sid-vault-token', 'sid-player-key', 'sid-theme', 'constructor', 'golf-best\n', ' golf-best', 'GOLF-BEST', 'codex.golf.best.x'.padEnd(100, 'x'), '', 'algo-draft:two-sum'];
  const a = await save(ada, ...keys.map((k) => [k, 'x']), ['golf-best', '41'], ['pinball-best', 'x'.repeat(65_537)], ['rope-best', 'ü'.repeat(32_769)], ['slings-best', 'x'.repeat(65_536)]);
  assert.equal(a.http, 200);
  assert.deepEqual(a.data.refused, { ...Object.fromEntries(keys.map((k) => [k, 'KEY'])), 'pinball-best': 'SIZE', 'rope-best': 'SIZE' });
  assert.deepEqual(Object.keys(a.data.saved).sort(), ['golf-best', 'slings-best']);
  const proto = await ada.ask('PUT', '/player/saves', undefined, { raw: '{"changes":[{"key":"__proto__","value":"x","rev":0},{"key":"rope-best","value":"1","rev":0}]}' });
  assert.match(proto.text, /"refused":\{"__proto__":"KEY"\}/); assert.ok(proto.data.saved['rope-best']);
  await end(ada);
});

test('a wrong form saves nothing at all', async () => {
  const ada = await player(), good = { key: 'golf-best', value: '41', rev: 0 };
  for (const [bad, field] of [[{ ...good, key: 'rope-best', value: 5 }, 'value'], [{ key: 'rope-best', rev: 0 }, 'value'], [{ key: 'rope-best', value: 'x' }, 'rev'], [{ key: 'rope-best', value: 'x', rev: -1 }, 'rev'], [{ key: 'rope-best', value: 'x', rev: 1.5 }, 'rev'], [{ key: 'rope-best', value: 'x', rev: '1' }, 'rev'], [good, 'key'], [{ ...good, key: 7 }, 'key'], [null, 'key']]) {
    const a = await ada.put('/saves', { changes: [good, bad] });
    assert.deepEqual([a.http, a.code, a.field], [400, 'VALIDATION', field], JSON.stringify(bad));
  }
  for (const changes of [[], undefined, 'x', Array(401).fill(good)]) assert.equal((await ada.put('/saves', { changes })).field, 'changes');
  assert.deepEqual(await kept(ada), {});
  await end(ada);
});

test('text comes back exactly as it went in', async () => {
  const ada = await player();
  for (const value of ['', '\u0000', '\u0000abc', '{"a":"\\u0000"}', '🦦 żółw \u2028 \r\n\t', "'; DROP TABLE player_saves; --", '<script>alert(1)</script>', '9'.repeat(400)]) {
    const { rev = 0 } = (await kept(ada))['golf-best'] ?? {};
    assert.equal((await save(ada, ['golf-best', value, rev])).http, 200);
    assert.equal((await kept(ada))['golf-best'].value, value, JSON.stringify(value));
  }
  await end(ada);
});

test('the largest request the page sends goes through: 300,000 characters, and as many of them quotes as there can be', async () => {
  // PART in src/lib/player/sync.js of the portfolio. A quote takes two bytes more in the request than in the account.
  const ada = await player(), games = ['tetris', 'sudoku', 'minesweeper', 'twenty48', 'solitaire'], value = `{${'""'.repeat(29_998)}}`;
  const changes = games.map((game) => ({ key: `codex.${game}.game`, value, rev: 0 })), bytes = Buffer.byteLength(JSON.stringify({ changes }));
  assert.ok(games.length * value.length < 300_000 && games.length * value.length > 299_900 && bytes > 580_000, String(bytes));
  const a = await ada.put('/saves', { changes }); assert.equal(a.http, 200, a.text);
  assert.deepEqual([Object.keys(a.data.saved).length, a.data.refused, rowOf(ada.id).bytes], [5, {}, games.length * value.length]);
  const kept = (await ada.get('/saves')).data.saves; assert.ok(games.every((game) => kept[`codex.${game}.game`].value === value));
  await end(ada);
});

test('an account has 512 KB and 400 keys; what is there stays, and deleting makes room at once', async () => {
  const ada = await older(), big = 'x'.repeat(65_536), keys = Array.from({ length: 9 }, (_, i) => `codex.game${i}.best`);
  const a = await save(ada, ...keys.map((k) => [k, big]));
  assert.equal(a.http, 200); assert.deepEqual(a.data.refused, { 'codex.game8.best': 'FULL' }); assert.equal(Object.keys(a.data.saved).length, 8);
  assert.equal(a.message, 'This account has no more room. What is saved stays.');
  assert.equal(rowOf(ada.id).bytes, 512 * 1024);
  const swap = await save(ada, ['codex.game8.best', big], ['codex.game0.best', null, a.data.saved['codex.game0.best']], ['codex.game1.best', 'less', a.data.saved['codex.game1.best']]);
  assert.deepEqual(swap.data.refused, {}); assert.equal(rowOf(ada.id).bytes, 7 * 65_536 + 4);
  await end(ada);
  const eve = await player();
  const many = await save(eve, ...Array.from({ length: 400 }, (_, i) => [`codex.game${i}.best`, '1']));
  assert.equal(Object.keys(many.data.saved).length, 400);
  assert.deepEqual((await save(eve, ['golf-best', '1'], ['codex.game7.best', '2', many.data.saved['codex.game7.best']])).data.refused, { 'golf-best': 'FULL' });
  await end(eve);
});

test('all accounts together have a ceiling: everybody keeps what they have and can make it smaller', async () => {
  const big = 'x'.repeat(65_536), fill = (who, n) => save(who, ...Array.from({ length: n }, (_, i) => [`codex.game${i}.best`, big]));
  const ada = await older(), eve = await older(), zoe = await older();
  const first = await fill(ada, 8); await fill(eve, 7); await save(zoe, ['golf-best', 'x'.repeat(65_536 - 10)]);
  const no = await save(zoe, ['rope-best', 'x'.repeat(11)]);
  assert.deepEqual(no.data.refused, { 'rope-best': 'FULL' }); assert.equal(no.message, 'There is no room for anything new right now. What is saved stays.');
  assert.deepEqual((await save(zoe, ['rope-best', 'x'.repeat(10)])).data.refused, {});
  assert.equal(counted().totals.bytes, 1024 ** 2);
  const bob = await player();
  assert.deepEqual((await save(bob, ['golf-best', 'x'.repeat(20_000)], ['rope-best', 'x'.repeat(13_000)])).data.refused, { 'rope-best': 'FULL' }, 'who has little goes on, up to 32 KB');
  await end(bob);
  assert.deepEqual((await save(ada, ['codex.game0.best', 'small', first.data.saved['codex.game0.best']])).data.refused, {});
  await end(eve);
  assert.deepEqual((await fill(zoe, 5)).data.refused, {}, 'an account that ends gives its room back');
  await end(ada); await end(zoe);
});

test('the better result stays, each one counts as a play', async () => {
  const ada = await player();
  const a = await send(ada, {}); const at = new Date(clock.now).toISOString();
  assert.deepEqual(a.data, { results: [{ game: 'golf', difficulty: 'Easy', level: '', kind: 'strokes', best: 40, seconds: 60, plays: 1, firstAt: at, bestAt: at }], refused: {} });
  later(1000);
  assert.deepEqual((({ best, plays, bestAt }) => [best, plays, bestAt])((await send(ada, { value: 44 })).data.results[0]), [40, 2, at], 'fewer strokes are better');
  assert.equal((await send(ada, { value: 38 }, { value: 39 })).data.results[0].best, 38);
  later(1000);
  for (const [kind, worse, better] of [['points', 5, 9], ['time', 9000, 5000], ['moves', 9, 5], ['stars', 1, 3], ['streak', 2, 8]]) {
    const [line] = (await send(ada, { game: 'tetris', kind, value: worse }, { game: 'tetris', kind, value: better }, { game: 'tetris', kind, value: worse })).data.results;
    assert.deepEqual([line.best, line.plays], [better, 3], kind);
  }
  const list = (await ada.get('/results')).data.results;
  assert.equal(list.length, 6); assert.equal(list.at(-1).game, 'golf', 'the last changed first');
  assert.deepEqual([rowOf(ada.id).games, rowOf(ada.id).results, rowOf(ada.id).seconds], [2, 6, 19 * 60]);
  await end(ada);
});

test('results that can\'t be, and a game nobody knows', async () => {
  const ada = await player();
  for (const [more, field] of [[{ kind: 'constructor' }, 'kind'], [{ kind: ['points'] }, 'kind'], [{ value: -1 }, 'value'], [{ value: 1.5 }, 'value'], [{ value: '40' }, 'value'], [{ value: 1e300 }, 'value'], [{ value: 1001 }, 'value'], [{ seconds: 86_401 }, 'seconds'], [{ seconds: null }, 'seconds'], [{ difficulty: 'x'.repeat(21) }, 'difficulty'], [{ level: '<b>' }, 'level'], [{ level: 5 }, 'level'], [{ game: 5 }, 'game']]) {
    const a = await send(ada, {}, more);
    assert.deepEqual([a.http, a.field, a.index], [400, field, 1], JSON.stringify(more));
  }
  assert.deepEqual((await ada.get('/results')).data.results, []);
  const a = await send(ada, { game: 'hand-runner' }, {}, { game: 'runner', kind: 'points' }, { game: '__proto__' });
  assert.deepEqual(a.data.refused, { 0: 'GAME', 3: 'GAME' }); assert.equal(a.data.results.length, 2);
  assert.equal((await ada.put('/results', { results: Array(501).fill(GOLF) })).field, 'results');
  await end(ada);
});

test('3,000 lines for an account, and a ceiling for everybody: old ones still get better', async () => {
  const ada = await older(), eve = await older();
  const lines = (who, from, n) => send(who, ...Array.from({ length: n }, (_, i) => ({ level: String(from + i), seconds: 0 })));
  for (let i = 0; i < 6; i++) assert.deepEqual((await lines(ada, i * 500, 500)).data.refused, {});
  const no = await send(ada, { level: 'new' }, { level: '7', value: 30 });
  assert.deepEqual(no.data.refused, { 0: 'FULL' }); assert.equal(no.data.results[0].best, 30); assert.equal(no.message, 'This account has no more room. What is saved stays.');
  await lines(eve, 0, 500); await lines(eve, 500, 499);
  const last = await send(eve, { level: 'a' }, { level: 'b' }, { level: '5', value: 3 });
  assert.deepEqual(last.data.refused, { 1: 'FULL' }); assert.equal(last.message, 'There is no room for anything new right now. What is saved stays.');
  assert.equal(last.data.results.find((r) => r.level === '5').best, 3);
  assert.equal(counted().totals.results, 4000);
  const bob = await player(); assert.equal(Object.keys((await lines(bob, 0, 120)).data.refused).length, 20, 'who has less than a hundred goes on'); await end(bob);
  await end(ada);
  assert.deepEqual((await send(eve, { level: 'b' })).data.refused, {});
  await end(eve);
});

test('nobody has played more than 24 hours in a day', async () => {
  const ada = await older(), day = 86_400;
  await send(ada, ...Array.from({ length: 500 }, (_, i) => ({ level: String(i), seconds: day })));
  await send(ada, { seconds: 500 });
  assert.equal(rowOf(ada.id).seconds, day);
  assert.equal((await ada.get('/results')).data.results[0].seconds, 500, 'the line stays as it was sent');
  later(DAY); await send(ada, { seconds: 100 }); await send(ada, { seconds: 200 });
  assert.equal(rowOf(ada.id).seconds, day + 300);
  await end(ada);
});

test('a full disk: nothing new comes in, and everything else goes on', async (t) => {
  const ada = await player(); const { data } = await save(ada, ['golf-best', '41']); await send(ada, {});
  disk.free = 0.1 * GB; t.after(() => { disk.free = 500 * GB; });
  const no = await save(ada, ['golf-best', 'longer than before', data.saved['golf-best']], ['rope-best', '1'], ['pinball-best', null, 0]);
  assert.deepEqual(no.data.refused, { 'golf-best': 'FULL', 'rope-best': 'FULL' }); assert.match(no.message, /short of room/);
  assert.deepEqual((await send(ada, { level: 'new' }, { value: 39 })).data.refused, { 0: 'FULL' });
  const join = await browser().join('newcomer'); assert.deepEqual([join.http, join.code], [507, 'DISK_FULL']);
  const phone = browser(); assert.equal((await phone.login(ada.id)).http, 200);
  assert.equal((await kept(phone))['golf-best'].value, '41');
  assert.equal((await phone.get('/export')).http, 200);
  assert.deepEqual((await save(phone, ['golf-best', null, data.saved['golf-best']])).data.saved, { 'golf-best': 0 });
  await end(phone);
});

test('twenty accounts are the most here, and one that ends makes a place', async () => {
  const all = []; while (counted().totals.accounts < 20) all.push(await player());
  const no = await browser().join('onemore'); assert.deepEqual([no.http, no.code, no.message], [503, 'NO_PLACE', 'No new accounts can be made right now. You can play as a guest.']);
  await end(all.pop());
  assert.equal((await browser().join('onemore')).http, 201);
});
