// Going back to a copy, step by step as services/dbCopies/index.js says it.
import { contents, newFolder, same } from './stand.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../../', import.meta.url));

test('the database is ruined, and a copy takes its place: the same tables, counts and contents', async () => {
  const F = newFolder('back', 6);
  // The server's own tables, with rows that a person would miss, some of them only in the write-ahead log.
  const sql = `const { db } = await import(${JSON.stringify(new URL('../../app.js', import.meta.url).href)}).then(() => import(${JSON.stringify(new URL('../../services/aiVideo/db.js', import.meta.url).href)}));`;
  const run = (code) => { const r = spawnSync(process.execPath, ['--input-type=module', '-e', `${sql}${code}; process.exit(0);`], { cwd: F.cwd, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test', CRONS: 'off' } }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim().split('\n').pop(); };
  run('');
  const live = F.open();
  live.exec("INSERT INTO chat_conversations (chatId, title, createdAt, updatedAt) VALUES ('c1', 'Räume & 猫', '2026-12-30', '2026-12-30'); INSERT INTO chat_messages (chatId, role, content, createdAt) VALUES ('c1', 'user', 'hello', '2026-12-30'); PRAGMA user_version = 7");
  const { copy } = await F.copy().ended, good = contents(F.db);
  assert.ok(good.objects.length > 100 && good.counts.chat_messages === 1 && good.counts.much === 24);
  live.exec("DELETE FROM chat_messages; INSERT INTO a (x) VALUES ('after the copy')");        // the mistake
  // Somebody with an account from after the copy runs a program. The next new account gets that number again.
  const judge = (code) => run(`const judge = await import(${JSON.stringify(new URL('../../services/judge/store.js', import.meta.url).href)}); ${code}; console.log(judge.countOf('a:1')); judge.closeTables()`);
  assert.equal(judge("judge.add({ id: judge.newId(), owner: 'a:1', ip: 'x', kind: 'run', lang: 'js', version: '24', slug: 's', same: 'h', guess: 100, queuedAt: Date.now() }, { code: 'x' })"), '1');
  assert.ok(fs.statSync(`${F.db}-wal`).size > 0);

  // 1. All processes that have it open are stopped. Killed, so that a -wal and a -shm stay behind, which is the worst case.
  const wal = ['-wal', '-shm'].map((end) => fs.readFileSync(F.db + end)); live.close();
  ['-wal', '-shm'].forEach((end, i) => fs.writeFileSync(F.db + end, wal[i]));
  const fd = fs.openSync(F.db, 'r+'); fs.writeSync(fd, Buffer.alloc(30_000, 0x5a), 0, 30_000, 0); fs.closeSync(fd);        // and the damage
  // 2. All three files aside.
  const data = path.dirname(F.db), aside = path.join(data, 'set-aside'); fs.mkdirSync(aside);
  for (const n of ['sid.db', 'sid.db-wal', 'sid.db-shm']) if (fs.existsSync(path.join(data, n))) fs.renameSync(path.join(data, n), path.join(aside, n));
  assert.equal(fs.readdirSync(aside).length, 3);
  const programs = path.join(data, 'judge'), ofJudge = fs.readdirSync(programs).filter((n) => n.startsWith('judge.db'));
  assert.ok(ofJudge.includes('judge.db')); for (const n of ofJudge) fs.renameSync(path.join(programs, n), path.join(aside, n));
  // 3. The copy under the name of the database, and nothing beside it.
  fs.copyFileSync(F.file(copy.name), F.db);
  assert.deepEqual(fs.readdirSync(data).filter((n) => n.startsWith('sid.db')), ['sid.db']);
  same(contents(F.db), good);

  // 4. The server starts on it. It changes nothing in it and writes as before.
  assert.equal(run("console.log(JSON.stringify([db.pragma('journal_mode', { simple: true }), db.pragma('integrity_check', { simple: true }), db.pragma('foreign_key_check').length]))"), '["wal","ok",0]');
  same(contents(F.db), good);
  run("db.exec(\"INSERT INTO chat_messages (chatId, role, content, createdAt) VALUES ('c1', 'user', 'it goes on', '2026-12-31')\")");
  assert.equal(contents(F.db).counts.chat_messages, 2);
  assert.equal(judge(''), '0', 'nobody finds the programs of somebody else');
  assert.ok(fs.existsSync(F.file(copy.name)), 'the copy is still there');
  assert.ok((await F.copy().ended).copy, 'and the next one can be made');
});

test('every process of the server is named in the steps, and the file that goes along', () => {
  const steps = fs.readFileSync(path.join(app, 'services/dbCopies/index.js'), 'utf8'), pm2 = fs.readFileSync(path.join(app, 'ecosystem.config.cjs'), 'utf8');
  const names = [...pm2.matchAll(/^\s+name:\s+'([\w-]+)'/gm)].map((m) => m[1]);
  assert.ok(names.length >= 3);
  for (const way of ['stop', 'restart']) assert.match(steps, new RegExp(`pm2 ${way} ${names.join(' ')}\\s`));
  assert.match(steps, /mv judge\/judge\.db\* set-aside\//);
});
