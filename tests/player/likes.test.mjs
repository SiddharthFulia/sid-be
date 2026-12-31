// The likes of somebody with an account: one for each game, wherever they are logged in.
// What the browser liked before goes along, and nothing stays when the account goes.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const { DAY, address, browser, close, db, later, log, player, rowOf, vault } = await import('./stand.mjs');
const { whoHash } = await import('../../services/games/likes.js');
test.after(close);
beforeEach(() => { later(DAY); db.prepare('DELETE FROM swarm_rate').run(); });

let n = 0;
const keyed = (more) => { n += 1; return browser({ key: `key${n}`.padEnd(40, 'k'), ...more }); };
const asGuest = (me, game, on = true) => me.ask('POST', '/games/like', { game, on });
const guestSees = async (me) => (await me.ask('GET', '/games/counts')).data.mine.sort();
const like = (me, game, on = true) => me.post('/like', { game, on });
const sees = async (me) => (await me.get('/counts')).data.mine.sort();
const likes = async (game) => (await browser().get('/counts')).data.games[game]?.likes ?? 0;
const ofAccount = (id) => db.prepare('SELECT COUNT(*) FROM game_likes WHERE whoHash = ?').pluck().get(whoHash({ account: rowOf(id)?.id ?? id }));
/** Every counter is what its lines and its days say. */
function fits() {
  for (const { game, likes: said } of db.prepare('SELECT game, likes FROM game_counts').all()) {
    assert.equal(said, db.prepare('SELECT COUNT(*) FROM game_likes WHERE game = ?').pluck().get(game), game);
    assert.equal(said, db.prepare('SELECT SUM(likes) FROM game_days WHERE game = ?').pluck().get(game), `${game}, its days`);
  }
}
test.afterEach(fits);

test('joining takes the likes of the browser along, and logging out leaves none of them there', async () => {
  const ada = keyed();
  await asGuest(ada, 'golf'); await asGuest(ada, 'tetris'); assert.deepEqual(await sees(ada), ['golf', 'tetris'], 'a guest sees those of the browser here too');
  const golf = await likes('golf');
  assert.equal((await ada.join('ada.likes')).http, 201);
  assert.deepEqual(await sees(ada), ['golf', 'tetris']); assert.deepEqual(await guestSees(ada), []); assert.equal(await likes('golf'), golf, 'nobody new likes it');
  await ada.post('/logout');
  assert.deepEqual([await sees(ada), await guestSees(ada)], [[], []]);
  await ada.login('ada.likes'); assert.deepEqual(await sees(ada), ['golf', 'tetris']);
});

test('a game that the browser and the account both like counts once, after a login and after a restore code', async () => {
  const home = keyed(); await home.join('bea.likes'); await like(home, 'golf'); await like(home, 'sokoban');
  const phone = keyed(); await asGuest(phone, 'golf'); await asGuest(phone, 'minesweeper');
  const before = [await likes('golf'), await likes('minesweeper')];
  await phone.login('bea.likes');
  assert.deepEqual([await likes('golf'), await likes('minesweeper')], [before[0] - 1, before[1]]);
  assert.deepEqual(await sees(phone), ['golf', 'minesweeper', 'sokoban']); assert.deepEqual(await sees(home), ['golf', 'minesweeper', 'sokoban'], 'the other device too');

  const tablet = keyed(); await asGuest(tablet, 'golf'); await asGuest(tablet, 'chess');
  assert.equal((await tablet.post('/recover', { id: 'bea.likes', code: home.code, password: 'calm otters float' })).http, 200);
  assert.deepEqual(await sees(tablet), ['chess', 'golf', 'minesweeper', 'sokoban']); assert.equal(await likes('golf'), before[0] - 1);
  assert.equal(ofAccount('bea.likes'), 4);
});

test('another tab that takes this browser for a guest can not make a second like', async () => {
  const ada = keyed(); await ada.join('two.tabs'); await like(ada, 'golf'); const golf = await likes('golf');
  await asGuest(ada, 'golf'); await asGuest(ada, 'tetris'); assert.equal(await likes('golf'), golf + 1);
  assert.deepEqual(await sees(ada), ['golf', 'tetris']); assert.equal(await likes('golf'), golf);
  await asGuest(ada, 'golf'); assert.deepEqual((await like(ada, 'golf', false)).data, { likes: golf - 1, mine: false }, 'taken back is taken back in both');
});

test('one account likes a game once, also with twenty requests from two devices at the same moment', async () => {
  const home = keyed(), phone = keyed(); await home.join('at.once'); await phone.login('at.once'); const golf = await likes('golf');
  const all = await Promise.all(Array.from({ length: 20 }, (_, i) => like(i % 2 ? home : phone, 'golf')));
  assert.ok(all.every((a) => a.http === 200 && a.data.mine === true && a.data.likes === golf + 1)); assert.equal(await likes('golf'), golf + 1);
  assert.deepEqual((await like(phone, 'golf', false)).data, { likes: golf, mine: false }); assert.deepEqual(await sees(home), []);
});

test('only who is logged in likes as an account, and nobody for somebody else', async () => {
  const ada = keyed(); await ada.join('ada.alone'); const golf = await likes('golf'), { id } = rowOf('ada.alone');
  const no = await like(keyed(), 'golf'); assert.deepEqual([no.http, no.code], [401, 'LOGGED_OUT']);
  assert.equal((await like(keyed({ cookie: 'A'.repeat(43) }), 'golf')).http, 401);
  assert.equal((await ada.post('/like', { game: 'golf', on: true }, { headers: { 'x-player': null } })).http, 403);
  assert.equal((await ada.post('/like', { game: 'golf', on: true }, { origin: 'https://elsewhere.example' })).http, 403);
  assert.equal(await likes('golf'), golf);
  const eve = keyed(); await eve.join('eve.alone');
  for (const more of [{ account: id }, { playerId: id }, { who: id }, { id: 'ada.alone' }]) await eve.post('/like', { game: 'golf', on: true, ...more });
  assert.deepEqual(await sees(ada), []); assert.equal(await likes('golf'), golf + 1);
  // A cookie of an account is nothing at /games: there only the browser counts.
  await ada.ask('POST', '/games/like', { game: 'sokoban', on: true }, { headers: { 'x-client-key': 'other'.padEnd(40, 'x') } }); assert.deepEqual(await sees(ada), []);
});

test('the answers to what makes no sense are those of the page of the games', async () => {
  const ada = keyed(); await ada.join('odd.asks');
  for (const [body, code] of [[{ game: 'nothing', on: true }, 'GAME'], [{ game: '__proto__', on: true }, 'GAME'], [{ game: ['golf'], on: true }, 'GAME'], [{ on: true }, 'GAME'], [{ game: 'golf' }, 'ON'], [{ game: 'golf', on: 1 }, 'ON']]) {
    const a = await ada.post('/like', body); assert.deepEqual([a.http, a.code, a.error.code], [400, code, code]); assert.match(a.message, /[.?]$/);
  }
  assert.deepEqual(await sees(ada), []);
});

test('the key of a browser is no condition, and a strange one does no harm', async () => {
  const ada = browser(); await ada.join('no.key'); assert.equal((await like(ada, 'golf')).http, 200); assert.deepEqual(await sees(ada), ['golf']);
  for (const key of ['short', `${'k'.repeat(30)}' OR 1=1`, 'k'.repeat(2000), `account:${rowOf('no.key').id}`]) {
    ada.key = key; assert.equal((await ada.login('no.key')).http, 200); assert.deepEqual(await sees(ada), ['golf'], key.slice(0, 40));
  }
  const page = await ada.ask('OPTIONS', '/player/login', undefined, { headers: { 'access-control-request-method': 'POST', 'access-control-request-headers': 'x-client-key' } });
  assert.match(page.headers.get('access-control-allow-headers'), /\bX-Client-Key\b/);
});

test('ten accounts from one address may give a game a new like in a day, together with its guests', async () => {
  const from = address(), golf = await likes('golf');
  for (let i = 0; i < 10; i++) { const me = keyed({ from }); await me.join(`crowd.like${i}`); assert.equal((await (i % 2 ? like(me, 'golf') : asGuest(me, 'golf'))).http, 200); }
  const last = keyed({ from }); await last.join('crowd.like10');
  const no = await like(last, 'golf'); assert.deepEqual([no.http, no.code], [429, 'MANY_LIKES']); assert.ok(no.retryAfterMs > 0);
  assert.equal((await like(last, 'tetris')).http, 200, 'another game is fine'); assert.equal(await likes('golf'), golf + 10);
});

test('a browser that joins with one new account after the other gets no more than ten likes for a game', async () => {
  const from = address(), me = keyed({ from }), golf = await likes('golf'), said = [];
  for (let i = 0; i < 13; i++) { me.cookie = null; said.push((await asGuest(me, 'golf')).http); assert.equal((await me.join(`farmer.like${i}`)).http, 201); }
  assert.deepEqual([said, await likes('golf') - golf], [[...Array(10).fill(200), 429, 429, 429], 10]);
  // The place goes along wherever it was taken: liked here, joined from there, and here again.
  const [here, there] = [address(), address()], walker = keyed({ from: here }), tetris = await likes('tetris');
  for (let i = 0; i < 12; i++) { Object.assign(walker, { from: here, cookie: null }); await asGuest(walker, 'tetris'); walker.from = there; await walker.join(`walker.like${i}`); }
  assert.equal(await likes('tetris') - tetris, 10);
  // Who takes a like back and gives it again is still no new person, also after joining.
  const ada = keyed(); await asGuest(ada, 'chess'); await ada.join('still.the.same');
  for (let i = 0; i < 12; i++) { await like(ada, 'chess', false); assert.equal((await like(ada, 'chess')).http, 200); }
});

test('all addresses of one customer with IPv6 count as one, with and without an account', async () => {
  const at = (i) => `2001:db8:7:${(i << 8).toString(16)}::${i + 1}`, chess = await likes('chess'), said = [];
  for (let i = 0; i < 14; i++) { const me = keyed({ from: at(i) }); if (i % 2) await me.join(`six.like${i}`); said.push((await (i % 2 ? like(me, 'chess') : asGuest(me, 'chess'))).http); }
  assert.deepEqual([said, await likes('chess') - chess], [[...Array(10).fill(200), ...Array(4).fill(429)], 10]);
  assert.equal((await asGuest(keyed({ from: '2001:db8:8::1' }), 'chess')).http, 200, 'the network beside it is somebody else');
  for (let i = 0; i < 12; i++) assert.equal((await asGuest(keyed({ from: `10.79.0.${i + 1}` }), 'chess')).http, 200, 'neighbours with IPv4 are too');
});

test('an account that goes takes its likes along, by its player and by the owner, and nobody gets them', async () => {
  const [ada, eve] = [keyed(), keyed()]; await ada.join('goes.one'); await eve.join('goes.two');
  for (const me of [ada, eve]) { await like(me, 'golf'); await like(me, 'tetris'); }
  const golf = await likes('golf'), [one, two] = ['goes.one', 'goes.two'].map((id) => rowOf(id).id);
  assert.equal((await ada.ask('DELETE', '/player/me', { password: 'quiet otters swim' })).http, 200);
  assert.deepEqual([await likes('golf'), ofAccount(one), ofAccount(two)], [golf - 1, 0, 2]); assert.deepEqual([await sees(ada), await guestSees(ada)], [[], []]);
  assert.equal((await browser().ask('DELETE', `/admin/players/${two}`, undefined, vault())).http, 200);
  assert.deepEqual([await likes('golf'), ofAccount(two)], [golf - 2, 0]);
  const next = keyed(); await next.join('goes.one'); assert.deepEqual(await sees(next), []);
});

test('deleting is all or nothing, and a login goes through when the likes can not come along', async () => {
  const ada = keyed(); await ada.join('all.or.nothing'); await like(ada, 'golf'); const golf = await likes('golf');
  db.exec("CREATE TEMP TRIGGER stay BEFORE DELETE ON main.game_likes BEGIN SELECT RAISE(ABORT, 'not now'); END");
  assert.equal((await ada.ask('DELETE', '/player/me', { password: 'quiet otters swim' })).http, 500);
  db.exec('DROP TRIGGER stay');
  assert.equal(await ada.who(), 'all.or.nothing'); assert.deepEqual([await sees(ada), await likes('golf')], [['golf'], golf]);

  const phone = keyed(); await asGuest(phone, 'tetris');
  db.exec("CREATE TEMP TRIGGER still BEFORE UPDATE ON main.game_likes BEGIN SELECT RAISE(ABORT, 'not now'); END");
  assert.equal((await phone.login('all.or.nothing')).http, 200); assert.deepEqual(await sees(phone), ['golf']);
  db.exec('DROP TRIGGER still');
  assert.deepEqual(await sees(phone), ['golf', 'tetris'], 'they come with the next look'); assert.ok(log.some((l) => /Likes of a browser could not go/.test(l)));
});

test('the likes are in the file to take along', async () => {
  const ada = await player(); await like(ada, 'golf');
  assert.deepEqual(JSON.parse((await ada.get('/export')).text).likes, ['golf']);
});
