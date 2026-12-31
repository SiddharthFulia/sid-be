// Settings, Players: only with the vault, in the shapes the page expects, and never
// a hash or what is inside a save.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const { DAY, browser, clock, close, counted, db, later, log, player, rowOf, vault } = await import('./stand.mjs');
test.after(close);
beforeEach(() => { db.prepare('DELETE FROM swarm_rate').run(); });
const owner = browser();
const ask = (path, method = 'GET') => owner.ask(method, `/admin/players${path}`, undefined, vault());
const search = (body) => owner.ask('POST', '/admin/players/search', body, vault());
const all = async (query) => { const out = []; let after = '', pages = 0; do { const a = query.q ? await search({ ...query, after }) : await ask(`?${new URLSearchParams({ ...query, after })}`); assert.equal(a.http, 200, a.text); out.push(...a.data.players); after = a.data.next; pages += 1; } while (after); return { out, pages }; };

test('without the vault nobody sees anything', async () => {
  const ada = await player();
  for (const who of [browser(), ada]) for (const [method, path] of [['GET', ''], ['POST', '/search'], ['GET', '/summary'], ['GET', `/${rowOf(ada.id).id}`], ['DELETE', `/${rowOf(ada.id).id}`]]) for (const headers of [{}, { authorization: 'Bearer x' }, { authorization: `Bearer ${ada.cookie}` }]) {
    const a = await who.ask(method, `/admin/players${path}`, undefined, { headers });
    assert.equal(a.http, 401); assert.ok(!a.text.includes(ada.id));
  }
  assert.equal(await ada.who(), ada.id);
});

test('one player: everything the page shows, and nothing it must not', async () => {
  const ada = browser(); await ada.join('Ada.Long', { name: 'Ada Lovelace', figure: 'kwame' }); const day = new Date(clock.now).toISOString().slice(0, 10);
  await ada.put('/saves', { changes: [{ key: 'golf-best', value: 'my secret best', rev: 0 }] });
  await ada.put('/results', { results: [{ game: 'golf', difficulty: 'Easy', kind: 'strokes', value: 40, seconds: 60 }] });
  const at = new Date(clock.now).toISOString();
  const list = await search({ q: 'ada.l' }), { no } = list.data.players[0], a = await ask(`/${no}`);
  assert.equal(a.headers.get('cache-control'), 'no-store');
  assert.deepEqual(a.data, {
    player: { no, id: 'ada.long', name: 'Ada Lovelace', figure: 'kwame', createdAt: at, seenAt: day, seconds: 60, games: 1, bytes: 14, sessions: 1 },
    results: [{ game: 'golf', difficulty: 'Easy', level: '', kind: 'strokes', best: 40, seconds: 60, plays: 1, bestAt: at }],
    saves: [{ key: 'golf-best', bytes: 14, updatedAt: at }],
  });
  assert.deepEqual(list.data, { players: [{ no: rowOf('ada.long').id, id: 'ada.long', name: 'Ada Lovelace', figure: 'kwame', createdAt: at, seenAt: day, games: 1, results: 1, bytes: 14, seconds: 60 }], next: null, total: 1 });
  // An ID in the address would end up in the log of Nginx, so there it means nobody.
  for (const path of ['/ada.long', '/ADA.long', '/nobody.here', '/%00', '/0', '/999', `/0${no}`, `/${no}.0`, `/%20${no}`, '/9999999999999999999', `/${'x'.repeat(500)}`, '/%27%20OR%201%3D1']) assert.deepEqual([(await ask(path)).http, (await ask(path, 'DELETE')).http], [404, 404], path);
});

test('three orders, page after page, without a gap and without a double', async () => {
  const make = db.prepare(`INSERT INTO player_accounts (handle, name, bare, figure, games, results, bytes, seconds, createdAt, updatedAt, seenAt) VALUES (?, ?, ?, '', 0, 0, 0, ?, ?, ?, ?)`);
  db.transaction(() => { for (let i = 0; i < 175; i++) make.run(`crowd${i}`, `Person ${i % 40}`, `person ${i % 40}`, (i % 7) * 100, '2026-05-01T00:00:00.000Z', '2026-05-01T00:00:00.000Z', `2026-0${1 + (i % 3)}-01`); db.exec('UPDATE player_totals SET accounts = (SELECT COUNT(*) FROM player_accounts)'); })();
  const n = counted().real.accounts;
  for (const [sort, value] of [['new', null], ['seen', 'seenAt'], ['time', 'seconds']]) for (const q of ['', 'crowd1', 'Person', 'PERSON 3']) {
    const { out, pages } = await all({ sort, q }), ids = out.map((p) => p.id);
    assert.equal(new Set(ids).size, ids.length, `${sort} ${q}`);
    if (!q) assert.equal(ids.length, n);
    assert.equal(pages, Math.max(1, Math.ceil(ids.length / 50)));
    if (value) assert.deepEqual(out.map((p) => p[value]), out.map((p) => p[value]).sort((a, b) => (a < b ? 1 : a > b ? -1 : 0)), sort);
    assert.equal((await search({ sort, q })).data.total, ids.length);
  }
  assert.equal((await all({ q: 'crowd1' })).out.length, 1 + 10 + 75);
  assert.deepEqual((await ask('?')).data.players[0].id, 'crowd174', 'the newest first when nothing is asked');
  assert.equal((await search({ q: '%' })).data.total, 0, 'signs of a search are only letters');
  assert.equal((await search({ q: "' OR 1=1 --" })).data.total, 0);
  assert.equal((await ask('?q=crowd1')).data.total, (await ask('')).data.total, 'a name in the address finds nobody: addresses are written into the log');
  for (const q of [['a', 'b'], { x: 1 }, 7, null, true]) assert.equal((await search({ q })).http, 200); assert.equal((await search()).http, 200); assert.equal((await search({ q: 'a', after: { x: 1 } })).http, 400); assert.equal((await search({ q: 'a', sort: ['new'] })).http < 500, true);
  for (const wrong of ['?sort=handle', '?sort=constructor', '?after=x', '?after=1_1_1', '?sort=new&sort=seen', '?after=-1;--_5']) assert.equal((await ask(wrong)).http, 400, wrong);
});

test('when a search fits thousands, the list still comes, only without the number', async () => {
  const make = db.prepare(`INSERT INTO player_accounts (handle, name, bare, figure, createdAt, updatedAt, seenAt, seconds) VALUES (?, 'Mia', 'mia', '', '2026-05-01T00:00:00.000Z', '2026-05-01T00:00:00.000Z', '2026-02-02', ?)`);
  db.transaction(() => { for (let i = 0; i < 7600; i++) make.run(`mia${i}`, i % 50); db.exec('UPDATE player_totals SET accounts = (SELECT COUNT(*) FROM player_accounts)'); })();
  for (const sort of ['new', 'seen', 'time']) {
    const first = await search({ q: 'mia', sort });
    assert.deepEqual([first.data.players.length, first.data.total], [50, null]);
    const { out } = await all({ sort, q: 'mia' }); assert.equal(new Set(out.map((p) => p.id)).size, 7600, sort);
  }
  db.exec("DELETE FROM player_accounts WHERE handle LIKE 'mia%' OR handle LIKE 'crowd%'; UPDATE player_totals SET accounts = (SELECT COUNT(*) FROM player_accounts)");
});

test('how many there are, and who joined on which day', async () => {
  const before = (await ask('/summary')).data;
  assert.equal(before.days.length, 90); assert.equal(before.days.at(-1).day, new Date(clock.now).toISOString().slice(0, 10));
  assert.ok(before.days.every((d, i) => !i || Date.parse(d.day) - Date.parse(before.days[i - 1].day) === DAY));
  later(3 * DAY); const eve = await player(); await eve.put('/saves', { changes: [{ key: 'golf-best', value: '12345', rev: 0 }] });
  const now = (await ask('/summary')).data;
  assert.deepEqual([now.accounts, now.new7, now.seen7], [before.accounts + 1, before.new7 + 1, before.seen7 + 1]);
  assert.deepEqual(now.days.slice(-4).map((d) => d.joined), [before.days.at(-1).joined, 0, 0, 1]);
  assert.deepEqual(now.saves, { bytes: before.saves.bytes + 5, ceiling: 1024 ** 3 });
  later(6 * DAY); assert.equal((await ask('/summary')).data.new7, 1); later(DAY); assert.deepEqual((({ new7, seen7 }) => [new7, seen7])((await ask('/summary')).data), [0, 0]);
});

test('the owner deletes an account: every login of it ends, and nothing of it is left', async () => {
  const ada = await player(), eve = await player(); await ada.put('/saves', { changes: [{ key: 'golf-best', value: '1', rev: 0 }] });
  const { id: no } = rowOf(ada.id);
  assert.deepEqual([(await ask(`/${no}`, 'DELETE')).data, (await ask(`/${no}`)).http, (await ask(`/${no}`, 'DELETE')).http], [{}, 404, 404]);
  assert.equal(await ada.who(), null); assert.equal((await ada.login(ada.id)).code, 'WRONG'); assert.equal(await eve.who(), eve.id);
  const { totals, real, wrong } = counted(); assert.deepEqual(totals, real); assert.deepEqual(wrong, []);
  assert.ok(!log.join('\n').includes(ada.id)); assert.match(log.join('\n'), /an account was deleted by the owner/);
  assert.equal((await browser().join('summary')).http, 201, 'an ID is no address, so this one is free');

});
