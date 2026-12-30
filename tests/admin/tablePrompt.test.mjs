// What the AI outside is told about our tables.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.GROQ_API_KEY = 'test';
const { db } = await import('../../services/aiVideo/db.js');
const { playTables } = await import('../../services/rooms/tables.js');
const { askGroqForSql } = await import('../../services/admin/dbExplorer.js');

test('it reads the columns of the rooms, and no row of them', async (c) => {
  const rooms = playTables(db);
  rooms.saveChar(Buffer.alloc(32, 7), { slot: 0, name: 'Quentin', look: {} });
  rooms.saveMatch({ game: 'chess', options: {}, isOpen: false, startedAt: Date.now(), seconds: 9, winner: 0, note: 'Quentin gave up.', players: [{ seat: 0, name: 'Quentin', bot: 0, place: 1, score: 0 }] });
  db.exec("CREATE TABLE a_sample (word TEXT); INSERT INTO a_sample VALUES ('Pineapple')");
  const sent = [];
  c.mock.method(globalThis, 'fetch', async (_, { body }) => { sent.push(body); return Response.json({ choices: [{ message: { content: '{"sql":"SELECT 1"}' } }] }); });
  await askGroqForSql('Who played?');
  await askGroqForSql('Who played?', { focusTable: 'play_players' });
  assert.equal(sent.length, 2);
  assert.match(sent[0], /Pineapple/, 'the others have one');
  for (const text of sent) { assert.match(text, /play_players/); assert.match(text, /bare/); assert.doesNotMatch(text, /Quentin/); }
});
