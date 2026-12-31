// What the AI outside is told about our tables: their columns, and a row only of the
// few that say nothing about any person. A new table is never on that list by itself.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { GROQ_API_KEY: 'test', NODE_ENV: 'test', CRONS: 'off', ROOMS: 'off', VAULT_PASSWORD: 'a test password', VAULT_JWT_SECRET: 'a test session secret' });
const { default: app } = await import('../../app.js');     // with it come the tables of every part of the server
const { db } = await import('../../services/aiVideo/db.js');
const { playTables } = await import('../../services/rooms/tables.js');
const { askGroqForSql, browseTable, listTables, runSelect, vetSql } = await import('../../services/admin/dbExplorer.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
playTables(db);
db.exec('CREATE TABLE a_new_one (word TEXT)');

const MAY = ['chess_puzzles', 'city_places', 'lab_copies'];
const HIDDEN = ['player_secrets', 'player_sessions'];
const real = globalThis.fetch;
const sent = []; let reply = '{"sql":"SELECT 1"}';
globalThis.fetch = async (url, options) => { if (String(url).startsWith('http://127.0.0.1')) return real(url, options); sent.push(options.body); return Response.json({ choices: [{ message: { content: reply } }] }); };
test.after(() => setTimeout(() => process.exit(), 100).unref());

const names = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%\\_fts%' ESCAPE '\\'").pluck().all();

test('it reads a row of three tables, and of no other', async () => {
  db.pragma('foreign_keys = OFF'); db.pragma('ignore_check_constraints = ON');
  const filled = [];
  for (const name of names) {
    const columns = db.prepare(`PRAGMA table_info("${name}")`).all(), text = columns.filter((c) => /TEXT|BLOB|^$/i.test(c.type));
    const values = columns.map((c) => (text.includes(c) ? `Pine-${name}` : 1));
    try { db.prepare(`INSERT OR REPLACE INTO "${name}" VALUES (${columns.map(() => '?')})`).run(values); if (text.length) filled.push(name); } catch { /* a table with rules of its own */ }
  }
  for (const name of ['a_new_one', 'player_accounts', 'player_saves', 'player_results', 'play_players', 'play_characters', 'chat_messages', 'swarm_memories', 'toolbox_work', 'qr_saves', 'scoreboard_lines', ...MAY]) assert.ok(filled.includes(name), name);
  assert.ok(filled.length > 50, `only ${filled.length}`);

  await askGroqForSql('Who played?');
  for (const name of names) await askGroqForSql('Who played?', { focusTable: name });
  assert.equal(sent.length, names.length + 1);
  const seen = new Set(sent.flatMap((body) => [...body.matchAll(/Pine-(\w+)/g)].map((m) => m[1])));
  assert.deepEqual([...seen].sort(), MAY);
  for (const name of names.filter((n) => !HIDDEN.includes(n))) assert.ok(sent[0].includes(`TABLE ${name} (`), `the columns of ${name}`);
  for (const body of sent) assert.doesNotMatch(body, /player_secrets|player_sessions|passHash|codeHash|tokenHash/);
});

test('the hashes of players don\'t exist for the database view', async () => {
  for (const name of HIDDEN) {
    assert.ok(names.includes(name), 'they are there');
    assert.ok(!listTables({ force: true }).some((t) => t.name === name));
    for (const spelled of [name, name.toUpperCase(), `"${name}"`, `main.${name}`]) assert.throws(() => browseTable(spelled), { status: 404 });
    for (const sql of [`SELECT * FROM ${name}`, `select * from ${name.toUpperCase()}`, `SELECT hex(x) FROM "${name}"`, `SELECT * FROM [${name}]`, `SELECT * FROM \`${name}\``, `SELECT * FROM main.${name}`, `SELECT * FROM '${name}'`, `WITH t(a, b) AS (SELECT * FROM ${name}) SELECT a FROM t`, `SELECT (SELECT 1 FROM ${name}) FROM jobs`, `SELECT 1 UNION ALL SELECT 2 FROM\n${name[0].toUpperCase()}${name.slice(1)}`]) {
      const { ok, reason } = vetSql(sql);
      assert.deepEqual([ok, reason], [false, 'The logins of players can\'t be looked at here.'], sql);
      assert.throws(() => runSelect(sql), { status: 403 }, sql);
    }
  }
  // No other way to the same bytes: a table is only read when its name is written, and these two are not in this SQLite.
  for (const name of ['sqlite_dbpage', 'sqlite_stat4']) assert.throws(() => runSelect(`SELECT * FROM ${name}`), /no such table/);
  assert.equal(vetSql('SELECT name FROM player_accounts').ok, true, 'the rest stays as it was');
  assert.equal(runSelect('SELECT COUNT(*) AS n FROM player_accounts').rows[0].n, 1);
});

test('the millions of results are not counted each time, they have a counter', () => {
  db.exec('UPDATE player_totals SET results = 1234567, accounts = 45678');
  const count = Object.fromEntries(listTables({ force: true }).map((t) => [t.name, t.rowCount]));
  assert.deepEqual([count.player_results, count.player_accounts, count.player_saves], [1234567, 45678, 1]);
  assert.equal(browseTable('player_results').total, 1234567);
});

test('a table of more than 100,000 rows is only sorted along an index, and only its first rows are shown', () => {
  db.exec(`CREATE TABLE long_one (note TEXT, b INTEGER, a INTEGER, plain TEXT, word TEXT, some INTEGER, half INTEGER, PRIMARY KEY (a, b)) WITHOUT ROWID;
    CREATE INDEX long_plain ON long_one(plain, note); CREATE INDEX long_word ON long_one(word COLLATE NOCASE); CREATE INDEX long_some ON long_one(some) WHERE some > 5; CREATE INDEX long_half ON long_one(half / 2);
    CREATE TABLE short_one AS SELECT 1 AS a, 'x' AS note;`);
  const fill = (from, to) => db.prepare(`WITH RECURSIVE n(i) AS (SELECT ${from} UNION ALL SELECT i + 1 FROM n WHERE i < ${to}) INSERT INTO long_one SELECT 'n', i, i / 10, i % 7, 'w', i, i FROM n`).run();
  fill(1, 100_000); listTables({ force: true });
  assert.deepEqual(browseTable('long_one', { orderBy: 'note' }).sortable, ['note', 'b', 'a', 'plain', 'word', 'some', 'half'], 'exactly 100,000 is as before');
  fill(100_001, 100_001);
  const { sortable, reach, total, rows } = browseTable('long_one');
  assert.deepEqual([sortable, reach, total], [['a', 'plain'], 100_000, 100_001]);
  assert.equal(rows[0].b, 100_001, 'usually the highest first, along the primary key');
  for (const orderBy of ['a', 'plain']) for (const order of ['asc', 'desc']) assert.equal(browseTable('long_one', { orderBy, order }).rows.length, 50);
  for (const orderBy of ['note', 'b', 'word', 'some', 'half']) assert.throws(() => browseTable('long_one', { orderBy }), { status: 400, message: `This table is too long to be sorted by ${orderBy}. It can be sorted by a, plain.`, data: { sortable, reach } });
  assert.equal(browseTable('long_one', { offset: 99_950 }).rows.length, 50);
  assert.throws(() => browseTable('long_one', { offset: 99_951 }), { status: 400, message: 'Only the first 100,000 rows of this table can be looked at. Sort it the other way round for the last ones.' });
  const { sortable: all, reach: far } = browseTable('short_one', { orderBy: 'note' }); assert.deepEqual([all, far], [['a', 'note'], 1]);
});

test('the progress of the players can be a gigabyte in a few thousand rows, so nothing reads it from end to end', async (t) => {
  const { sortable, reach, total } = browseTable('player_saves', { orderBy: 'playerId' });
  assert.deepEqual([sortable, reach], [['playerId'], total]);
  for (const orderBy of ['updatedAt', 'rev', 'value']) assert.throws(() => browseTable('player_saves', { orderBy }), { status: 400 });
  // The overview for the owner's assistant asks each table for its last change.
  const asked = [], prepare = db.prepare; db.prepare = function (sql) { asked.push(sql); return prepare.call(this, sql); }; 
  const { PATH } = process.env; process.env.PATH = '';     // it would also look for the running programs of this computer
  t.after(() => { delete db.prepare; process.env.PATH = PATH; });
  const { buildSystemContext } = await import('../../services/agents/tools/systemContext.js');
  const { tables: { tables } } = await buildSystemContext();
  assert.ok(asked.some((sql) => /MAX\(.*player_accounts/.test(sql)), 'others are asked');
  assert.deepEqual(asked.filter((sql) => sql.includes('player_saves')), []);
  const saves = tables.find((one) => one.name === 'player_saves'); assert.deepEqual([saves.rowCount, saves.lastActivity], [total, null]);
});

test('over HTTP too, and when the model itself asks for them', async () => {
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const ask = async (method, path, body) => { const res = await fetch(`http://127.0.0.1:${server.address().port}/api/admin/db${path}`, { method, headers: { authorization: `Bearer ${signVaultToken()}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); return { http: res.status, text: await res.text() }; };
  reply = '{"sql":"SELECT hex(passHash) AS h FROM player_secrets","explanation":"x"}';
  const all = [await ask('GET', '/tables?refresh=1'), await ask('GET', '/tables/player_secrets'), await ask('POST', '/query', { sql: 'SELECT hex(tokenHash) FROM Player_Sessions' }), await ask('POST', '/ask', { question: 'Which passwords are there?' })];
  assert.deepEqual(all.map((a) => a.http), [200, 404, 400, 400]);
  assert.match(all[3].text, /Generated SQL was rejected/); for (const a of all) assert.ok(!a.text.includes(Buffer.from('Pine-player').toString('hex').toUpperCase()), a.text);
  assert.doesNotMatch(all[0].text, /player_secrets|player_sessions/);
  const long = await ask('GET', '/tables/long_one?orderBy=note'); assert.equal(long.http, 400);
  assert.deepEqual(JSON.parse(long.text), { status: false, message: 'This table is too long to be sorted by note. It can be sorted by a, plain.', data: { sortable: ['a', 'plain'], reach: 100_000 } });
  server.closeAllConnections(); server.close();
});
