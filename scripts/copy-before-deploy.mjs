// npm runs this by itself after `npm install` (postinstall in package.json). On the server that
// is the moment before PM2 starts the new version: its code is there, the version before still
// runs, and no table has changed yet. If the new version makes tables, indexes or columns that
// the database doesn't have, or if there is no good copy from the last day, one is made first.
//
// A deploy never fails because of this, and waits four minutes at most. A copy that takes longer
// is finished in the background: it holds the database as it was when it began.
// What it says stands in the log of the deploy, which others can read: no paths, no words of an error.
// Anywhere else than in the folder PM2 runs the server from, this does nothing.

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const say = (words) => console.log(`[database copy] ${words}`);
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

function wantedHere() {
  if (process.env.COPIES) return process.env.COPIES === 'on';
  const real = (folder) => { try { return fs.realpathSync(folder); } catch { return null; } };
  const { apps } = createRequire(import.meta.url)('../ecosystem.config.cjs');
  return apps.some((app) => real(app.cwd) === real(process.cwd()));
}

/** Runs the copying process. It doesn't end with this one: npm waits for nobody who holds none of its pipes. */
function copy(until) {
  const child = fork(path.join(root, 'workers', 'databaseCopy.js'), ['deploy'], { detached: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true });
  return new Promise((done) => {
    child.once('message', done);
    // It writes down its own errors. These two are for the case that it couldn't.
    child.once('error', () => done({ error: 'failed', silent: true }));
    child.once('close', () => done({ error: 'interrupted', silent: true }));
    setTimeout(done, Math.max(0, until - Date.now()), { late: true });
  });
}

async function main() {
  if (!wantedHere()) return;
  const { DB, freshCopy, nameFor, note } = await import('../services/dbCopies/files.js');
  if (!fs.existsSync(DB)) { say('there is no database yet'); return; }

  let changes = null;
  try {
    const { default: Database } = await import('better-sqlite3');
    const { changesFor } = await import('../services/dbCopies/tables.js');
    const db = new Database(DB, { readonly: true, fileMustExist: true });
    changes = changesFor(db, root);
    db.close();
  } catch (err) { say(`the tables could not be compared (${err.code || err.name}), so a copy is made in any case`); }
  const last = freshCopy();
  if (changes?.length === 0 && last) { say(`not needed: no new tables, and the last good copy is from ${last.at}`); return; }
  if (changes) say(changes.length ? `this version changes ${changes.length}: ${changes.slice(0, 12).join(', ')}` : 'there is no good copy from the last day, or the last try failed');

  const wait = (Number(process.env.COPIES_WAIT_SECONDS) || 240) * 1000, until = Date.now() + wait;
  let said = await copy(until);
  // The version before is at one just now, and PM2 will end it together with that version.
  while (said.busy && Date.now() < until) { await new Promise((r) => { setTimeout(r, 1000); }); said = await copy(until); }
  if (said.silent) note(nameFor(Date.now(), 'deploy'), { error: said.error });
  if (said.copy) say(`good: ${Math.round(said.copy.bytes / 1024 / 1024)} MB, written in ${seconds(said.copy.writeMs)}, checked in ${seconds(said.copy.checkMs)}, ${said.copy.count} copies`);
  else if (said.busy) say('another process has been making one all the time');
  else if (said.late) say(`still being written after ${seconds(wait)}. It goes on by itself, the deploy goes on too`);
  else say(`NOT made: ${said.error}${['no room', 'much smaller', 'too slow'].includes(said.error) ? `, ${said.detail}` : ''}. The copies before it stay, the deploy goes on`);
}

try { await main(); } catch (err) { say(`NOT made: ${err.code || err.name}. The deploy goes on`); }
process.exit(0);
