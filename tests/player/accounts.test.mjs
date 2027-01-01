// Making an account, coming back to it, and ending it. And what somebody would try
// who has an old cookie, an old code, or is quick.
import test from 'node:test';
import assert from 'node:assert/strict';
const { DAY, MINUTE, PASS, browser, clock, close, counted, db, hashing, later, player, rowOf, log } = await import('./stand.mjs');
test.after(close);

test('joining, and everything about the account that the page may know', async () => {
  const ada = browser();
  assert.equal((await ada.get('/me')).data.player, null);
  const a = await ada.join(' Ada.Lovelace ', { name: '  Ada   L ', figure: 'kwame' });
  assert.equal(a.http, 201);
  assert.deepEqual(a.data.player, { id: 'ada.lovelace', name: 'Ada L', figure: 'kwame', createdAt: new Date(clock.now).toISOString() });
  assert.match(a.data.code, /^([2-9A-HJKMNP-Z]{4}-){4}[2-9A-HJKMNP-Z]{4}$/);
  assert.match(ada.set, /^sid_player=[\w-]{43}; Max-Age=15552000; Path=\/api; HttpOnly; SameSite=Strict$/);
  assert.equal(a.headers.get('cache-control'), 'no-store');
  assert.deepEqual((await ada.get('/me')).data, { player: a.data.player });
  assert.doesNotMatch(a.text, /hash|salt|quiet/i);
});

test('what an ID, a name, a figure and a password may be', async () => {
  const all = { id: ['ab', '1abc', '_abc', 'a'.repeat(21), 'a b c', 'añez', 'ａnna', 'a/b/c', 'abc\n', '', null, 5, ['abc'], { a: 1 }], name: ['', '   ', 'x'.repeat(41), null, 7, '\u200b'], figure: ['nobody', null, 5], password: ['1234567', 'x'.repeat(129), '12345678', 'Password1', 'aaaaaaaaaa', 'otherid1', 'Ada Miller', null, 12345678, ['quiet otters'], undefined] };
  for (const [field, values] of Object.entries(all)) for (const value of values) {
    if (field === 'id' && value === 'abc\n') continue;     // the end of a line is taken off like a space
    const a = await browser().join('otherid1', { name: 'Ada Miller', [field]: value });
    assert.deepEqual([a.http, a.code, a.field, a.error], [400, 'VALIDATION', field, { code: 'VALIDATION', field }], `${field} ${JSON.stringify(value)}: ${a.text}`);
  }
  assert.equal(rowOf('otherid1'), undefined);
  for (const password of ['пароль с пробелом', '🦦🐟🦦🐟🌊🌊🦦🦦', 'x y z ä ö ü'.repeat(11).slice(0, 128)]) {
    const p = await player({ password });
    assert.equal((await browser().login(p.id, password)).http, 200);
  }
  const typed = await player({ password: 'caf\u00e9 and more' });
  assert.equal((await browser().login(typed.id, 'cafe\u0301 and more')).http, 200, 'the same letter, typed another way');
});

test('a hundred people want the same ID at the same moment, and one gets it', async () => {
  const all = await Promise.all(Array.from({ length: 100 }, () => browser().join('wanted')));
  assert.equal(all.filter((a) => a.http === 201).length, 1);
  assert.deepEqual([...new Set(all.map((a) => a.code).filter(Boolean))].filter((c) => !['TAKEN', 'BUSY'].includes(c)), []);
  assert.ok(all.some((a) => a.code === 'TAKEN'));
  assert.equal((await browser().join('WANTED')).code, 'TAKEN');
  const { totals, real } = counted();
  assert.deepEqual(totals, real);
});

test('logging in: capitals don\'t matter, and one sentence for every kind of wrong', async () => {
  const ada = await player();
  assert.equal((await browser().login(ada.id.toUpperCase())).data.player.id, ada.id);
  const answers = [];
  for (const [id, password] of [[ada.id, 'not this one'], ['nobody.here', PASS], ['!!', PASS], [undefined, undefined], [{ $ne: '' }, ['x']], [ada.id, 'x'.repeat(1500)], [ada.id, { length: 9 }], ['__proto__', PASS]]) {
    const b = browser(), a = await b.login(id, password);
    answers.push(JSON.stringify([a.http, a.code, a.message, a.field]));
    assert.equal(b.cookie, null);
  }
  assert.deepEqual([...new Set(answers)], [JSON.stringify([401, 'WRONG', 'This ID and this password don\'t belong together.', 'password'])]);
});

// A hash is all that takes long in a login. So they are counted, and what each costs: the time
// itself says more about the computer than about the server.
test('an ID that somebody has and one that nobody has take the same: one hash, of the same cost', async () => {
  const ada = await player(), one = { N: 32768, r: 8, p: 3, salt: 16, length: 32 };
  const taken = async (ask) => { const from = hashing.all.length, { http } = await ask(browser()); return [http, hashing.all.slice(from).map(({ maxmem, ...cost }) => cost)]; };
  // Every kind of ID that somebody might try, and each several times: one that is only slower now and then would tell it too.
  for (let i = 0; i < 6; i++) {
    for (const id of [ada.id, ada.id.toUpperCase(), 'nobody.here', `nobody${i}`, 'a', 'x'.repeat(40), '', undefined, 7, 'не то']) {
      assert.deepEqual(await taken((b) => b.login(id, `not this one ${i}`)), [401, [one]], `${id}, try ${i}`);
    }
    later(16 * MINUTE);
  }
  // 1,500 letters are more than a password may have and still fit into a request. 5,000 don't, and that is said before anybody is looked for.
  for (const password of ['', null, 7, 'x'.repeat(1500)]) for (const id of [ada.id, 'nobody.here']) assert.deepEqual(await taken((b) => b.login(id, password)), [401, [one]], `${id}, ${String(password).slice(0, 9)}`);
  for (const id of [ada.id, 'nobody.here']) assert.deepEqual(await taken((b) => b.login(id, 'x'.repeat(5000))), [413, []], id);
  assert.deepEqual(await taken((b) => b.login(ada.id)), [200, [one]], 'the right one takes no longer');
  // A wrong code takes none, for whomever.
  for (const id of [ada.id, 'nobody.here']) assert.deepEqual(await taken((b) => b.post('/recover', { id, code: 'ABCD-EFGH-JKMN-PQRS-TUVW', password: 'calm otters float' })), [401, []]);
});

test('a second tab that still asks with the old cookie doesn\'t wipe the new one', async () => {
  const ada = await player(), old = ada.cookie;
  assert.equal((await ada.post('/password', { old: PASS, password: 'calm otters float' })).http, 200);
  // Both answers come to the same browser, this one later.
  for (const [method, path] of [['GET', '/me'], ['GET', '/saves'], ['PUT', '/saves'], ['PATCH', '/me'], ['GET', '/export'], ['POST', '/code']]) {
    const a = await ada.ask(method, `/player${path}`, method === 'GET' ? undefined : {}, { cookie: old });
    assert.deepEqual([a.http, ada.set], [path === '/me' && method === 'GET' ? 200 : 401, null], `${method} ${path}`);
  }
  assert.equal(await ada.who(), ada.id);
  await ada.ask('POST', '/player/logout', {}, { cookie: old }); assert.match(ada.set, /Max-Age=0/, 'only logging out clears it');
});

test('the answer to a join got lost: the same person comes in with what they typed, and gets a restore code', async () => {
  const typed = { id: 'lost.answer', name: 'Ada', password: PASS };
  assert.equal((await browser().post('/join', typed)).http, 201);     // nobody has read this
  const ada = browser(), again = await ada.post('/join', typed);
  assert.deepEqual([again.http, again.code, again.field], [409, 'TAKEN', 'id']);
  assert.equal((await ada.login(typed.id)).http, 200);
  const { data: { code } } = await ada.post('/code', { password: PASS }); assert.match(code, /^([2-9A-Z]{4}-){4}[2-9A-Z]{4}$/);
  assert.equal((await browser().post('/recover', { id: typed.id, code, password: 'calm otters float' })).http, 200);
  assert.deepEqual([(await browser().login('player1', 'not theirs')).code], ['WRONG'], 'and with an ID of somebody else the same steps lead nowhere');
});

test('whoever joins, logs in or restores in a browser that is logged in ends the login it had', async () => {
  const ada = await player(), eve = await player();
  const still = (cookie) => browser({ cookie }).who();
  for (const into of [(b) => b.join('second.one'), (b) => b.login(eve.id), (b) => b.post('/recover', { id: eve.id, code: eve.code, password: 'calm otters float' })]) {
    const b = browser(); await b.login(ada.id); const old = b.cookie;
    assert.equal(await still(old), ada.id);
    assert.ok((await into(b)).data.player); assert.notEqual(b.cookie, old);
    assert.equal(await still(old), null); assert.notEqual(await b.who(), ada.id);
  }
  assert.equal(await ada.who(), ada.id, 'the other browsers of that account stay');
  const b = browser(); await b.login(ada.id); await b.join('second.one'); await b.post('/recover', { id: eve.id, code: 'AAAA', password: 'calm otters float' });
  assert.equal(await b.who(), ada.id, 'and one that didn\'t work ends nothing');
});

test('a cookie that was copied is worth nothing after logging out', async () => {
  const ada = await player(), copied = ada.cookie;
  assert.equal((await ada.post('/logout')).http, 200);
  assert.equal(ada.cookie, null);
  const thief = browser({ cookie: copied });
  assert.equal(await thief.who(), null);
  assert.equal(thief.set, null);
  for (const [method, path] of [['GET', '/saves'], ['GET', '/results'], ['GET', '/export'], ['PATCH', '/me'], ['DELETE', '/me'], ['PUT', '/saves'], ['PUT', '/results'], ['POST', '/password'], ['POST', '/code']]) {
    const a = await thief.ask(method, `/player${path}`, method === 'GET' ? undefined : {}, { cookie: copied });
    assert.deepEqual([a.http, a.code], [401, 'LOGGED_OUT'], `${method} ${path}`);
  }
  assert.equal((await ada.post('/logout')).http, 200, 'twice is fine');
});

test('cookies that were made up', async () => {
  const ada = await player();
  for (const cookie of ['x', 'A'.repeat(43), ada.cookie.slice(0, 42), `${ada.cookie}A`, `${ada.cookie} `, '%00'.repeat(20), '../../etc']) assert.equal(await browser({ cookie }).who(), cookie === `${ada.cookie} ` ? ada.id : null, cookie);
  const two = await browser().get('/me', { headers: { cookie: `sid_player=${'B'.repeat(43)}; sid_player=${ada.cookie}` } });
  assert.equal(two.data.player, null, 'the first one counts');
  assert.ok(!db.prepare('SELECT hex(tokenHash) AS t FROM player_sessions').all().some(({ t }) => t.toLowerCase().includes(Buffer.from(ada.cookie, 'base64url').toString('hex'))), 'the table holds no key that would open anything');
});

test('a new password ends every other login, the old password and the old cookie', async () => {
  const ada = await player(), phone = browser(), old = ada.cookie;
  await phone.login(ada.id);
  assert.equal((await ada.post('/password', { old: 'not this one', password: 'calm otters float' })).field, 'old');
  assert.equal((await ada.post('/password', { old: PASS, password: 'short' })).field, 'password');
  assert.equal((await ada.post('/password', { old: PASS, password: ada.id })).field, 'password');
  assert.equal(await phone.who(), ada.id);
  assert.equal((await ada.post('/password', { old: PASS, password: 'calm otters float' })).http, 200);
  assert.notEqual(ada.cookie, old);
  assert.equal(await ada.who(), ada.id);
  assert.deepEqual([await phone.who(), await browser({ cookie: old }).who()], [null, null]);
  assert.equal((await browser().login(ada.id)).http, 401);
  assert.equal((await browser().login(ada.id, 'calm otters float')).http, 200);
});

test('the restore code: a new password, a new code, and every login ends', async () => {
  const ada = await player(), phone = browser(), thief = browser();
  assert.equal((await thief.post('/recover', { id: ada.id, code: 'ABCD-EFGH-JKMN-PQRS-TUVW', password: 'mine now, all of it' })).code, 'WRONG');
  assert.equal((await thief.post('/recover', { id: 'nobody.here', code: ada.code, password: 'mine now, all of it' })).code, 'WRONG');
  const a = await phone.post('/recover', { id: ada.id.toUpperCase(), code: ` ${ada.code.toLowerCase().replaceAll('-', ' ')} `, password: 'calm otters float' });
  assert.equal(a.http, 200); assert.notEqual(a.data.code, ada.code);
  assert.deepEqual([await phone.who(), await ada.who()], [ada.id, null]);
  assert.equal((await browser().post('/recover', { id: ada.id, code: ada.code, password: 'third otters rest' })).code, 'WRONG', 'a code works once');
  assert.equal((await browser().login(ada.id)).http, 401);
  assert.equal((await browser().post('/recover', { id: ada.id, code: a.data.code, password: 'third otters rest' })).http, 200);
});

test('one code used twice at the same moment works once', async () => {
  const ada = await player();
  const both = await Promise.all(['calm otters float', 'third otters rest'].map((password) => browser().post('/recover', { id: ada.id, code: ada.code, password })));
  assert.deepEqual(both.map((a) => a.http).sort(), [200, 401]);
});

test('a new restore code needs the password, and ends the old code', async () => {
  const ada = await player();
  assert.deepEqual((({ http, code, field }) => [http, code, field])(await ada.post('/code', { password: 'not this one' })), [401, 'WRONG', 'password']);
  const a = await ada.post('/code', { password: PASS });
  assert.equal(a.http, 200); assert.deepEqual(Object.keys(a.data), ['code']); assert.notEqual(a.data.code, ada.code);
  assert.equal((await browser().post('/recover', { id: ada.id, code: ada.code, password: 'calm otters float' })).code, 'WRONG');
  assert.equal(await ada.who(), ada.id, 'nobody is logged out by it');
  assert.equal((await browser().post('/recover', { id: ada.id, code: a.data.code, password: 'calm otters float' })).http, 200);
});

// Checking a password takes a while, and what was true before may be over by then.
const meanwhile = async (slow, quick) => {
  let go; const reached = new Promise((r) => { hashing.before = () => { hashing.before = null; r(); return new Promise((done) => { go = done; }); }; });
  const first = slow(); await reached; const second = await quick(); go();
  return [await first, second];
};
test('somebody logs in with the old password while it is being changed', async () => {
  const ada = await player(), thief = browser();
  const [late, change] = await meanwhile(() => thief.login(ada.id), () => ada.post('/password', { old: PASS, password: 'calm otters float' }));
  assert.deepEqual([change.http, late.http, await thief.who()], [200, 401, null]);
});
test('the old password can\'t delete, change or make a code while it is being changed', async () => {
  for (const [method, path, body] of [['DELETE', '/me', { password: PASS }], ['POST', '/password', { old: PASS, password: 'mine now, all of it' }], ['POST', '/code', { password: PASS }]]) {
    const ada = await player(), phone = browser(); await phone.login(ada.id);
    const [late, change] = await meanwhile(() => phone.ask(method, `/player${path}`, body), () => ada.post('/password', { old: PASS, password: 'calm otters float' }));
    assert.equal(change.http, 200); assert.ok([401, 409].includes(late.http), late.text);
    assert.equal(await ada.who(), ada.id);
    assert.equal((await browser().login(ada.id, 'calm otters float')).http, 200, path);
  }
});
test('an account is deleted while somebody logs in to it, and another one gets its ID', async () => {
  const ada = await player(), phone = browser();
  const [late, gone] = await meanwhile(() => phone.login(ada.id), async () => { const a = await ada.ask('DELETE', '/player/me', { password: PASS }); await browser().join(ada.id, { password: 'somebody else here' }); return a; });
  assert.deepEqual([gone.http, late.http, await phone.who()], [200, 401, null]);
});

test('ten browsers are logged in, and the eleventh ends the one not used for longest', async () => {
  const ada = await player(), all = [ada];
  for (let i = 0; i < 9; i++) { later(1000); const b = browser(); await b.login(ada.id); all.push(b); }
  later(DAY);
  assert.equal(await ada.who(), ada.id);
  const eleventh = browser(); await eleventh.login(ada.id);
  assert.equal(await all[1].who(), null);
  for (const b of [ada, ...all.slice(2), eleventh]) assert.equal(await b.who(), ada.id);
});

test('logging in again in the same browser doesn\'t leave the old login behind', async () => {
  const ada = await player(), old = ada.cookie, eve = await player();
  const a = await ada.login(eve.id);
  assert.equal(a.data.player.id, eve.id);
  assert.equal(await browser({ cookie: old }).who(), null);
});

test('a login lasts 180 days from the last visit', async () => {
  const ada = await player();
  await ada.who(); assert.equal(ada.set, null, 'the cookie is not sent again on the same day');
  later(179 * DAY);
  assert.equal(await ada.who(), ada.id); assert.match(ada.set, /Max-Age=15552000/);
  later(179 * DAY); assert.equal(await ada.who(), ada.id);
  later(181 * DAY); assert.equal(await ada.who(), null);
});

test('a new name and a new figure, and nothing else can be changed that way', async () => {
  const ada = await player(), before = rowOf(ada.id);
  const a = await ada.ask('PATCH', '/player/me', { name: 'Grace', figure: 'kwame', id: 'boss', handle: 'boss', seconds: 9e9, createdAt: '1999' });
  assert.deepEqual([a.data.player.id, a.data.player.name, a.data.player.figure, a.data.player.createdAt], [ada.id, 'Grace', 'kwame', before.createdAt]);
  assert.equal((await ada.ask('PATCH', '/player/me', { figure: '' })).data.player.name, 'Grace');
  assert.equal((await ada.ask('PATCH', '/player/me', { name: null })).code, 'VALIDATION');
  assert.equal(rowOf(ada.id).seconds, 0);
});

test('deleting needs the password, and takes everything of this one and nothing of another', async () => {
  const ada = await player(), eve = await player();
  for (const p of [ada, eve]) { await p.put('/saves', { changes: [{ key: 'golf-best', value: `of ${p.id}`, rev: 0 }] }); await p.put('/results', { results: [{ game: 'golf', kind: 'strokes', value: 40, seconds: 60 }] }); }
  const { id } = rowOf(ada.id);
  assert.equal((await ada.ask('DELETE', '/player/me', { password: 'not this one' })).field, 'password');
  assert.equal((await ada.ask('DELETE', '/player/me', {})).code, 'WRONG');
  assert.equal((await ada.ask('DELETE', '/player/me', { password: PASS })).http, 200);
  assert.equal(ada.cookie, null);
  const left = Object.fromEntries(['secrets', 'sessions', 'saves', 'results'].map((t) => [t, db.prepare(`SELECT COUNT(*) AS n FROM player_${t} WHERE playerId = ?`).get(id).n]));
  assert.deepEqual(left, { secrets: 0, sessions: 0, saves: 0, results: 0 });
  assert.equal((await eve.get('/saves')).data.saves['golf-best'].value, `of ${eve.id}`);
  const next = browser(); await next.join(ada.id);
  assert.ok(rowOf(ada.id).id > id, 'a number is never used again');
  assert.deepEqual((await next.get('/saves')).data.saves, {});
  const { totals, real, wrong } = counted(); assert.deepEqual(totals, real); assert.deepEqual(wrong, []);
});

test('the file to take along holds everything, and no hash', async () => {
  const ada = await player();
  await ada.put('/saves', { changes: [{ key: 'golf-best', value: '41', rev: 0 }] });
  const a = await ada.get('/export'), file = JSON.parse(a.text);
  assert.match(a.headers.get('content-disposition'), /attachment/);
  assert.deepEqual(Object.keys(file), ['madeAt', 'player', 'loggedIn', 'saves', 'results', 'likes', 'machineLearning', 'algorithms']);
  assert.equal(file.player.id, ada.id); assert.deepEqual(file.saves, { 'golf-best': { value: '41', rev: clock.now, changedAt: new Date(clock.now).toISOString() } }); assert.equal(file.loggedIn.length, 1);
  assert.doesNotMatch(a.text, /hash|salt|scrypt/i);
});

test('one player never reaches another, whatever they put into a request', async () => {
  const ada = await player(), eve = await player();
  await ada.put('/saves', { changes: [{ key: 'golf-best', value: 'secret of ada', rev: 0 }] });
  const other = rowOf(ada.id).id;
  for (const more of [`?id=${ada.id}&playerId=${other}`, `?player=${other}`]) for (const path of ['/me', '/saves', '/results', '/export']) assert.ok(!(await eve.get(path + more)).text.includes('secret of ada'));
  await eve.put('/saves', { id: ada.id, playerId: other, changes: [{ key: 'golf-best', value: 'of eve', rev: 0, playerId: other, id: other }] });
  await eve.put('/results', { playerId: other, results: [{ game: 'golf', kind: 'strokes', value: 1, seconds: 1, playerId: other, at: 'x' }] });
  await eve.ask('PATCH', '/player/me', { id: ada.id, playerId: other, name: 'Eve was here' });
  assert.equal((await ada.get('/saves')).data.saves['golf-best'].value, 'secret of ada');
  assert.deepEqual((await ada.get('/results')).data.results, []);
  assert.equal(rowOf(ada.id).name, 'Ada');
});

test('no password, code, key or ID stands in the log', async () => {
  const ada = await player({ name: 'Rarename', password: 'a rare password' });
  await ada.post('/password', { old: 'a rare password', password: 'another rare one' });
  await browser().login(ada.id, 'a rare guess'); await ada.ask('PUT', '/player/saves', undefined, { raw: '{"rare broken' });
  await ada.post('/recover', { id: ada.id, code: ada.code, password: 'a third rare one' });
  const token = ada.cookie; await ada.ask('DELETE', '/player/me', { password: 'a third rare one' });
  const text = log.join('\n'); assert.ok(text.length > 50);
  for (const word of ['rare', 'Rarename', ada.code, token, `${ada.id}`, 'sid_player=']) assert.ok(!text.toLowerCase().includes(word.toLowerCase()), `${word} is in the log`);
});
