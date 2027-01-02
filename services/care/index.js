// What the settings know about the server, and the way to change something there. scripts/care.sh
// finds it out and does it; the answers are kept for a while, because each look asks PM2 and writes a
// line into the log of sudo.

import fs from 'node:fs/promises';

import logger from '../../helpers/logger.js';
import { diskUsage } from '../admin/diskUsage.js';
import { askRooms } from '../rooms/handover.js';
import { advise, adviseHome, changed } from './advice.js';
import { ITEMS, PROGRAMS } from './items.js';
import { ID, atWork, beforeTheEnd, jobOf, look, prepare, tellScript, waiting } from './jobs.js';
import { tools } from './judge.js';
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
/** After a job nothing of it is true any more, and neither is an answer that is still on its way. */
let times = 0;
const forget = () => { times += 1; for (const name of Object.keys(kept)) { delete kept[name]; delete found[name]; } };

/** A question that takes long: asked seldom, and who wants the answer waits 2.5 s for it at most and then gets the last one. */
const found = {};
const stillTrue = (f) => { const then = times; return (said) => { if (then === times) f(said); return said; }; };
const slow = (name, ms) => Promise.race([
  keep(name, ms, () => ask([name], { timeout: 180_000 }).then(stillTrue((said) => { found[name] = said[name]; })).then((said) => said[name])).catch((err) => { logger.warn(`[care] ${err.message}`); return null; }),
  new Promise((r) => { setTimeout(() => r(found[name] ?? null), 2500).unref(); }),
]);
/** What lies on GitHub. */
const newest = () => slow('newest', 300_000);
/** Folders the site can't read, and deleted files that are still open. Null without administrator rights. */
const hidden = () => slow('hidden', 900_000);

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
  const at = new Date().toISOString();
  if (!supported()) {
    return { at, supported: false, why: WHY_NOT, root: false, disk: await disk(), busy: null, version: null, processes: [], rights: 'own', playing: await playing(), bootsByItself: null, items: ITEMS.map(({ id, label }) => ({ id, label, sizeBytes: null, can: false, why: WHY_NOT, command: null, advice: null })), advice: { ids: [], bytes: 0, locked: { ids: [], bytes: 0 }, lookedAt: null, looking: false }, hidden: null, open };
  }
  const [all, people, busy, latest, room, unseen] = await Promise.all([everything(), playing(), busyJob(), newest(), disk(), hidden()]);
  const now = Date.now() - all.at < 10_000 ? all : await programs();
  const said = new Map(all.items.map((i) => [i.id, i]));
  const { items, advice } = advise(ITEMS.map(({ id, label, command }) => {
    const { can, why, bytes } = said.get(id);
    return { id, label, sizeBytes: sizeOf({ id, bytes }), can, why, command: command && !all.root && bytes !== 0 ? command : null };
  }));
  const processes = PROGRAMS.flatMap((name) => now.processes.filter((p) => p.name === name));
  return { at, supported: true, why: null, root: all.root, rights: all.root ? 'all' : 'own', disk: room, busy, version: now.version && { ...now.version, newest: latest }, processes, playing: people, bootsByItself: now.bootsByItself, items, advice, hidden: unseen, missing: all.missing, open };
}

/** The room for programs of visitors: what is there, and what the setup could put there. Asked each time, so that a switch shows at once what was done to it. */
export async function judge() {
  if (!supported()) return { supported: false, why: WHY_NOT, root: false, state: null, tools: [], disk: await disk(), busy: null };
  const all = await tools();
  if (!all) return { supported: false, why: 'This version of the site has no room for programs yet.', root: false, state: null, tools: [], disk: await disk(), busy: await busyJob() };
  const [{ judge: now }, room, busy] = await Promise.all([keep('judge', 0, () => ask(['judge'])), disk(), busyJob()]);
  return { supported: true, why: null, root: now?.root ?? false, state: now?.state ?? null, tools: all, disk: room, busy };
}

/** The home folder and its trash, with names: only for who has the second key. */
export const home = () => keep('home', 30_000, () => { const at = new Date(); return ask(['home'], { timeout: 110_000 }).then((said) => ({ lookedAt: at.toISOString(), ...said })); }).then(adviseHome);

// The deploy of GitHub holds the same lock and writes no job.
const GITHUB = { id: null, kind: 'deploy', ids: [], startedAt: null, endedAt: null, end: null, freedBytes: null, code: null, say: 'GitHub is bringing a new version to the server right now.' };
async function busyJob(busy) {
  const now = busy === undefined ? await atWork() : busy;
  if (!now) return null;
  if (!now.id) return GITHUB;
  const job = await jobOf(now.id);
  return job?.end ? null : job;                            // it has written its end and lets go of the lock any moment
}

/**
 * The programs write down what is at work in them before all of it is ended. Whatever goes wrong here, the restart goes on.
 * Only a program itself takes its list away, so one that was stopped or isn't on this server gets none.
 */
async function writeDown(job, [name]) {
  try {
    const { affected, runsNow } = await import('./restart.js');
    const names = PROGRAMS.filter((p) => (name === 'all' || name === p) && runsNow(p));
    if (names.length) await affected({ job, mode: 'force', names });
  } catch (err) { logger.warn(`[care] what is at work could not be written down: ${err.message}`); }
}

/** Ends the waiting of a restart in order: { job }, or null when there is nothing to force any more. */
export async function force(id) {
  const job = ID.test(id) ? await jobOf(id) : null;
  if (!job || job.end || await waiting() !== id) return { job, late: true };
  if (job.kind === 'restart') await writeDown(id, job.ids);
  await tellScript('force', id);
  return { job };
}

/** Starts a job: { job }, { busy: Job } or { refused: words }. */
export async function start({ args, ids = [], mode }) {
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
  changed();
  if (mode === 'force') writeDown(said.job, ids).then(() => tellScript('written', said.job)).catch((err) => logger.warn(`[care] ${err.message}`));
  watch(said.job, [args[0], ...ids]).catch((err) => logger.warn(`[care] ${err.message}`));
  logger.info(`[care] job ${said.job}`);
  return { job: await jobOf(said.job) };
}
/**
 * At its end everything is looked at anew, and after a cleaning the disk is measured again. Once for each job: a page
 * that reads its lines may see the end before the loop below, and asks for all of this at once.
 */
const over = new Set();
function atEnd(id, kind, ids) {
  if (over.has(id)) return;
  over.add(id);
  forget();
  changed(['clean', 'trash'].includes(kind) ? ids : []);
  if (kind !== 'clean' && kind !== 'empty-trash') return;
  for (const i of ids) cleaned.set(i, Date.now());
  diskUsage.measure({ again: true });
}
beforeTheEnd((id, { kind, ids = [], by }) => { if (by !== 'api') atEnd(id, kind, ids); });
async function watch(id, [kind, ...ids]) {
  for (;;) {
    await new Promise((r) => { setTimeout(r, 2000).unref(); });      // eslint-disable-line no-await-in-loop
    const { last } = await look(id);                                 // eslint-disable-line no-await-in-loop
    if (last) break;
  }
  atEnd(id, kind, ids);
}
