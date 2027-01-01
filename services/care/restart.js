// What a restart does to the work, told into the log of its job (data/care/<job>.jsonl), so that the owner sees
// what becomes of everything: before, while it ends, and after the next process has taken it up.
//
//   { step: 'affected', of, items }        what was at work in this process when it began
//   { step: 'item', of, id, state }        finishing | finished | gave-back | kept | cut, and after the start picked-up | done | failed
//   { step: 'settled', of, left }          of this process nothing more comes (left: how many are still not over after ten minutes)
//
// Each of the three processes takes part for itself (takePart). In order: the script writes restart.json and sends SIGUSR2,
// the process begins nothing long any more, ends what it can, and waits for the script, which sends SIGINT when `left` in
// process-<name>.json is 0 or the time is over. By force: nobody is asked, affected() writes down before it what is at work.

import logger from '../../helpers/logger.js';
import { PROCESS as JUDGE, atWork as programs } from '../judge/atWork.js';
import { atWork, beginEnd, callOffEnd, closing, ending, idOf } from './work/atwork.js';
import { drop, get, isJob, put, tell } from './work/files.js';
import { HOME, KINDS, ask, inTables, shape } from './work/kinds.js';
import { lineOf } from './work/lines.js';

const LOOK_MS = 500;
const LONGEST_MS = 5 * 60_000;          // no order to end may take longer
const FORGOTTEN_MS = Number(process.env.CARE_FORGOTTEN_MS ?? 60_000);            // so long after its time nobody has come to restart us: it goes on as if nothing had been
const FOLLOW_MS = 10 * 60_000;
const SOON = 1.3;                       // what looks as if it takes that much longer than there is time for isn't waited for

const LINES = new Set(['combine', 'film', 'room', 'picture', 'download', 'order']);      // those that long.js and the orders write down
const requests = new Set(['cut', 'keep', 'upload', 'piece', 'result', 'answer']);
const goesOn = (kind) => KINDS[kind].force === 'goes-on' || KINDS[kind].normal === 'goes-on';
/** What is true of an item when its process has ended without it. */
const without = ({ kind }, mode) => {
  if (KINDS[kind].force === 'ends') return 'cut';
  return mode !== 'force' && ['messages', 'editor', 'learning'].includes(KINDS[kind].where) ? 'gave-back' : 'kept';
};

// ── How it stands with one of them ──────────────────────────────

const one = (sql) => (ref) => ask(sql, { ref })[0];
const STATUS = {
  combine: one('SELECT status FROM combined_videos WHERE id = @ref'),
  film: (ref) => ask('SELECT status FROM cinema_renders WHERE renderId = @ref', { ref: ref.split(':')[0] })[0],
  room: one('SELECT status FROM room_jobs WHERE jobId = @ref'),
  picture: one('SELECT status FROM enhanced_images WHERE imageId = @ref'),
  download: one('SELECT status FROM yt_jobs WHERE id = @ref'),
  chat: one('SELECT status FROM swarm_runs WHERE runId = @ref'),
  // Its result stands in its history. One that was given up has none, only its message says so. Until then it lies in the queue.
  check: (ref) => ask("SELECT 'done' AS status FROM keep_alive_history WHERE requestId = @ref LIMIT 1", { ref })[0]
    ?? ask("SELECT 'failed' AS status FROM messages WHERE queue = 'keepalive' AND key = @ref AND state IN ('failed', 'stopped')", { ref })[0] ?? { status: 'queued' },
  learning: one('SELECT status FROM ml_runs WHERE id = @ref'),
  file: one('SELECT status FROM ml_runs WHERE id = @ref'),
};
const EDITOR = {
  process: one('SELECT status FROM editor_media WHERE mediaId = @ref'), clean: one('SELECT cleanStatus AS status FROM editor_media WHERE mediaId = @ref'),
  render: one('SELECT status FROM editor_renders WHERE renderId = @ref'), toolbox: one('SELECT status FROM toolbox_jobs WHERE jobId = @ref'),
};
for (const kind of ['clip', 'sound', 'export', 'tool']) STATUS[kind] = (at) => {
  const [what, ref] = [at.slice(0, at.indexOf(':')), at.slice(at.indexOf(':') + 1)];
  return ask('SELECT status FROM editor_jobs WHERE kind = @what AND refId = @ref', { what, ref })[0] ?? { status: EDITOR[what](ref)?.status === 'failed' ? 'failed' : 'done' };
};
const BUSY = new Set(['queued', 'processing', 'analyzing', 'running', 'feeding', 'paused']);
/** 'works' | 'waits' | 'done' | 'failed'. `here`: the ids at work in this process. */
function standing({ id, kind, ref }, here) {
  if (here.has(id)) return 'works';
  const status = STATUS[kind]?.(ref)?.status;
  if (BUSY.has(status) || (LINES.has(kind) && lineOf(kind, ref))) return 'waits';
  return status === 'failed' ? 'failed' : 'done';
}

// ── One process ─────────────────────────────────────────────────

let me = null;
const isThere = (pid) => { try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; } };
/** Does the process that wrote this program's card still run? Without a card it takes no part. */
export const runsNow = (name) => { const pid = get(`process-${name}.json`)?.pid; return Number.isInteger(pid) && pid > 0 && isThere(pid); };

class Part {
  constructor(name, { here = atWork, rest = () => {}, goOn = () => {}, save = async () => {}, back = {} }) {
    Object.assign(this, { name, here, rest, goOn, save, back, since: new Date().toISOString(), job: null, items: [], timer: null, told: '' });
    const before = get(`process-${name}.json`);
    /** The process before this one is gone for certain, so what it had in its hands belongs to nobody. */
    this.alone = !before || !isThere(before.pid);
    this.write();
  }

  write(more = {}) {
    const file = { pid: process.pid, since: this.since, ending: false, ...more }, text = JSON.stringify(file);
    if (text === this.told) return;
    this.told = text;
    try { put(`process-${this.name}.json`, file); } catch (err) { logger.warn(`Restart: ${err.message}`); }
  }
  say(item, state) {
    if (item.state === state) return;
    item.state = state;
    tell(this.job.job, { step: 'item', of: this.name, id: item.id, state });
  }
  keep() { if (this.job) put(`affected-${this.name}.json`, { ...this.job, items: this.items.map(({ id, kind, ref, state }) => ({ id, kind, ref, state })) }); }

  /** What can still end before `until`, and is therefore waited for. What shows how far it is also shows how long it needs. */
  waitsFor(until) {
    const now = Date.now(), time = until - now;
    return this.here().filter(({ kind, at, progress }) => {
      if (KINDS[kind].normal !== 'finishes') return false;
      const began = typeof at === 'number' ? at : Date.parse(at);
      if (!(progress > 0.03) || now - began < 3000) return true;
      return ((now - began) * (1 - progress)) / progress < time * SOON;
    });
  }

  // ── In order ──

  begin() {
    const order = get('restart.json'), until = Date.parse(order?.until);
    if (ending() || !order || order.mode !== 'normal' || !isJob(order.job) || !(until > Date.now()) || until > Date.now() + LONGEST_MS) return;
    logger.info('A restart is coming: what is at work may end, nothing long begins');
    beginEnd(until);
    this.until = until;
    this.start({ job: order.job, mode: 'normal', at: new Date().toISOString() }, this.here());
    for (const item of this.items) if (KINDS[item.kind].normal === 'finishes') this.say(item, 'finishing');
    this.keep();
    this.rest();
    this.look();
    this.timer = setInterval(() => { try { this.look(); } catch (err) { logger.warn(`Restart: ${err.message}`); } }, LOOK_MS);
  }
  start(job, items) {
    // Somebody restarts again before all of the last time was over.
    if (this.job && this.job.job !== job.job) this.settle();
    this.job = job;
    this.items = items.map(({ id, kind, ref }) => ({ id, kind, ref, state: null }));
    tell(job.job, { step: 'affected', of: this.name, items: items.map(shape) });
  }
  ended() {
    const here = new Set(this.here().map((i) => i.id));
    let news = false;
    for (const item of this.items) {
      if (here.has(item.id) || !['finishing', null].includes(item.state)) continue;
      const now = requests.has(item.kind) ? 'done' : this.back[item.kind] ? 'waits' : standing(item, here);
      this.say(item, { done: 'finished', failed: 'failed', waits: without(item, 'normal') }[now] ?? 'finished');
      news = true;
    }
    if (news) this.keep();
  }
  look() {
    if (closing()) return;
    this.ended();
    if (Date.now() > this.until + FORGOTTEN_MS) { this.callOff(); return; }
    this.write({ ending: true, endingSince: ending().since, until: ending().until, left: this.waitsFor(this.until).length });
  }
  callOff() {
    logger.warn('Nobody came to restart this process, it goes on');
    clearInterval(this.timer);
    callOffEnd();
    this.settle();
    this.write();
    this.goOn();
  }
  /** Waits until nothing is left that can end in so many ms. For the end that nobody announced, and the last moment of the one that was. */
  async finish(ms) {
    const until = Date.now() + ms;
    while (Date.now() < until && this.waitsFor(until).length) await new Promise((r) => { setTimeout(r, 50); });
  }
  /** The last thing before the process ends: what could not be finished. */
  left() {
    clearInterval(this.timer);
    if (!this.job) return;
    try { this.ended(); for (const item of this.items) if (['finishing', null].includes(item.state)) this.say(item, without(item, 'normal')); this.keep(); } catch (err) { logger.warn(`Restart: ${err.message}`); }
  }

  // ── After the start ──

  follow() {
    const was = get(`affected-${this.name}.json`), began = Date.parse(was?.at);
    if (!was || !isJob(was.job) || !(Date.now() - began < FOLLOW_MS)) { if (was) drop(`affected-${this.name}.json`); return; }
    this.job = { job: was.job, mode: was.mode, at: was.at };
    this.items = was.items.filter((i) => KINDS[i.kind]);
    for (const item of this.items) if (['finishing', null].includes(item.state)) this.say(item, without(item, was.mode));
    this.keep();
    const end = Date.now() + FOLLOW_MS;
    const look = () => {
      if (ending()) { clearInterval(this.timer); return; }             // the next one goes on with it
      const here = new Set(this.here().map((i) => i.id)), before = JSON.stringify(this.items);
      for (const item of this.items) if (!this.isOver(item)) this.goes(item, here);
      if (this.items.every((i) => this.isOver(i)) || Date.now() > end) { clearInterval(this.timer); this.settle(); } else if (JSON.stringify(this.items) !== before) this.keep();
    };
    this.timer = setInterval(() => { try { look(); } catch (err) { logger.warn(`Restart: ${err.message}`); } }, LOOK_MS);
    this.timer.unref();
  }
  isOver({ kind, state }) { return ['finished', 'cut', 'done', 'failed'].includes(state) || (requests.has(kind) && state === 'kept') || (goesOn(kind) && state === 'picked-up'); }
  goes(item, here) {
    if (this.back[item.kind]) { if (this.back[item.kind]()) this.say(item, 'picked-up'); return; }
    const now = standing(item, here);
    if (now === 'works' && item.state !== 'picked-up') this.say(item, 'picked-up');
    else if (now === 'done' || now === 'failed') this.say(item, now);
  }
  settle() {
    if (!this.job) return;
    tell(this.job.job, { step: 'settled', of: this.name, left: this.items.filter((i) => !this.isOver(i)).length });
    drop(`affected-${this.name}.json`);
    this.job = null;
    this.items = [];
  }
}

/**
 * For each of the three processes, when it starts.
 *   here()        what is at work in it, [{ id, kind, ref, at, progress }]
 *   rest()        nothing new begins; goOn() takes that back
 *   save()        before a restart by force: what can still be written down in a second
 *   back          { kind: () => true when it goes on again } for what neither signs in nor stands in a table
 */
export function takePart(name, more = {}) {
  me = new Part(name, more);
  process.on('SIGUSR2', () => { try { me.begin(); } catch (err) { logger.error(`Restart: ${err.message}`); } });
  return me;
}

/**
 * Called in the API before a restart by force of the processes in `names`. Afterwards everything is
 * ended, and each of them follows what becomes of its part when it is there again.
 */
export async function affected({ job, mode = 'force', names = Object.values(HOME) }) {
  if (!isJob(job)) throw new Error('no such job');
  const all = [], cutOff = [], tables = inTables();
  for (const name of new Set(names)) {
    // The judge has its line in a file of its own. It needs no list to come back to them, so this is the last word here.
    if (name === JUDGE) { cutOff.push(...programs().running.map((r) => ({ id: idOf('program', r.ref), kind: 'program', ...r }))); continue; }
    const items = name === me?.name ? me.here() : tables.filter((i) => HOME[KINDS[i.kind].where] === name);
    const before = get(`affected-${name}.json`), now = new Set(items.map((i) => i.id));
    // In the middle of a restart in order: what was given back already is still on its way.
    const onTheWay = before?.job === job ? before.items.filter((i) => !now.has(i.id) && ['gave-back', 'kept'].includes(i.state)) : [];
    put(`affected-${name}.json`, { job, mode, at: new Date().toISOString(), items: [...items.map(({ id, kind, ref }) => ({ id, kind, ref, state: null })), ...onTheWay] });
    all.push(...items);
  }
  const shown = [...all, ...cutOff].map(shape);
  tell(job, { step: 'affected', items: shown });
  for (const { id } of cutOff) tell(job, { step: 'item', of: JUDGE, id, state: 'kept' });
  // The last thing, so that what is saved is as new as can be.
  if (names.includes(me?.name)) await Promise.race([me.save().catch((err) => logger.warn(`Before the restart: ${err.message}`)), new Promise((r) => { setTimeout(r, 1500); })]);
  return shown;
}
