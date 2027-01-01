// How long does the API wait when it writes one small row, while the disk is busy and others write too? Run by hand:
//
//   node tests/load/lock.mjs --root=<folder of a version> [--seconds=40] [--quiet=yes]
//
// It is the API as far as its database goes: services/aiVideo/db.js and, where there is one, the thread of the log. Beside it
// write a second process (as the consumer does) and a third that gives the disk no rest. `--quiet=yes`: a second of work,
// then a second in which nobody is answered, and so on.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ME = fileURLToPath(import.meta.url), given = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const ROOT = path.resolve(given.root ?? '.'), SECONDS = Number(given.seconds ?? 40), own = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
Object.assign(process.env, { NODE_ENV: 'test', CRONS: 'off', ROOMS: 'off', LOG_LEVEL: 'error' });

if (given.part === 'disk') {
  const fd = fs.openSync(path.join(given.folder, 'busy'), 'w'), mb = Buffer.alloc(1024 * 1024, 1);
  for (let i = 0; ; i++) { fs.writeSync(fd, mb, 0, mb.length, (i % 200) * mb.length); fs.fsyncSync(fd); await pause(1); }
}
const folder = given.folder ?? fs.mkdtempSync(path.join(os.tmpdir(), 'lock-'));
fs.mkdirSync(path.join(folder, 'data'), { recursive: true });
process.chdir(folder);
const { db } = await own('services/aiVideo/db.js');
db.exec('CREATE TABLE IF NOT EXISTS lines (id INTEGER PRIMARY KEY, who TEXT, body TEXT)');
const add = db.prepare('INSERT INTO lines (who, body) VALUES (?, ?)');
if (given.part === 'other') for (;;) { add.run('other', 'x'.repeat(4000)); await pause(15); }

const threads = await own('services/database/threads.js').catch(() => null);
const others = ['disk', 'other'].map((part) => spawn(process.execPath, [ME, `--part=${part}`, `--root=${ROOT}`, `--folder=${folder}`], { stdio: 'ignore' }));
threads?.startLog();
await pause(1500);
const took = [], end = Date.now() + SECONDS * 1000;
while (Date.now() < end) {
  if (given.quiet === 'yes' && Math.floor(Date.now() / 1000) % 2) { await pause(20); continue; }
  threads?.answering?.();
  const from = performance.now();
  add.run('api', 'x'.repeat(300));
  took.push(performance.now() - from);
  await pause(2);
}
for (const o of others) o.kill();
took.sort((a, b) => a - b);
const at = (p) => Number(took[Math.floor(took.length * p)].toFixed(2)), over = (ms) => took.filter((t) => t > ms).length;
console.log(JSON.stringify({ root: path.basename(ROOT), quiet: given.quiet ?? 'no', writes: took.length, half: at(0.5), of99: at(0.99), of999: at(0.999), longest: at(1 - 1e-9), over5: over(5), over10: over(10), over20: over(20), logMB: Math.round(fs.statSync('data/sid.db-wal').size / 1048576) }));
process.exit();
