// Which browser a row belongs to is shown nowhere: not in the table explorer, not
// in a query typed there, and not in what the model is told about the database.
import '../ownFolder.mjs';
process.env.GROQ_API_KEY = 'nobody';
import test from 'node:test';
import assert from 'node:assert/strict';

const { ownerHash } = await import('../../services/auth/clientKey.js');
const { createGame } = await import('../../services/chess/gameStore.js');
const { createMatch, joinMatch } = await import('../../services/chess/matchStore.js');
const { createPuzzleUser } = await import('../../services/chess/puzzleStore.js');
const { createJob } = await import('../../services/ytdl/store.js');
const { HIDDEN_COLUMNS } = await import('../../services/admin/dbContextConstants.js');
const { askGroqForSql, vetSql } = await import('../../services/admin/dbExplorer.js');
const { browseTable, listTables, runSelect } = await import('../../services/admin/dbTables.js');   // what the thread does

const hash = ownerHash('chess', 'a-key-of-some-browser-0001');
createGame({ name: 'A game' }, hash);
joinMatch(createMatch({ whiteOwnerHash: hash }).id, 'Friend', hash);
createJob({ url: 'https://youtu.be/dQw4w9WgXcQ', format: 'mp3', quality: '192', ownerHash: hash });
createPuzzleUser('Anna', hash);
const TABLES = ['chess_games', 'chess_matches', 'chess_puzzle_users', 'yt_jobs'];
const clean = (value, where) => { const text = JSON.stringify(value); for (const secret of [hash, ...HIDDEN_COLUMNS]) assert.ok(!text.includes(secret), `${where}: ${secret}`); };

test('the hidden columns exist', () => {
  assert.equal(hash.length, 64);
  assert.deepEqual([...HIDDEN_COLUMNS].sort(), ['blackOwnerHash', 'ownerHash', 'whiteOwnerHash']);
});

test('the explorer', () => {
  clean(listTables({ force: true }), 'the tables');
  for (const table of TABLES) {
    const page = browseTable(table);
    assert.equal(page.rows.length, 1);
    clean(page, table);
  }
  for (const column of HIDDEN_COLUMNS) assert.throws(() => browseTable('chess_games', { orderBy: column }), /Unknown orderBy column/);
});

test('a query', () => {
  for (const table of TABLES) {
    clean(runSelect(vetSql(`SELECT * FROM ${table}`).sql), table);
    clean(runSelect(vetSql(`SELECT * FROM ${table} WHERE 1 = 0`).sql), `${table}, empty`);
  }
  for (const sql of ['SELECT ownerHash FROM chess_games', 'SELECT substr("OwnerHash", 1, 64) AS x FROM chess_games', 'SELECT id FROM chess_matches ORDER BY whiteownerhash']) {
    assert.deepEqual(vetSql(sql), { ok: false, reason: 'Which browser a row belongs to is not shown here.' });
  }
  assert.equal(vetSql('SELECT name FROM chess_games').ok, true);
});

test('what the model is told', async (t) => {
  const told = [];
  t.mock.method(globalThis, 'fetch', async (_url, { body }) => { told.push(body); return Response.json({ choices: [{ message: { content: '{"sql":"SELECT 1","explanation":"x"}' } }] }); });
  for (const focusTable of [null, ...TABLES]) await askGroqForSql('How many games?', { focusTable });
  assert.equal(told.length, 5);
  // The table with its columns, and no row of it: only the few tables in SAMPLED show one.
  assert.ok(told[0].includes('chess_games') && told[0].includes('moveCount'));
  assert.ok(!told.join().includes('A game') && !told.join().includes('Anna'));
  clean(told, 'the prompt');
});
