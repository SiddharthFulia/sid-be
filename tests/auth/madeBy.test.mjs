// The table that says which browser made what: a hash for each lane, no key, an order
// that never fails over it, and an older database that keeps everything it has.

import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';

process.env.GPU_WORKER_TOKEN = 'test-worker';
const M = await import('../../services/auth/madeBy.js');
const { db } = await import('../../services/aiVideo/db.js');

const key = 'a1'.repeat(24);
const by = (headers = {}, query = {}, more = {}) => ({ headers, query, ...more });
const me = by({ 'x-client-key': key });

test('what a browser made is its own, in this lane only, and nobody else\'s', () => {
  M.noteMaker(me, 'image', 'img-1');
  assert.deepEqual([M.isMine(me, 'image', 'img-1'), M.isMine(me, 'mesh', 'img-1'), M.isMine(me, 'image', 'img-2')], [true, false, false]);
  for (const other of [by(), by({ 'x-client-key': 'b2'.repeat(24) }), by({ 'x-client-key': 'short' }), by({}, { k: key }), by({ 'x-client-key': [key] })]) assert.equal(M.isMine(other, 'image', 'img-1'), false);
  M.noteMaker(by({ 'x-client-key': 'b2'.repeat(24) }), 'image', 'img-1');   // the first one stays
  assert.equal(M.isMine(me, 'image', 'img-1'), true);
  M.forgetMaker('image', 'img-1'); assert.equal(M.isMine(me, 'image', 'img-1'), false);
});

test('a link may carry the key, where the lane says so', () => {
  assert.equal(M.browserOf(by({}, { k: key }), 'sentinel'), null);
  assert.equal(M.browserOf(by({}, { k: key }), 'sentinel', { link: true }), M.browserOf(me, 'sentinel'));
  assert.notEqual(M.browserOf(me, 'sentinel'), M.browserOf(me, 'image'));
});

test('the owner and the PC see all of it, whoever made it', () => {
  M.noteMaker(me, 'room', 'r-1');
  const PC = by({ authorization: 'Bearer test-worker' });
  assert.deepEqual([me, PC, by({}, {}, { vault: true }), by(), by({ authorization: 'Bearer other' })].map((req) => M.seesAll(req, 'room', 'r-1')), [true, true, true, false, false]);
  assert.equal(M.seesAll(PC, 'room', 'made before'), true); assert.equal(M.seesAll(me, 'room', 'made before'), false);
});

test('without a key nothing is written, and the key itself never is', () => {
  const count = db.prepare('SELECT COUNT(*) FROM made_by').pluck(); const before = count.get();
  for (const req of [by(), by({ 'x-client-key': 'short' })]) M.noteMaker(req, 'image', 'img-3');
  assert.equal(count.get(), before);
  M.noteMaker(me, 'image', 'img-4'); assert.ok(!JSON.stringify(db.prepare('SELECT * FROM made_by').all()).includes(key));
});

test('an order goes through even if its maker can\'t be written down', () => {
  db.exec("CREATE TEMP TRIGGER no_more BEFORE INSERT ON main.made_by BEGIN SELECT RAISE(ABORT, 'database is locked'); END");
  try { M.noteMaker(me, 'image', 'img-5'); } finally { db.exec('DROP TRIGGER no_more'); }
  assert.equal(M.isMine(me, 'image', 'img-5'), false);
});

const root = fileURLToPath(new URL('../../', import.meta.url));
const module = JSON.stringify(pathToFileURL(path.join(root, 'services/auth/madeBy.js')).href);
const start = (folder, code, env = {}) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', `const M = await import(${module}); ${code}`], { cwd: folder, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test', CRONS: 'off', ...env } });
  assert.equal(status, 0, stderr); return stdout + stderr;
};
const newFolder = (name) => { fs.mkdirSync(`${name}/data`, { recursive: true }); return path.resolve(name); };   // inside the test's own folder
const look = (folder) => {
  const file = new Database(path.join(folder, 'data/sid.db'));
  const objects = file.prepare("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE tbl_name <> 'made_by' ORDER BY name").all();
  const rows = Object.fromEntries(objects.filter((o) => o.type === 'table').map(({ name }) => [name, file.prepare(`SELECT * FROM "${name}"`).all()]));
  file.close(); return { objects, rows };
};

test('it comes into an older database without touching a table or a row of it, also a second time', () => {
  const old = newFolder('old'); start(old, '');
  const file = new Database(path.join(old, 'data/sid.db')); file.exec('DROP TABLE IF EXISTS made_by');
  const add = file.prepare("INSERT INTO jobs (videoId, provider, status, prompt, createdAt) VALUES (?, 'local', 'failed', 'an old one', ?)");
  for (let i = 0; i < 40; i += 1) add.run(`old-${i}`, new Date(1.79e12 + i * 6e4).toISOString());
  file.close(); const before = look(old);
  for (let n = 0; n < 2; n += 1) { assert.match(start(old, 'console.log("knows:" + M.knowsMakers())'), /knows:true/); assert.deepEqual(look(old), before); }
});

test('where copies of the database are made, the table waits for a good one, and what is made meanwhile belongs to nobody', () => {
  const dir = newFolder('waiting'); start(dir, ''); const file = new Database(path.join(dir, 'data/sid.db')); file.exec('DROP TABLE made_by'); file.close(); const before = look(dir);
  const said = start(dir, `import { execFileSync } from 'node:child_process';
    const req = ${JSON.stringify(me)}, all = () => [M.knowsMakers(), M.isMine(req, 'image', 'x'), M.isMine(req, 'image', 'y'), M.seesAll({ headers: {}, vault: true }, 'image', 'x')].join();
    M.noteMaker(req, 'image', 'x'); M.forgetMaker('image', 'none'); console.log('waits:' + all());
    execFileSync(process.execPath, [${JSON.stringify(path.join(root, 'scripts/copy-before-deploy.mjs'))}]);
    M.noteMaker(req, 'image', 'y'); console.log('then:' + all());`, { COPIES: 'on' });
  assert.match(said, /waits:false,false,false,true/); assert.match(said, /then:true,false,true,true/); assert.doesNotMatch(said, /could not be made/);
  assert.deepEqual(look(dir), before);
});

test('if it can\'t be made, everything goes on and nothing belongs to anybody', () => {
  const dir = newFolder('in-the-way'); const file = new Database(path.join(dir, 'data/sid.db')); file.exec('CREATE VIEW made_by AS SELECT 1 AS one'); file.close();
  const said = start(dir, `const req = ${JSON.stringify(me)}; M.noteMaker(req, "image", "x"); M.forgetMaker("image", "x"); console.log("knows:" + [M.knowsMakers(), M.isMine(req, "image", "x"), M.makerOf("image", "x")].join())`);
  assert.match(said, /knows:false,false,/); assert.match(said, /made_by could not be made/);
});
