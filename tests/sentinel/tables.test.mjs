// The table that says which browser made a session: it comes into an older database
// without touching anything in it, the list of a browser reads no whole table, and a
// server that can't make it runs on for the vault.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import jwt from 'jsonwebtoken';
import { startStack } from '../editor/stack.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const store = JSON.stringify(pathToFileURL(path.join(root, 'services/sentinel/store.js')).href);
const run = (folder, code) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', `const S = await import(${store}); ${code}`], { cwd: folder, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test', CRONS: 'off' } });
  assert.equal(status, 0, stderr); return stdout.trim().split('\n').pop();
};
const open = (folder) => new Database(path.join(folder, 'data/sid.db'));
const newFolder = (name) => { fs.mkdirSync(`${name}/data`, { recursive: true }); return path.resolve(name); };
/** Every object and every row that isn't ours. */
const look = (folder) => {
  const db = open(folder); const objects = db.prepare("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE tbl_name <> 'made_by' ORDER BY name").all();
  const rows = Object.fromEntries(objects.filter((o) => o.type === 'table').map(({ name }) => [name, db.prepare(`SELECT * FROM "${name}"`).all()]));
  db.close(); return { objects, rows };
};

test('an older database keeps every table and every row, and what is in it belongs to nobody', () => {
  const old = newFolder('old'); run(old, '');
  const db = open(old); db.exec('DROP TABLE IF EXISTS made_by');
  const session = db.prepare("INSERT INTO sessions (id, mode, vault, status, created_at) VALUES (?, 'upload', 0, 'done', ?)");
  const recording = db.prepare('INSERT INTO recordings (id, session_id, raw_url, created_at) VALUES (?, ?, ?, ?)');
  for (let i = 0; i < 40; i += 1) { const at = new Date(1.79e12 + i * 6e4).toISOString(); session.run(`old-${i}`, at); recording.run(`rec-${i}`, `old-${i}`, `https://files.test/${i}.mp4`, at); }
  db.close();
  const before = look(old); const copy = newFolder('copy'); fs.copyFileSync(path.join(old, 'data/sid.db'), path.join(copy, 'data/sid.db'));

  const lists = 'console.log(JSON.stringify([S.listRecordings({}).total, S.listRecordings({ maker: "h".repeat(64) }).total, S.madeSession("old-1", "h".repeat(64))]))';
  for (let start = 0; start < 2; start += 1) { assert.equal(run(copy, lists), '[40,0,false]'); assert.deepEqual(look(copy), before); }
  // One made now is that browser's, and the old ones stay where they were.
  assert.equal(run(copy, 'const s = S.createSession({ mode: "upload", maker: "h".repeat(64) }); S.insertRecording({ sessionId: s.id }); console.log(JSON.stringify([S.listRecordings({}).total, S.listRecordings({ maker: "h".repeat(64) }).total, S.listRecordings({ maker: null }).total]))'), '[41,1,0]');
  const now = look(copy).rows; assert.deepEqual([now.sessions.filter((r) => r.id.startsWith('old-')), now.recordings.filter((r) => r.id.startsWith('rec-'))], [before.rows.sessions, before.rows.recordings]);
});

test('the list of a browser reads no whole table', async () => {
  const { db } = await import('../../services/aiVideo/db.js'); const { listRecordings } = await import('../../services/sentinel/store.js');
  const asked = []; const prepare = db.prepare; db.prepare = (sql) => { asked.push(sql); return prepare.call(db, sql); };
  try { listRecordings({ maker: 'h'.repeat(64) }); } finally { delete db.prepare; }
  assert.equal(asked.length, 2);
  for (const sql of asked) {
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...Array(sql.split('?').length - 1).fill(1)).map((r) => r.detail);
    assert.ok(plan.some((step) => /idx_made_by_key/.test(step)), plan.join('\n')); assert.deepEqual(plan.filter((step) => /^SCAN/.test(step)), []);
  }
});

test('if the table can\'t be made the server starts: the vault sees and does everything, a visitor uploads as before and lists nothing', async () => {
  const S = await startStack({ worker: false, preload: [new URL('./table-in-the-way.mjs', import.meta.url).href] });
  try {
    const ask = async (method, url, headers, body) => { const res = await fetch(`${S.root}/api/sentinel${url}`, { method, headers: { 'content-type': 'application/json', ...headers }, body: body && JSON.stringify(body) }); return { http: res.status, ...await res.json() }; };
    const me = { 'x-client-key': 'k'.repeat(48) }; const vault = { authorization: `Bearer ${jwt.sign({ scope: 'vault' }, 'test-secret')}` };
    const mine = await ask('POST', '/sessions', me, { mode: 'upload' }); assert.equal((await ask('POST', `/sessions/${mine.sessionId}/stop`, me, {})).ok, true);
    assert.equal((await ask('DELETE', `/sessions/${mine.sessionId}`, me)).code, 'NOT_YOURS');
    assert.deepEqual(await ask('GET', '/recordings', me), { http: 200, items: [], total: 0, limit: 20, offset: 0, scope: 'mine' });
    const { sessionId } = await ask('POST', '/sessions', { ...me, ...vault }, { mode: 'upload' });
    assert.equal((await ask('POST', `/sessions/${sessionId}/stop`, me, {})).code, 'NOT_YOURS');
    assert.deepEqual([(await ask('GET', '/recordings', vault)).scope, (await ask('DELETE', `/sessions/${sessionId}`, vault)).ok], ['all', true]);
    assert.equal(S.api.log.match(/made_by could not be made/g)?.length, 1);        // said once, not with every request
  } finally { await S.close(); }
});
