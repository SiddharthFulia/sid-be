// The tables of the accounts: they come into an older database without touching
// anything in it, no question reads a whole table, a server that can't make them
// runs on without them, and the rows that are deleted are overwritten in the files as
// well. What can stay there all the same is in db/schema/player.md.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const root = fileURLToPath(new URL('../../', import.meta.url));
const mod = (file) => JSON.stringify(pathToFileURL(path.join(root, file)).href);
const OURS = /^player_/;

/** Runs a piece of the server in a folder of its own and gives back what it prints last. */
function run(folder, code, env = {}) {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: folder, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test', CRONS: 'off', ...env } });
  assert.equal(status, 0, stderr);
  return stdout.trim().split('\n').pop();
}
const newFolder = (name) => { fs.mkdirSync(`${name}/data`, { recursive: true }); return path.resolve(name); };
const open = (folder) => new Database(path.join(folder, 'data/sid.db'));
const look = (folder) => {
  const db = open(folder);
  const objects = db.prepare('SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name').all();
  const rows = Object.fromEntries(objects.filter((o) => o.type === 'table' && !/_fts/.test(o.name)).map(({ name }) => [name, JSON.stringify(db.prepare(`SELECT * FROM "${name}"`).all())]));
  const version = db.pragma('schema_version', { simple: true });
  db.close();
  return { objects, rows, version };
};
const others = ({ objects, rows }) => ({ objects: objects.filter((o) => !OURS.test(o.tbl_name) && o.name !== 'sqlite_sequence'), rows: Object.fromEntries(Object.entries(rows).filter(([name]) => !OURS.test(name) && name !== 'sqlite_sequence')) });

test('an older database keeps every table and every row, and a second start changes nothing', () => {
  const old = newFolder('old');
  // Everything the server makes, without the accounts, and rows in it.
  run(old, ['aiVideo/db.js', 'swarm/runs.js', 'chess/puzzleStore.js', 'toolbox/schema.js', 'editor/schema.js', 'games/boardStore.js', 'lab/copies.js'].map((f) => `await import(${mod(`services/${f}`)});`).join('') + `(await import(${mod('services/rooms/tables.js')})).playTables((await import(${mod('services/aiVideo/db.js')})).db);`);
  const db = open(old); db.pragma('foreign_keys = OFF');
  const filled = [];
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%\\_fts%' ESCAPE '\\'").all()) {
    const columns = db.prepare(`PRAGMA table_info("${name}")`).all().filter((c) => c.notnull || c.pk);
    try {
      for (const n of [1, 2]) db.prepare(`INSERT INTO "${name}" (${columns.map((c) => `"${c.name}"`)}) VALUES (${columns.map(() => '?')})`).run(columns.map((c) => (/INT|REAL|NUM/i.test(c.type) ? n : `old ${n}`)));
      filled.push(name);
    } catch { /* a table with rules of its own stays empty */ }
  }
  db.close();
  assert.ok(filled.length > 25, `only ${filled.length} tables could be filled`);

  const before = look(old);
  assert.ok(!before.objects.some((o) => OURS.test(o.name)));
  const copy = newFolder('copy');
  fs.copyFileSync(path.join(old, 'data/sid.db'), path.join(copy, 'data/sid.db'));
  const start = `await import(${mod('services/player/owner.js')}); console.log('up');`;
  assert.equal(run(copy, start), 'up');
  const after = look(copy);
  assert.deepEqual(others(after), others(before));
  assert.deepEqual(after.objects.filter((o) => OURS.test(o.tbl_name) && o.sql).map((o) => o.name).sort(), ['idx_player_accounts_bare', 'idx_player_accounts_seen', 'idx_player_accounts_time', 'idx_player_accounts_unused', 'idx_player_sessions_end', 'idx_player_sessions_player', 'player_accounts', 'player_days', 'player_results', 'player_saves', 'player_secrets', 'player_sessions', 'player_totals']);
  run(copy, start);
  assert.deepEqual(look(copy), after);
});

test('no column can hold a mail address, a number of a telephone or an address of the network', () => {
  const db = open(path.resolve('copy'));
  const columns = db.prepare("SELECT m.name AS t, c.name AS c FROM sqlite_master m, pragma_table_info(m.name) c WHERE m.name LIKE 'player\\_%' ESCAPE '\\' AND m.type = 'table'").all();
  db.close();
  assert.deepEqual([...new Set(columns.filter((x) => x.t === 'player_accounts' || x.t === 'player_sessions').map((x) => x.c))].sort(), ['bare', 'bytes', 'createdAt', 'expiresAt', 'figure', 'games', 'handle', 'id', 'name', 'playedDay', 'playedToday', 'playerId', 'results', 'seconds', 'seenAt', 'tokenHash', 'updatedAt']);
});

test('when the tables cannot be made, the server starts and only the accounts are off', () => {
  const broken = newFolder('broken');
  run(broken, `await import(${mod('services/aiVideo/db.js')});`);
  const db = open(broken); db.exec('CREATE VIEW player_saves AS SELECT 1 AS id'); db.close();
  const said = run(broken, `
    const { default: app } = await import(${mod('app.js')});
    const { signVaultToken } = await import(${mod('services/auth/vault.js')});
    const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
    const headers = { origin: 'http://localhost:3170', 'content-type': 'application/json', 'x-player': '1', authorization: 'Bearer ' + signVaultToken() };
    const ask = async (method, p, body) => { const res = await fetch('http://127.0.0.1:' + server.address().port + '/api' + p, { method, headers, body: body && JSON.stringify(body) }); const b = await res.json(); return [res.status, b.message]; };
    const out = [
      await ask('GET', '/player/me'), await ask('POST', '/player/join', { id: 'adaada', name: 'Ada', password: 'quiet otters swim' }), await ask('POST', '/player/login', { id: 'adaada', password: 'quiet otters swim' }), await ask('POST', '/player/logout', {}),
      await ask('GET', '/admin/players'), await ask('GET', '/admin/players/summary'), await ask('GET', '/admin/players/1'), await ask('DELETE', '/admin/players/1'),
      (await ask('GET', '/games/scores'))[0], (await ask('GET', '/health'))[0], (await ask('GET', '/admin/db/tables'))[0],
    ];
    process.stdout.write('\\n' + JSON.stringify(out) + '\\n', () => process.exit(0));`, { VAULT_PASSWORD: 'a test password', VAULT_JWT_SECRET: 'a test session secret' });
  const off = [503, 'Accounts are not available right now. You can play as a guest.'], owner = [503, 'Accounts are not available right now.'];
  assert.deepEqual(JSON.parse(said), [off, off, off, off, owner, owner, owner, owner, 200, 200, 200]);
});

test('no question and no change reads a whole table', async () => {
  const store = await import('../../services/player/store.js'), owner = await import('../../services/player/owner.js');
  const { db } = await import('../../services/aiVideo/db.js');
  const words = new Proxy({}, { get: () => 1, has: () => true, ownKeys: () => [] });
  const plans = {};
  for (const [name, sql] of [...Object.entries({ ...store.SQL, ...store.CHANGES }), ...Object.entries(owner.SQL).map(([n, s]) => [`owner ${n}`, s])]) {
    const named = Object.fromEntries([...new Set([...sql.matchAll(/@(\w+)/g)].map((m) => m[1]))].map((k) => [k, words[k]]));
    const args = Object.keys(named).length ? [named] : Array(sql.split('?').length - 1).fill(1);
    plans[name] = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...args).map((r) => r.detail);
    // The many: and new: lists walk down the accounts by their id, a page and no more.
    assert.ok(!plans[name].some((step) => /^SCAN (?!CONSTANT|\(subquery)/.test(step)), `${name}: ${plans[name].join(' | ')}`);
  }
  assert.ok(Object.keys(plans).length > 45);
  assert.match(plans.unused[0], /^SEARCH a USING INDEX idx_player_accounts_unused \(createdAt<\?\)$/); assert.ok(!plans.unused.some((s) => /TEMP B-TREE/.test(s)));
  assert.match(plans['owner all:seen'][0], /idx_player_accounts_seen/); assert.match(plans['owner all:time'][0], /idx_player_accounts_time/);
  for (const sort of ['new', 'seen', 'time']) assert.ok(!plans[`owner all:${sort}`].concat(plans[`owner many:${sort}`]).some((s) => /TEMP B-TREE/.test(s)), sort);
  assert.match(plans['owner countHandles'][0], /COVERING INDEX/); assert.match(plans['owner countNames'][0], /COVERING INDEX/);
});

test('what was deleted is not in the files any more, also when somebody was just reading', async () => {
  const store = await import('../../services/player/store.js');
  const { bare } = await import('../../services/rooms/shared/names.js');
  const files = () => ['data/sid.db', 'data/sid.db-wal'].filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f));
  const holds = (word) => files().some((f) => f.includes(word));
  const make = (n) => {
    const words = { handle: `erin.quill${n}`, name: `Erinquill Zed${n}`, save: `markerofsave${n}`.repeat(700), level: `levelmark${n}` };
    const account = store.addAccount({ handle: words.handle, name: words.name, bare: bare(words.name), figure: '' }, { passHash: Buffer.alloc(32, 60 + n), passSalt: Buffer.alloc(16, 70 + n), passCost: 'scrypt:2:8:1', codeHash: Buffer.alloc(32, 80 + n) }, Buffer.alloc(32, 90 + n), null, Date.now());
    store.putSaves(account.id, [{ key: 'golf-best', value: 'a first one', rev: 0 }, { key: 'rope-best', value: words.save, rev: 0 }]);
    store.putResults(account.id, [{ game: 'golf', difficulty: '', level: words.level, kind: 'strokes', value: 4, seconds: 9 }]);
    return { account, marks: [words.handle, words.name, bare(words.name), words.save.slice(0, 60), words.level, ...[60, 70, 80, 90].map((b) => Buffer.alloc(16, b + n))] };
  };
  const one = make(1), two = make(2);
  for (const mark of [...one.marks, ...two.marks]) assert.ok(holds(mark), `${mark} should be there first`);
  assert.equal(store.removeAccount({ id: one.account.id, passHash: Buffer.alloc(32, 61) }), true);
  // A thread writes the log into the file, so that nobody waits for the disk: a moment later it is gone.
  const gone = async (marks) => { for (const end = Date.now() + 20_000; marks.some(holds) && Date.now() < end;) await new Promise((r) => { setTimeout(r, 30); }); return marks.filter(holds); };
  assert.deepEqual(await gone(one.marks), []);
  assert.deepEqual(two.marks.filter((m) => !holds(m)), [], 'the other one is still there');

  const reader = new Database('data/sid.db', { readonly: true }); reader.exec('BEGIN'); reader.prepare('SELECT COUNT(*) FROM player_accounts').get();
  assert.equal(store.removeByOwner(two.account.id), true);
  await new Promise((r) => { setTimeout(r, 3000); });
  assert.ok(two.marks.some(holds), 'the reader still needs the old pages');
  reader.exec('COMMIT'); reader.close();
  assert.deepEqual(await gone(two.marks), []);
});

test('the likes of an account are not in the file any more either, also when many have filled their pages', async () => {
  const store = await import('../../services/player/store.js'), likes = await import('../../services/games/likes.js'), { db } = await import('../../services/aiVideo/db.js');
  const make = (n) => store.addAccount({ handle: `likes.it${n}`, name: 'Ada', bare: 'ada', figure: '' }, { passHash: Buffer.alloc(32, 1), passSalt: Buffer.alloc(16, 2), passCost: 'x', codeHash: Buffer.alloc(32, 3) }, crypto.randomBytes(32), null, Date.now()).id;
  const all = Array.from({ length: 300 }, (_, n) => { const id = make(n); likes.setLike('golf', likes.whoHash({ account: id }), true); return id; });
  // While the thread of helpers/dbLog.js writes the log of the test before this one into the file, the answer is "busy" at once, and not all of it is there.
  const whole = async () => { for (const end = Date.now() + 20_000; db.pragma('wal_checkpoint(TRUNCATE)')[0].busy;) { assert.ok(Date.now() < end, 'the log stays busy'); await new Promise((r) => { setTimeout(r, 30); }); } };
  const there = async (ids) => { await whole(); const file = fs.readFileSync('data/sid.db'); return ids.filter((id) => file.includes(likes.whoHash({ account: id }))).length; };
  assert.equal(await there(all), 300);
  const gone = all.filter((_, n) => n % 3 === 0); for (const id of gone) assert.equal(store.removeByOwner(id), true);
  assert.deepEqual([await there(gone), await there(all)], [0, 200]);
  assert.equal(db.pragma('secure_delete', { simple: true }), 0, 'and everything else is written as before');
});

test('counters that were wrong are mended at the next start', () => {
  const folder = newFolder('counted');
  const make = `const s = await import(${mod('services/player/store.js')}); const b = (n, l = 32) => Buffer.alloc(l, n);`;
  run(folder, `${make} const a = s.addAccount({ handle: 'ada.l', name: 'Ada', bare: 'ada', figure: '' }, { passHash: b(1), passSalt: b(2, 16), passCost: 'x', codeHash: b(3) }, b(4), null, Date.now()); s.putSaves(a.id, [{ key: 'golf-best', value: '12345', rev: 0 }]);`);
  const db = open(folder); db.exec('UPDATE player_totals SET accounts = 7, bytes = 0, results = 99'); db.close();
  run(folder, make);
  const again = open(folder); assert.deepEqual(again.prepare('SELECT accounts, bytes, results FROM player_totals').get(), { accounts: 1, bytes: 5, results: 0 }); again.close();
});
