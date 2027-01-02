// The jobs of the settings: what was done to the server, line by line. scripts/care.sh writes
// data/care/<id>.jsonl while it works, and a job the API does itself writes the same with openJob().
//
//   first line    { at, step: 'start', say, kind, ids, by: 'script' | 'api' }
//   others        { at, step, say, bytes?, ok?, died?, … }      died: the words for a job that breaks off after this line
//   last line     { at, end: 'done' | 'failed', freedBytes, code, say, used? }      used: nothing went, or not all, because it is in use
//
// After a restart the lines { step: 'affected' | 'item' | 'settled' } come from the programs themselves
// (services/care/restart.js). From the line 'after' on the job has let go of the lock and only waits
// for them, twelve minutes at most. What one of them still writes behind the end doesn't count.
//
// The number of a line is its place in the file, from 1. Lines that are no JSON (cut off on a full
// disk) don't count. A job without a last line is at work, or it died: a job of the script while it
// holds the lock, one of the API while this process has it open. A number of a process is never believed.

import crypto from 'crypto';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import logger from '../../helpers/logger.js';
import { ask } from './script.js';

export const ID = /^\d{8}T\d{9}Z-[a-z-]{2,20}-[0-9a-f]{8}$/;
const KEEP = 50, AFTER_MS = 12 * 60_000, DIED = 'It broke off without a word about how. What stands above was done.';
const folder = () => path.join(process.cwd(), 'data', 'care');
const fileOf = (id) => path.join(folder(), `${id}.jsonl`);
const mine = new Map();                                    // id -> { lines, open }, jobs of this process

const parse = (text) => {
  const lines = text.split('\n').slice(0, -1).flatMap((l) => { try { const line = JSON.parse(l); return line && typeof line === 'object' ? [line] : []; } catch { return []; } });
  const end = lines.findIndex((l) => l.end);
  return end < 0 ? lines : lines.slice(0, end + 1);
};
const timeOf = (id) => id.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(\d{3})Z.*$/, '$1-$2-$3T$4:$5:$6.$7Z');
const kindOf = (id) => id.slice(20, -9);

/** The lines of a job, or null when there is none. */
export async function linesOf(id) {
  if (!ID.test(id)) return null;
  if (mine.has(id)) return mine.get(id).lines;
  try { return parse(await fsp.readFile(fileOf(id), 'utf8')); } catch (err) { if (err.code === 'ENOENT') return null; throw err; }
}

/** What holds the lock: { id }, with id null for a deploy of GitHub, or null. */
let asking = null;
export const atWork = () => { asking ??= ask(['state', 'busy'], { timeout: 15_000 }).then((s) => s.busy).finally(() => { asking = null; }); return asking; };

const ended = (lines) => (lines.at(-1)?.end ? lines.at(-1) : null);
async function isAlive(id, lines) {
  if (lines[0]?.by === 'api') return !!mine.get(id)?.open;
  if ((await atWork())?.id === id) return true;
  const after = lines.findLast((l) => l.step === 'after');
  return !!after && Date.now() - Date.parse(after.at) < AFTER_MS;
}
/** The last line, also for a job that never wrote one, or null while it is at work. Gives the lines anew. */
export async function look(id) {
  let lines = await linesOf(id);
  // On a full disk a job may be at work before its file can be made.
  if (!lines && ID.test(id) && (await atWork())?.id === id) lines = [];
  if (!lines || ended(lines)) return { lines, last: lines && ended(lines) };
  if (await isAlive(id, lines)) return { lines, last: null };
  lines = await linesOf(id);                               // it may have ended between the two looks
  if (!lines) return { lines, last: null };
  return { lines, last: ended(lines) ?? { at: lines.at(-1)?.at ?? timeOf(id), end: 'failed', freedBytes: null, code: 'DIED', say: lines.findLast((l) => typeof l.died === 'string')?.died ?? DIED, missing: true } };
}

/** A job as the page gets it. */
const shown = (id, lines, last) => {
  const { ids = [], do: verb, mode, kind = kindOf(id) } = lines[0] ?? {};
  const said = last ?? lines.findLast((l) => l.say);
  return { id, kind, ids, ...(verb && { do: verb }), ...(mode && { mode }), startedAt: lines[0]?.at ?? timeOf(id), endedAt: last?.at ?? null, end: last?.end ?? null, freedBytes: last?.freedBytes ?? null, code: last?.code ?? null, say: said?.say ?? '', ...(last?.used && { used: true }) };
};
export async function jobOf(id) {
  const { lines, last } = await look(id);
  return lines && shown(id, lines, last);
}

/** The folder, and a megabyte set aside for the day the disk is full: see `care_folder` in care.sh. */
export async function prepare() {
  const room = path.join(folder(), 'room');
  await fsp.mkdir(folder(), { recursive: true, mode: 0o700 });
  await fsp.appendFile(path.join(folder(), 'lock'), '', { mode: 0o600 });
  if ((await fsp.stat(room).catch(() => null))?.size !== 1_048_576) await fsp.writeFile(room, Buffer.alloc(1_048_576), { mode: 0o600 });
}

/** A word for a job of the script that is at work: 'written', the list of what is at work is there, or 'force', wait no longer. */
export const tellScript = (word, id) => fsp.writeFile(path.join(folder(), `${word}.${id}`), '', { mode: 0o600 });
/** The job that waits right now until what is at work has ended, and can still be forced. */
export const waiting = async () => { try { return JSON.parse(await fsp.readFile(path.join(folder(), 'restart.json'), 'utf8')).job; } catch { return null; } };

async function ids() {
  let names = [];
  try { names = await fsp.readdir(folder()); } catch (err) { if (err.code !== 'ENOENT') throw err; }
  return [...new Set([...names.filter((n) => n.endsWith('.jsonl')).map((n) => n.slice(0, -6)).filter((n) => ID.test(n)), ...mine.keys()])].sort();
}
/** The last ones, newest first. */
export async function listJobs() {
  const all = (await ids()).slice(-KEEP).reverse();
  return (await Promise.all(all.map(jobOf))).filter(Boolean);
}

// ── Jobs the API does itself ────────────────────────────────────

/**
 * A job no script runs, in the same list and the same stream. It takes no lock: what it does and
 * what the script does must not touch each other. Gives { job, line(), end() }, which never throw.
 */
export function openJob({ kind, ids: of = [], do: verb, mode, say }) {
  const at = new Date().toISOString();
  const id = `${at.replace(/[-:.]/g, '')}-${kind}-${crypto.randomBytes(4).toString('hex')}`;
  if (!ID.test(id)) throw new Error('not a kind of job');
  const here = { lines: [], open: true };
  mine.set(id, here);
  const write = (line) => {
    here.lines.push(line);
    try {
      fs.mkdirSync(folder(), { recursive: true, mode: 0o700 });
      fs.appendFileSync(fileOf(id), `${JSON.stringify(line)}\n`, { mode: 0o600 });
    } catch (err) { logger.warn(`[care] a line of a job could not be written: ${err.code}`); }
  };
  write({ at, step: 'start', say, kind, ids: of, ...(verb && { do: verb }), ...(mode && { mode }), by: 'api' });
  prune().catch(() => {});
  return {
    job: shown(id, here.lines, null),
    line: ({ step, say: words, ...more }) => { if (here.open) write({ at: new Date().toISOString(), step, say: words, ...more }); },
    end: (how, { code = null, say: words = '', freedBytes = null } = {}) => {
      if (!here.open) return;
      write({ at: new Date().toISOString(), end: how, freedBytes, code, say: words });
      here.open = false;
    },
  };
}
async function prune() {
  for (const id of (await ids()).slice(0, -KEEP)) {
    if (!mine.get(id)?.open) { mine.delete(id); await fsp.rm(fileOf(id), { force: true }); }      // eslint-disable-line no-await-in-loop
  }
}

// ── The stream of a job ─────────────────────────────────────────

let tell = () => {};
/** Who wants to hear that a job has ended before its last line goes out: f(id, first line). */
export const beforeTheEnd = (f) => { tell = f; };

const LOOK_MS = 400, QUIET_MS = 5000, BEAT_MS = 15_000, MOST = 12;
const streams = new Set();
let closed = false;
/** At the end of the process: open streams would keep server.close() waiting. */
export function closeStreams() { closed = true; for (const end of [...streams]) end(); }

/**
 * Sends every line after the number `after` and then what comes, until the last one. Each line is a
 * frame `id: n` + `data: { n, … }`. False when there is no such job or too many are listening.
 */
export async function follow(id, after, res) {
  if (streams.size >= MOST) return 'many';
  const first = await look(id);
  if (!first.lines) return 'none';
  let sent = after, timer = null, beat = null, quietSince = Date.now(), size = -1;
  const over = () => { if (!streams.delete(over)) return; clearTimeout(timer); clearInterval(beat); res.end(); };
  streams.add(over);
  res.once('close', over);
  res.on('error', over);
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write(': hello\n\n');
  beat = setInterval(() => res.write(': still here\n\n'), BEAT_MS);
  beat.unref();
  const frame = (n, { missing: _, died: __, ...line }) => res.write(`id: ${n}\ndata: ${JSON.stringify({ n, ...line })}\n\n`);
  const send = ({ lines, last }) => {
    if (last && !first.last) tell(id, lines[0] ?? {});
    for (let n = sent + 1; n <= lines.length; n++) { frame(n, lines[n - 1]); sent = n; quietSince = Date.now(); }
    if (last?.missing) frame(lines.length + 1, last);
    else if (last && after >= lines.length) frame(lines.length, last);      // it was read to its end before: the end again
    if (last) over();
  };
  const sizeNow = async () => { if (mine.has(id)) return mine.get(id).lines.length; try { return (await fsp.stat(fileOf(id))).size; } catch { return -1; } };
  const go = async () => {
    try {
      const now = await sizeNow();
      if (now < 0 && !fs.existsSync(folder())) { over(); return; }            // nothing will ever come out of it any more
      const quiet = Date.now() - quietSince > QUIET_MS;
      if (now !== size || quiet) {
        size = now;
        const lines = (await linesOf(id)) ?? [];
        // Only a job that has been quiet for a while is asked whether it still lives.
        if (!ended(lines) && !quiet) send({ lines, last: null }); else {
          quietSince = Date.now();
          const seen = await look(id);
          if (!seen.lines) { over(); return; }
          send(seen);
        }
      }
    } catch (err) { logger.warn(`[care] the stream of a job: ${err.message}`); }
    if (streams.has(over)) { timer = setTimeout(go, LOOK_MS); timer.unref(); }
  };
  send(first);
  if (closed) over();                                      // it came while the process ends
  if (streams.has(over)) await go();
  return 'sent';
}
