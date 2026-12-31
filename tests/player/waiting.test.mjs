// The tables of the accounts wait for a good copy of the database (services/dbCopies): until
// then accounts are off and say so, nothing is made, and everything else runs as before.
import { newFolder, root, start } from '../dbCopies/stand.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { changesFor } from '../../services/dbCopies/tables.js';
process.env.COPIES = 'on';
const { DAY, HOUR, MINUTE, address, browser, clock, close, db, later, log, vault } = await import('./stand.mjs');
clock.now = Math.round(performance.timeOrigin + performance.now());          // the programs that copy have the real time
test.after(close);

const F = newFolder('.', 0), SENTENCE = 'Accounts are not available right now. You can play as a guest.';
const stamp = (ago) => new Date(clock.now - ago).toISOString().replace(/[:.]/g, '-');
const objects = () => db.prepare('SELECT type, name, sql FROM sqlite_master ORDER BY type, name').all();
const ours = () => objects().map((o) => o.name).filter((name) => /player_(accounts|secrets|sessions|saves|results|totals|days)/.test(name));
const ROUTES = [['GET', '/me'], ['GET', '/counts'], ['GET', '/saves'], ['GET', '/results'], ['GET', '/export'], ['POST', '/join'], ['POST', '/login'], ['POST', '/recover'], ['POST', '/logout'], ['POST', '/password'], ['POST', '/code'], ['POST', '/like'], ['PATCH', '/me'], ['DELETE', '/me'], ['PUT', '/saves'], ['PUT', '/results']];
const before = objects();

/** Accounts say the one sentence, and a guest notices nothing else. */
async function isOff() {
  const me = browser({ key: 'k'.repeat(40), cookie: 'A'.repeat(43) });
  for (const [method, path] of ROUTES) {
    const a = await me.ask(method, `/player${path}`, method === 'GET' ? undefined : { id: 'ada', name: 'Ada', password: 'quiet otters swim' });
    assert.deepEqual([a.http, a.code, a.message, a.data, me.set], [503, 'NOT_AVAILABLE', SENTENCE, null, null], `${method} ${path}`);
  }
  for (const [method, path] of [['GET', ''], ['GET', '/summary'], ['GET', '/1'], ['DELETE', '/1']]) {
    const a = await me.ask(method, `/admin/players${path}`, undefined, vault()); assert.deepEqual([a.http, a.message], [503, 'Accounts are not available right now.'], `${method} ${path}`);
  }
  for (const [on, likes] of [[true, 1], [false, 0]]) { const a = await me.ask('POST', '/games/like', { game: 'golf', on }); assert.deepEqual([a.http, a.data.likes], [200, likes]); }
  for (const path of ['/games/counts', '/games/scores', '/health', '/api-catalog']) assert.equal((await me.ask('GET', path)).http, 200, path);
  assert.equal((await me.ask('GET', '/admin/db/tables', undefined, vault())).http, 200);
  assert.deepEqual(objects(), before); assert.deepEqual(ours(), []);
}

test('without a copy accounts are off, nothing is made, and everything else runs', async () => {
  await isOff();
  assert.ok(!log.some((l) => /tables of the players/i.test(l)), 'waiting is no error');
  assert.ok(changesFor(db, root).includes('table player_accounts'), 'the next deploy makes a copy because of them');
});

test('who asks too often is stopped before the copies are looked for', async () => {
  const me = browser({ from: address() }), said = new Set();
  for (let i = 0; i < 310; i++) said.add((await me.get('/me')).http);
  assert.deepEqual([...said], [503, 429]);
});

test('a copy that is too old, or a good one with a failed try after it, is not enough', async () => {
  F.old(stamp(2 * DAY)); await isOff();
  F.old(stamp(5 * HOUR)); F.note(`sid-${stamp(HOUR)}-deploy`, { error: 'no room' }); await isOff();
  const hook = start(F, 'scripts/copy-before-deploy.mjs', [], { COPIES: 'on', TEST_FREE_BYTES: '1000' }); await hook.ended;
  assert.match(hook.log, /NOT made: no room/); await isOff();
});

test('if making them fails, none is left behind, it is in the log once, and a minute later it is tried again', async () => {
  // The last index can't be made while a table has its name.
  db.exec('CREATE TABLE idx_player_sessions_end (x)');
  clock.now = Math.max(clock.now, Math.round(performance.timeOrigin + performance.now()));
  assert.ok((await start(F, 'workers/databaseCopy.js', ['start']).ended).copy); later(MINUTE);
  for (let i = 0; i < 3; i++) { assert.equal((await browser().get('/me')).message, SENTENCE); later(MINUTE); }
  assert.deepEqual(ours(), ['idx_player_sessions_end']);
  assert.equal(log.filter((l) => /tables of the players could not be made/.test(l)).length, 1);
  assert.equal((await browser().get('/me')).http, 503);
  db.exec('DROP TABLE idx_player_sessions_end');
  assert.equal((await browser().get('/me')).http, 503, 'not with every request'); later(MINUTE);
});

test('with a good copy the next request makes them all, and nothing else changes', async () => {
  const { data, http } = await browser().get('/me');
  assert.deepEqual([http, data], [200, { player: null }]);
  const now = objects();
  assert.deepEqual(before.filter((o) => !now.some((n) => n.name === o.name && n.sql === o.sql)), []);
  assert.deepEqual(now.filter((n) => !before.some((o) => o.name === n.name) && !/^sqlite_/.test(n.name)).map((n) => n.name), ours().filter((name) => !/^sqlite_/.test(name)));
  assert.deepEqual(changesFor(db, root).filter((what) => /player_/.test(what)), []);
  const ada = browser(); assert.equal((await ada.join('ada')).http, 201); assert.equal(await ada.who(), 'ada');
  assert.equal((await browser().ask('GET', '/admin/players/summary', undefined, vault())).data.accounts, 1);
});

test('once they are there they stay, also when a later copy fails and after a new start', async () => {
  const hook = start(F, 'scripts/copy-before-deploy.mjs', [], { COPIES: 'on', TEST_FREE_BYTES: '1000' }); await hook.ended;
  later(3 * DAY); assert.equal((await browser().login('ada')).http, 200);
  const { mayAddTables } = await import('../../services/dbCopies/index.js'); assert.equal(mayAddTables(), false);
  const again = await import(`${new URL('../../services/player/store.js', import.meta.url).href}?again`);
  assert.equal(again.available(), true); assert.equal(again.byHandle('ada').name, 'Ada');
});
