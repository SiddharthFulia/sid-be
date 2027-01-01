// What the settings know about the server, and the way to change something there. scripts/care.sh
// finds it out and does it; the answers are kept for a while, because each look asks PM2 and writes a
// line into the log of sudo.

import fs from 'node:fs/promises';

import logger from '../../helpers/logger.js';
import { diskUsage } from '../admin/diskUsage.js';
import { askRooms } from '../rooms/handover.js';
import { ITEMS, PROGRAMS } from './items.js';
import { atWork, jobOf, look, prepare } from './jobs.js';
import { WHY_NOT, ask, supported } from './script.js';

if (supported()) prepare().catch((err) => logger.warn(`[care] the folder for the jobs: ${err.code}`));

const kept = {};
/** The last answer to a question while it is fresh. Who asks at the same time waits for the same one. */
function keep(name, ms, find) {
  const now = kept[name];
  if (now && (now.pending || Date.now() - now.at < ms)) return now.answer;
  const mine = { at: Date.now(), pending: true };
  mine.answer = find().finally(() => { mine.pending = false; mine.at = Date.now(); });
  mine.answer.catch(() => { if (kept[name] === mine) delete kept[name]; });
  kept[name] = mine;
  return mine.answer;
}
const programs = () => keep('programs', 10_000, () => ask(['state', 'quick']));
const everything = () => keep('everything', 120_000, () => ask(['state']).then((said) => ({ ...said, at: Date.now() })));
/** After a job nothing of it is true any more. */
const forget = () => { found = null; for (const name of Object.keys(kept)) delete kept[name]; };

/** What lies on GitHub. Asked every five minutes at most, and nobody waits long for it. */
let found = null;
const newest = () => Promise.race([
  keep('newest', 300_000, () => ask(['newest'], { timeout: 120_000 }).then((said) => { found = said.newest; return found; })).catch(() => null),
  new Promise((r) => { setTimeout(() => r(found), 2500).unref(); }),
]);

const playing = () => askRooms('rooms').then((now) => now.rooms.reduce((n, r) => n + r.people, 0)).catch(() => null);

/** What would get free: what the script says itself, else what the last measurement found, if nothing was cleaned since. */
const cleaned = new Map();                                 // id -> when
function sizeOf({ id, bytes }) {
  if (bytes !== null) return bytes;
  const found = diskUsage.usage().result;
  if (!found || Date.parse(found.measuredAt) < (cleaned.get(id) ?? 0)) return null;
  return found.care?.[id] ?? null;
}

/** What is free on the disk right now: asked each time, because on a full disk a restart may not come back. */
const disk = () => fs.statfs('.').then(({ bavail, blocks, bsize }) => ({ freeBytes: bavail * bsize, sizeBytes: blocks * bsize })).catch(() => null);

export async function view(open) {
  if (!supported()) {
    return { supported: false, why: WHY_NOT, root: false, disk: await disk(), busy: null, version: null, processes: [], playing: await playing(), bootsByItself: null, items: ITEMS.map(({ id, label }) => ({ id, label, sizeBytes: null, can: false, why: WHY_NOT, command: null })), open };
  }
  const [all, people, busy, latest, room] = await Promise.all([everything(), playing(), busyJob(), newest(), disk()]);
  const now = Date.now() - all.at < 10_000 ? all : await programs();
  const said = new Map(all.items.map((i) => [i.id, i]));
  const items = ITEMS.map(({ id, label, command }) => {
    const { can, why, bytes } = said.get(id);
    return { id, label, sizeBytes: sizeOf({ id, bytes }), can, why, command: command && !all.root && bytes !== 0 ? command : null };
  });
  const processes = PROGRAMS.flatMap((name) => now.processes.filter((p) => p.name === name));
  return { supported: true, why: null, root: all.root, disk: room, busy, version: now.version && { ...now.version, newest: latest }, processes, playing: people, bootsByItself: now.bootsByItself, items, missing: all.missing, open };
}

/** The home folder and its trash, with names: only for who has the second key. */
export const home = () => keep('home', 30_000, () => ask(['home'], { timeout: 110_000 }));

// The deploy of GitHub holds the same lock and writes no job.
const GITHUB = { id: null, kind: 'deploy', ids: [], startedAt: null, endedAt: null, end: null, freedBytes: null, code: null, say: 'GitHub is bringing a new version to the server right now.' };
async function busyJob(busy) {
  const now = busy === undefined ? await atWork() : busy;
  if (!now) return null;
  if (!now.id) return GITHUB;
  const job = await jobOf(now.id);
  return job?.end ? null : job;                            // it has written its end and lets go of the lock any moment
}

/** Starts a job: { job }, { busy: Job } or { refused: words }. */
export async function start({ args }) {
  const came = Date.now();
  let said;
  for (let i = 0; i < 4; i++) {
    said = await ask(['start', ...args], { codes: [0, 64, 75], timeout: 30_000 });      // eslint-disable-line no-await-in-loop
    if (said.refused) return said;
    if (said.job) break;
    if (!said.busy) return { busy: GITHUB };
    // It was at work when this order came, and may have ended since: two presses at once are one job all
    // the same. Only one that had ended before lets go of the lock any moment.
    const job = await jobOf(said.busy);                                                 // eslint-disable-line no-await-in-loop
    if (job && !(Date.parse(job.endedAt) < came)) return { busy: job };
    await new Promise((r) => { setTimeout(r, 300); });                                  // eslint-disable-line no-await-in-loop
  }
  if (!said.job) throw new Error('the lock is held, and nobody says by whom');
  forget();
  watch(said.job, args).catch((err) => logger.warn(`[care] ${err.message}`));
  logger.info(`[care] job ${said.job}`);
  return { job: await jobOf(said.job) };
}
/** At its end everything is looked at anew, and after a cleaning the disk is measured again. */
async function watch(id, [kind, ...ids]) {
  for (;;) {
    await new Promise((r) => { setTimeout(r, 2000).unref(); });      // eslint-disable-line no-await-in-loop
    const { last } = await look(id);                                 // eslint-disable-line no-await-in-loop
    if (last) break;
  }
  forget();
  if (kind !== 'clean' && kind !== 'empty-trash') return;
  for (const i of ids) cleaned.set(i, Date.now());
  diskUsage.measure({ again: true });
}
