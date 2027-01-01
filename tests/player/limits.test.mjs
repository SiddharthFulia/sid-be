// How often somebody may try: to guess, to join, to save.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const { DAY, HOUR, MINUTE, PASS, address, browser, close, db, hashing, later, player, until } = await import('./stand.mjs');
test.after(close);
beforeEach(() => { db.prepare('DELETE FROM swarm_rate').run(); });
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));
const inTurn = async (n, f) => { const all = []; for (let i = 0; i < n; i++) all.push(await f(i)); return all; };
const count = (all) => all.reduce((sum, a) => ({ ...sum, [a.http]: (sum[a.http] ?? 0) + 1 }), {});

test('ten wrong logins from one address, also when all come at once', async () => {
  const ada = await player();
  for (const [at, once] of [[address(), true], [address(), false]]) {
    const b = browser({ from: at }), guess = (i) => b.login(ada.id, `a wrong guess ${i}`);
    // While the first ones are looked at, the others are only told to come back. How many that are depends on how close together they arrive.
    const { 401: looked = 0, 503: later = 0, 429: closed = 0 } = once ? count(await times(20, guess)) : {};
    if (once) assert.ok(looked >= 1 && looked <= 10 && looked + later + closed === 20, `${looked} ${later} ${closed}`);
    assert.deepEqual(count(await inTurn(20, guess)), { ...(looked < 10 && { 401: 10 - looked }), 429: 10 + looked }, 'ten together, and not one more');
    const no = await b.login(ada.id); assert.equal(no.code, 'RATE_LIMIT', 'then the right one has to wait as well');
    assert.ok(no.retryAfterMs > 0 && no.retryAfterMs <= 15 * MINUTE); assert.match(no.message, /Try again in \d+ minutes\.|Try again in a minute\./);
    assert.equal((await browser({ from: at }).login((await player()).id)).http, 429, 'for whatever ID');
  }
  assert.equal((await browser().login(ada.id)).code, 'RATE_LIMIT', 'twenty wrong ones for this ID: closed from everywhere');
  assert.equal(await ada.who(), ada.id, 'who is logged in stays so');
  assert.equal((await ada.post('/password', { old: PASS, password: 'calm otters float' })).http, 200, 'and strangers can\'t keep them from anything');
  assert.equal((await browser().post('/recover', { id: ada.id, code: ada.code, password: 'third otters rest' })).http, 200, 'nor from the way back');
  later(15 * MINUTE + 1000);
  assert.equal((await browser().login(ada.id, 'third otters rest')).http, 200);
});

test('a whole class logs in at the same moment from one address: nobody is told that something was wrong', async () => {
  const from = address(), pupils = []; for (let i = 0; i < 25; i++) pupils.push(await player());
  let left = pupils, rounds = 0;
  while (left.length) {
    const now = left, all = await Promise.all(now.map((p) => browser({ from }).login(p.id)));
    assert.ok(all.every((a) => a.http === 200 || (a.code === 'BUSY' && a.retryAfterMs <= 5000)), JSON.stringify(count(all)));
    left = now.filter((_, i) => all[i].http !== 200); rounds += 1; assert.ok(rounds <= 5);
  }
  const b = browser({ from }); assert.deepEqual(count(await inTurn(11, (i) => b.login('nobody.here', `guess ${i}`))), { 401: 10, 429: 1 }, 'and they have left nothing behind');
});

test('a customer with 256 addresses of IPv6 has two hundred hashes in a quarter of an hour', async () => {
  const all = await inTurn(210, (i) => browser({ from: `2001:db8:6:${(i << 8).toString(16)}::1` }).login('nobody.here' + (i % 30), `guess ${i}`));
  assert.deepEqual(count(all), { 401: 200, 429: 10 });
  assert.equal((await browser({ from: '2001:db8:7::1' }).login('nobody.else', 'x')).http, 401);
});

test('IDs that can\'t exist don\'t close each other', async () => {
  const all = await inTurn(30, (i) => browser().login(['', '?', 'x', null, '1abc', 'a b c'][i % 6], `guess ${i}`));
  assert.deepEqual(count(all), { 401: 30 });
  const ada = await player(), text = (a) => [a.http, a.code, a.message];
  assert.deepEqual(text(all[0]), text(await browser().login(ada.id, 'not this one')), 'and the answer is the usual one');
});

test('an ID that nobody has is closed the same way', async () => {
  const at = (id) => inTurn(22, (i) => browser().login(id, `guess ${i}`)), ada = await player();
  assert.deepEqual((await at('nobody.here')).map((a) => [a.http, a.message.split('. ')[0]]), (await at(ada.id)).map((a) => [a.http, a.message.split('. ')[0]]));
});

test('an own account doesn\'t give new guesses', async () => {
  const ada = await player(), eve = await player(), b = browser();
  const all = await inTurn(24, (i) => (i % 2 ? b.login(eve.id) : b.login(ada.id, `guess ${i}`)));
  assert.equal(all.filter((a) => a.http === 401).length, 10);
  assert.equal(all.at(-2).http, 429);
});

test('right logins are not counted as wrong, but sixty hashes in a quarter of an hour are enough', async () => {
  const ada = await player(), b = browser(), all = await inTurn(62, () => b.login(ada.id));
  assert.deepEqual(count(all), { 200: 60, 429: 2 });
  assert.match(all.at(-1).message, /^There were many logins from here\./);
});

test('wrong codes and wrong own passwords have counts of their own, and close nothing for others at the same address', async () => {
  const ada = await player(), from = address(), b = browser({ from }), wrongCode = (i) => b.post('/recover', { id: ada.id, code: `ABCD-EFGH-JKMN-PQRS-TU${i}`, password: 'mine now, all of it' });
  assert.deepEqual(count(await times(12, wrongCode)), { 401: 10, 429: 2 });
  const sister = await player(), here = (id) => browser({ from }).login(id); sister.from = from;
  assert.equal((await here(sister.id)).http, 200, 'logging in');
  assert.equal((await sister.post('/code', { password: PASS })).http, 200, 'and an own password');
  assert.deepEqual(count(await inTurn(12, (i) => b.login('nobody.here', `guess ${i}`))), { 401: 10, 429: 2 });
  assert.equal((await here(sister.id)).http, 429);
  assert.equal((await sister.post('/password', { old: PASS, password: 'calm otters float' })).http, 200, 'wrong logins close nothing for who is logged in');
  assert.equal((await wrongCode(3)).http, 429);
  const back = await b.post('/recover', { id: ada.id, code: ada.code, password: 'calm otters float' });
  assert.equal(back.http, 200, 'and a right code always works'); ada.cookie = b.cookie;
});

test('an own password can be guessed ten times, wherever that is tried from', async () => {
  const ada = await player(), thief = browser({ cookie: ada.cookie });
  const all = await inTurn(12, (i) => (i % 3 === 0 ? thief.post('/password', { old: `guess ${i}`, password: 'mine now, all of it' }) : i % 3 === 1 ? thief.ask('DELETE', '/player/me', { password: `guess ${i}` }) : thief.post('/code', { password: `guess ${i}` })));
  assert.deepEqual(count(all), { 401: 10, 429: 2 });
  const moved = await inTurn(2, () => { thief.from = address(); return thief.post('/code', { password: PASS }); });
  assert.deepEqual(count(moved), { 429: 2 }, 'another address doesn\'t help with the same account');
});

test('one house with IPv6 is one visitor, and a made-up header is nobody', async () => {
  const ada = await player();
  const all = await inTurn(12, (i) => browser({ from: `2001:db8:1:${(i + 1).toString(16)}::${i + 1}` }).login(ada.id, `guess ${i}`));
  assert.deepEqual(count(all), { 401: 10, 429: 2 });
  const from = address();
  assert.deepEqual(count(await inTurn(12, (i) => browser({ from }).ask('POST', '/player/login', { id: 'nobody.here', password: `guess ${i}` }, { headers: { 'x-forwarded-for': `203.0.113.${i}`, forwarded: `for=203.0.113.${i}`, 'cf-connecting-ip': `203.0.113.${i}` } }))), { 401: 10, 429: 2 });
});

test('twenty accounts an hour and sixty a day from one address, and only those that were made', async () => {
  const from = address(), make = (id) => browser({ from }).join(id); let n = 0;
  const some = (k) => inTurn(k, () => { n += 1; return make(`school${n}`); });
  assert.deepEqual(count(await inTurn(30, () => make('player1'))), { 409: 30 });
  assert.deepEqual(count(await some(21)), { 201: 20, 429: 1 });
  assert.equal((await browser().join('elsewhere')).http, 201);
  later(HOUR); assert.deepEqual(count(await some(21)), { 201: 20, 429: 1 });
  later(HOUR); assert.deepEqual(count(await some(21)), { 201: 20, 429: 1 });
  later(HOUR); const no = await make('onemore'); assert.equal(no.http, 429); assert.match(no.message, /^Many accounts were made from here today\. Try again in \d+ (hours|minutes)\.$/);
  later(DAY); assert.equal((await make('onemore')).http, 201);
});

test('nobody can ask for every ID to find out who is here', async () => {
  const b = browser(), all = await inTurn(125, () => b.join('player1'));
  assert.deepEqual(count(all), { 409: 120, 429: 5 });
});

test('a customer with 256 addresses of IPv6 makes 40 accounts an hour and 120 a day', async () => {
  let n = 0; const all = [], from = () => { n += 1; return `2001:db8:7:${((n % 256) << 8).toString(16)}::1`; };
  const hour = async () => count(await inTurn(60, () => browser({ from: from() }).join(`v6.${n}`)));
  for (let i = 0; i < 4; i++) { all.push(await hour()); later(HOUR); }
  assert.deepEqual(all, [{ 201: 40, 429: 20 }, { 201: 40, 429: 20 }, { 201: 40, 429: 20 }, { 429: 60 }]);
  assert.equal((await browser({ from: '2001:db8:8::1' }).join('neighbour')).http, 201);
  // The 256 addresses beside each other in IPv4 belong to many people.
  assert.deepEqual(count(await inTurn(210, (i) => browser({ from: `203.0.113.${i}` }).join(`v4.${i}`))), { 201: 200, 429: 10 });
});

test('a few who make hundreds of accounts don\'t close the door for everybody', async () => {
  const from = (i) => `2001:db8:${(i >> 5).toString(16)}:${((i & 31) << 8).toString(16)}::1`;     // ten customers
  assert.deepEqual(count(await inTurn(300, (i) => browser({ from: from(i) }).join(`many${i}`))), { 201: 300 });
  const more = await browser({ from: '2001:db8:2:ff00::9' }).join('manymore');
  assert.deepEqual([more.http, more.message.split('. ')[0]], [429, 'Many people are joining right now']); assert.ok(more.retryAfterMs <= HOUR);
  const school = address();
  assert.deepEqual(count(await inTurn(12, (i) => browser(i < 3 ? { from: school } : {}).join(`honest${i}`))), { 201: 10, 429: 2 }, 'others go on, ten a minute, one from each address');
  assert.equal((await browser().join('honest.late')).http, 429);
  later(MINUTE); assert.equal((await browser().join('honest.late')).http, 201);
  assert.equal((await browser({ from: school }).join('second')).http, 429);
  later(HOUR); assert.equal((await browser({ from: school }).join('second')).http, 201, 'and an hour later all is as before');
  assert.equal((await browser().login('many5')).http, 200);
});

test('sixty writes a minute for an account, from all its browsers together', async () => {
  const ada = await player(), phone = browser(); await phone.login(ada.id);
  const all = await inTurn(62, (i) => [ada, phone][i % 2].put('/saves', { changes: [{ key: `codex.golf${i}.best`, value: '1', rev: 0 }] }));
  assert.deepEqual(count(all), { 200: 60, 429: 2 });
  assert.equal((await ada.get('/saves')).http, 200);
  later(MINUTE); assert.equal((await ada.put('/results', { results: [{ game: 'golf', kind: 'strokes', value: 40, seconds: 60 }] })).http, 200);
});

test('three hundred requests a minute from one address', async () => {
  const ada = await player();
  const all = await inTurn(302, () => ada.get('/me'));     // and joining was one
  assert.deepEqual(count(all), { 200: 299, 429: 3 });
});

test('two hashes at once and twenty waiting; the next one is told to come back, and that costs no guess', async () => {
  let now = 0, most = 0, open; const gate = new Promise((r) => { open = r; });
  hashing.before = async () => { now += 1; most = Math.max(most, now); await gate; now -= 1; };
  const told = [], waiting = Promise.all(Array.from({ length: 30 }, async (_, i) => { const a = await browser().login(`nobody${i}`, 'not this one'); told.push(a); return a; }));
  await until('eight find no place', () => told.length === 8);
  const busy = await browser().login('some.body', 'not this one');
  assert.deepEqual([busy.http, busy.code], [503, 'BUSY']); assert.ok(busy.retryAfterMs > 0);
  assert.equal((await browser().get('/me')).http, 200, 'everything else goes on');
  open(); hashing.before = null;
  const all = await waiting;
  assert.equal(most, 2);
  assert.ok(all.every((a) => [401, 503].includes(a.http)));
  assert.equal(all.filter((a) => a.http === 401).length, 22);
  for (const b of [browser({ from: '10.200.0.1' })]) assert.deepEqual(count(await inTurn(11, (i) => b.login('nobody0', `guess ${i}`))), { 401: 10, 429: 1 });
  const ada = browser(); assert.equal((await ada.join('afterwards')).http, 201); assert.equal((await ada.login('afterwards')).http, 200, 'the line is empty again');
});

test('the counters hold no address and no ID', async () => {
  const ada = await player(); await ada.login(ada.id, 'not this one'); await browser().join(ada.id); await ada.put('/saves', { changes: [{ key: 'golf-best', value: '1', rev: 0 }] });
  const text = db.prepare('SELECT bucket FROM swarm_rate').pluck().all().join('\n');
  assert.match(text, /player:wrong:id:/); assert.ok(!text.includes(ada.from) && !text.includes(ada.id), text);
});
