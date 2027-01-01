// What goes on right now, for the owner's page: both places, who is at work with what, both lines, the card, the pieces
// that come in, and what went wrong last. Names, sizes and times, never anything that is in the data.
//
// One picture is made for everybody who looks, once a second, and only while somebody does. All of it stands in memory
// or in small indexes of the runs that wait or work, so it costs the same with a million runs in the table.

import os from 'os';
import logger from '../../helpers/logger.js';
import { card } from './card.js';
import { ENDS } from './errors.js';
import { jobOf, lanes } from './line.js';
import { STATE, available, tables } from './schema.js';
import { roomOf, totalCap } from './store.js';
import { openNow } from './stream.js';
import { comingNow, heldNow } from './window.js';
import { closedOf } from './ownerActs.js';
import { personOf } from './ownerPeople.js';
import { ask } from './ownerTables.js';

const EVERY = 1000, RATE = 10, FAILED = 12;                              // the rate of the pieces is that of the last ten pictures
export const LIVE = {
  failed: `SELECT id, owner, name, model, lane, code, finishedAt, createdAt FROM ml_runs INDEXED BY idx_ml_runs_state WHERE ${STATE} = 'failed' ORDER BY createdAt DESC, id DESC LIMIT ${FAILED}`,
  today: 'SELECT lane, ending, SUM(runs) AS runs, SUM(ms) AS ms FROM ml_days WHERE day = @day GROUP BY lane, ending',
};

// ── The pieces ──────────────────────────────────────────────────

const arrived = new Map();                                               // run → how many of its pieces were here up to now
let sum = 0, marks = [];
function countPieces(working, lines, now) {
  const seen = new Set();
  for (const run of [...working, ...lines.flat()]) {
    const window = run.kind === 'file' ? lanes[run.lane].windowOf(run.id) : null;
    if (!window) continue;
    const n = window.next + window.here.size, before = arrived.get(run.id);
    if (before !== undefined && n > before) sum += n - before;
    arrived.set(run.id, before === undefined ? n : Math.max(before, n));
    seen.add(run.id);
  }
  for (const id of arrived.keys()) if (!seen.has(id)) arrived.delete(id);
  marks = [...marks, { at: now, sum }].slice(-RATE - 1);
  const [first] = marks, s = (now - first.at) / 1000;
  return s > 0 ? Math.round(((sum - first.sum) / s) * 10) / 10 : 0;
}

// ── The picture ─────────────────────────────────────────────────

const brief = (run) => ({ id: run.id, name: run.name, model: run.model, kind: run.kind, rows: run.rows, columns: run.columns, person: personOf(run.owner) });
/** One at work. What only the line knows comes from its job. */
function atWork(run) {
  const job = jobOf(run.id), { window } = job ?? {};
  return {
    ...brief(run), phase: run.phase, step: job?.step ?? run.step, of: run.steps, ms: Math.round(job ? job.ms() : run.ms), memory: job?.memory ?? run.memory, temperature: job?.temperature ?? run.temperature ?? null,
    stopping: job?.stopping ?? run.why === 'stop', startedAt: run.startedAt, pieces: window ? { done: window.next, all: window.end } : null,
  };
}
/** In steps of five seconds, or the whole line would go out every second. */
const about = (ms) => ((ms ?? null) === null ? null : Math.round(ms / 5000) * 5000);
const slotsOf = (lane) => (typeof lane.slots === 'function' ? lane.slots() : lane.slots ?? 1);
const dayOf = (now) => new Date(now).toISOString().slice(0, 10);

/** { now, line, failed }: the three events, each as an object. */
export function picture(now = Date.now()) {
  if (!available()) return { now: { on: false }, line: { server: [], gpu: [] }, failed: { items: [] } };
  const { q } = tables(), names = Object.keys(lanes), lines = {}, places = {}, work = [];
  for (const name of names) {
    const lane = lanes[name], list = lane.order(), waits = lane.waits(list), working = q.working.all({ lane: name });
    work.push(...working);
    lines[name] = list;
    places[name] = {
      closed: closedOf(name), slots: slotsOf(lane), working: working.map(atWork), waiting: list.length,
      longestMs: list.reduce((most, r) => Math.max(most, now - r.createdAt), 0), estimateMs: lane.estimateFor(''), line: list.map((run) => ({ ...brief(run), since: run.createdAt, estimateMs: about(waits?.get(run.id)), goesOn: run.startedAt !== null })),
    };
  }
  const { models: _models, ...pc } = card(), { datasets, runs, models, bytes } = roomOf('');
  const today = Object.fromEntries(names.map((name) => [name, { done: 0, failed: 0, stopped: 0, ms: 0 }]));
  for (const d of ask(LIVE.today).all({ day: dayOf(now) })) { const t = today[d.lane]; if (!t) continue; t[d.ending === 'done' || d.ending === 'stopped' ? d.ending : 'failed'] += d.runs; t.ms += d.ms; }
  const line = Object.fromEntries(names.map((name) => { const { line: list } = places[name]; delete places[name].line; return [name, list]; }));
  return {
    now: {
      on: true, server: { on: true, ...places.server }, gpu: { ...pc, ...places.gpu }, today,
      pieces: { perSecond: countPieces(work, Object.values(lines), now), held: heldNow(), coming: comingNow() },
      memory: { server: process.memoryUsage.rss(), free: os.freemem(), all: os.totalmem() },
      room: { datasets, runs, models, bytes, mostNow: Math.round(totalCap()) }, listening: openNow(),
    },
    line,
    failed: { items: ask(LIVE.failed).all().map(({ owner, lane, code, createdAt, ...r }) => ({ ...r, where: lane, code, error: ENDS[code] ?? ENDS.FAILED, at: r.finishedAt ?? createdAt, person: personOf(owner) })) },
  };
}

// ── Who looks ───────────────────────────────────────────────────

const eyes = new Set();                                                  // functions that take { type: body }
let timer = null, last = null, troubled = 0;
/** One picture less. Whoever looks sees that the time stands still. */
function trouble(err) { if (Date.now() - troubled > 60_000) logger.error("Machine learning: the live view of the owner's page", err.code ?? err.message); troubled = Date.now(); }
/** What is sent when nothing changes: the picture of now, each second. The line and what went wrong only when they are others than before. */
function look() {
  const made = picture(), at = Date.now(), all = { at };
  for (const [type, body] of Object.entries(made)) {
    const json = JSON.stringify(body);
    all[type] = { json, fresh: type === 'now' || last?.[type]?.json !== json, frame: `event: live.${type}\ndata: {"type":"live.${type}","at":${at}${json.length > 2 ? `,${json.slice(1)}` : '}'}\n\n` };
  }
  last = all;
  return all;
}
/** hear(frames, first): the events as they go over the line. Throws when the lists aren't ready. Gives the function that ends it. */
export function watch(hear) {
  const frames = (all, which) => ['now', 'line', 'failed'].filter((type) => which(all[type])).map((type) => all[type].frame);
  const first = last && eyes.size && Date.now() - last.at < EVERY ? last : look();
  const eye = (all) => hear(frames(all, (one) => one.fresh), () => frames(all, () => true));
  eyes.add(eye);
  timer ??= setInterval(() => {
    try { const all = look(); for (const one of [...eyes]) one(all); } catch (err) { trouble(err); }
  }, EVERY);
  timer.unref();
  hear(frames(first, () => true), () => frames(first, () => true));
  return () => {
    if (!eyes.delete(eye) || eyes.size) return;
    clearInterval(timer);
    timer = null; marks = []; arrived.clear();
  };
}
export const watching = () => eyes.size;
