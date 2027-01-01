// The owner's view of every line: how many wait, are at work and have ended, and each message with what it orders.
// Nothing is counted unless somebody looks, and all who look at the same share one look a second.
//
// Never the key of a visitor, an address, a name or where a private file lies: clean() and plain().

import logger from '../../helpers/logger.js';
import { db } from '../aiVideo/db.js';
import { WAITS_FOR_PC } from '../aiVideo/roomStore.js';
import { listAllQueues } from '../rabbitmq/managementApi.js';
import { signs } from '../pc/signs.js';
import { QUEUES } from '../swarm/config.js';
import { LANES } from './lanes.js';
import { plain } from './log.js';
import { can } from './messages.js';
import { OTHERS, countsOf, lastOf, rowOf, rowsOf } from './others.js';
import { ask, table } from './table.js';

export const PAGE = 50;
export const STATES = ['queued', 'processing', 'finished', 'failed', 'stopped'];
export const NAMES = [...Object.keys(LANES), ...Object.keys(OTHERS)];
const DAY = 86_400_000;
const iso = (ms) => (Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : null);
const middle = (list) => (list.length ? [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] : null);

// ── What was ordered: a short view of the job's own row ─────────

const size = "CASE WHEN width > 0 THEN width || ' x ' || height END";
const ORDER = {
  video: ['SELECT NULL AS kind, model, resolution AS size, duration AS seconds, prompt AS text FROM jobs WHERE videoId = ?', 'SELECT NULL AS kind, model, resolution AS size, duration AS seconds, prompt AS text FROM videos WHERE videoId = ?'],
  image: [`SELECT type AS kind, COALESCE(customModel, engine) AS model, ${size} AS size, NULL AS seconds, prompt AS text FROM enhanced_images WHERE imageId = ?`],
  lipsync: ['SELECT NULL AS kind, model, NULL AS size, NULL AS seconds, prompt AS text FROM lipsync_jobs WHERE jobId = ?'],
  audio: ['SELECT kind, model, NULL AS size, duration AS seconds, prompt AS text FROM audio_jobs WHERE jobId = ?'],
  mesh: ['SELECT NULL AS kind, model, meshQuality AS size, NULL AS seconds, prompt AS text FROM mesh_jobs WHERE jobId = ?'],
  deepfake: ['SELECT kind, model, NULL AS size, NULL AS seconds, prompt AS text FROM deepfake_jobs WHERE jobId = ?'],
  room: [`SELECT CASE WHEN progressMessage = '${WAITS_FOR_PC}' THEN NULL ELSE progressMessage END AS kind, NULL AS model, NULL AS size, NULL AS seconds, NULL AS text FROM room_jobs WHERE jobId = ?`],
  download: ['SELECT format AS kind, NULL AS model, quality AS size, duration AS seconds, title AS text FROM yt_jobs WHERE id = ?'],
  live: ["SELECT preset AS kind, NULL AS model, NULL AS size, NULL AS seconds, NULL AS text FROM sessions WHERE id = ?"],
  keepalive: [],
};
const asked = new Map(Object.values(ORDER).flat().map((sql) => [sql, db.prepare(sql)]));
const words = (v, most) => (v === null || v === undefined || v === '' ? null : plain(v, most));
const language = (r) => r.language && { language: words(r.language, 60) };      // only of a program
const short = (r, most) => (r ? { kind: words(r.kind, 60), model: words(r.model, 80), size: words(r.size, 40), seconds: Number.isFinite(r.seconds) ? Math.round(r.seconds * 10) / 10 : null, text: words(r.text, most), ...language(r) } : null);
function orderOf(queue, key, most) {
  for (const sql of ORDER[queue]) { const r = asked.get(sql).get(key); if (r) return short(r, most); }
  return null;
}

// What goes to the broker, without what belongs to somebody: faces that are looked for are counted, a file is only "a file".
const HIDDEN = /^(name|url|urls|token|key|secret|password)$/i;
export function clean(value, depth = 0) {
  if (typeof value === 'string') return plain(value.replace(/^data:.*/s, 'a file'), 300);
  if (value === null || typeof value !== 'object') return value ?? null;
  if (depth > 3) return 'more';
  if (Array.isArray(value)) return value.some((v) => v && typeof v === 'object') ? `${value.length} of them` : value.slice(0, 50).map((v) => clean(v, depth + 1));
  return Object.fromEntries(Object.entries(value).filter(([name]) => !HIDDEN.test(name)).map(([name, v]) => [name, /id$/i.test(name) && /^[\w-]{1,100}$/.test(v) ? v : clean(v, depth + 1)]));
}
const parsed = (text) => { try { return text ? JSON.parse(text) : null; } catch { return null; } };

// ── A message as the page gets it ───────────────────────────────

const times = (from, to) => ({ startedAt: iso(from), finishedAt: iso(to), tookMs: from && to && to >= from ? to - from : null });
function messageShape(m, whole) {
  const order = orderOf(m.queue, m.key, whole ? 300 : 80);
  return {
    id: String(m.id), queue: m.queue, label: LANES[m.queue].label, job: m.key, own: false, state: m.state, attempt: m.attempt, worker: m.worker, queuedAt: iso(m.queued_at), ...times(m.started_at, m.finished_at),
    error: m.error ? plain(m.error) : null, can: can(m), order: whole ? order : order && { text: order.text },
    ...(whole && { body: clean(parsed(m.body) ?? LANES[m.queue].body?.(m.key) ?? null) }),
  };
}
const otherShape = (r, whole) => ({
  id: `${r.queue}-${r.key}`, queue: r.queue, label: OTHERS[r.queue].label, job: r.key, own: true, state: r.state, attempt: r.attempt, worker: r.worker, queuedAt: iso(r.queuedAt), ...times(r.startedAt, r.finishedAt),
  error: r.error ? plain(r.error) : null, can: r.queue === 'agents' && (r.state === 'queued' || r.state === 'processing') ? ['out'] : [], order: whole ? short(r, 300) : { text: words(r.text, 80), ...language(r) }, ...(whole && { body: null }),
});
/** One message with what it says and orders, by the id of the list. */
export function one(id) {
  const [, queue, key] = /^([a-z]+)-(.+)$/s.exec(id) ?? [];
  if (queue) { const r = Object.hasOwn(OTHERS, queue) && rowOf(queue, key); return r ? otherShape(r, true) : null; }
  const m = /^\d{1,15}$/.test(id) && ask('SELECT * FROM messages WHERE id = ?')?.get(Number(id));
  return m ? messageShape(m, true) : null;
}

const NEWEST = 'SELECT * FROM messages WHERE queue = @queue AND state = @state AND queued_at <= @at ORDER BY queued_at DESC, id DESC LIMIT @limit';
const FOUND = 'SELECT * FROM messages WHERE queue = @queue AND key >= @q AND key < @q || char(1114111) AND state = @state AND queued_at <= @at ORDER BY queued_at DESC, id DESC LIMIT @limit';
const apart = (queue) => !!OTHERS[queue]?.apart;
/** `queue`, `state`: names, or null for all (but not those that stand apart, unless one is looked for). `q`: the beginning of a number. `before`: what `next` said. */
export function page({ queue = null, state = null, q = null, before = null } = {}) {
  const [, at, last] = /^(\d{1,15})\.(.+)$/s.exec(before ?? '') ?? [null, String(Date.now() + DAY), null], found = [];
  const limit = PAGE + 1 + (last ? 20 : 0);          // some may be of the same millisecond as the last one of the page before
  for (const name of queue ? [queue] : q === null ? NAMES.filter((n) => !apart(n)) : NAMES) for (const s of state ? [state] : STATES) {
    if (Object.hasOwn(OTHERS, name)) found.push(...rowsOf(name, s, { at: Number(at), limit, q }).map((r) => ({ at: r.queuedAt, id: `${r.queue}-${r.key}`, r })));
    else found.push(...(ask(q === null ? NEWEST : FOUND)?.all({ queue: name, state: s, at: Number(at), limit, ...(q !== null && { q }) }) ?? []).map((m) => ({ at: m.queued_at, id: String(m.id).padStart(16, '0'), m })));
  }
  found.sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
  const rest = last ? found.filter((f) => f.at < Number(at) || (f.at === Number(at) && f.id < last)) : found, shown = rest.slice(0, PAGE), end = shown.at(-1);
  return { items: shown.map(({ m, r }) => (m ? messageShape(m, false) : otherShape(r, false))), next: rest.length > PAGE ? `${end.at}.${end.id}` : null };
}

// ── The lines ───────────────────────────────────────────────────

// What the broker itself says. Its other door allows few questions, so at most one in ten seconds, and nobody waits for it.
let broker = new Map(), brokerAt = 0, brokerAsks = null;
function askBroker() {
  if (brokerAsks || Date.now() - brokerAt < 10_000) return brokerAsks;
  brokerAsks = listAllQueues().then((r) => { broker = new Map((r.error ? [] : r.queues).map((one) => [one.name, one])); }, () => { broker = new Map(); }).finally(() => { brokerAt = Date.now(); brokerAsks = null; });
  return brokerAsks;
}
function atBroker(names) {
  const there = names.map((n) => broker.get(n)).filter(Boolean), sum = (key) => there.reduce((n, one) => n + one[key], 0);
  return there.length ? { ready: sum('ready'), unacked: sum('unacked'), total: sum('messageCount'), consumers: sum('consumerCount') } : null;
}
function ofMessages(queue, since) {
  const lane = LANES[queue], n = (state) => ask('SELECT count(*) AS n, min(queued_at) AS oldest FROM messages WHERE queue = ? AND state = ?')?.get(queue, state) ?? { n: 0, oldest: null };
  const over = Object.fromEntries((ask('SELECT state, count(*) AS n FROM messages WHERE queue = ? AND finished_at >= ? GROUP BY state')?.all(queue, since) ?? []).map((r) => [r.state, r.n]));
  const waits = n('queued'), wrong = ask("SELECT finished_at, error FROM messages WHERE queue = ? AND state = 'failed' ORDER BY queued_at DESC LIMIT 1")?.get(queue);
  const took = ask("SELECT finished_at - started_at FROM messages WHERE queue = ? AND finished_at > ? AND state = 'finished' AND started_at IS NOT NULL ORDER BY finished_at DESC LIMIT 20")?.pluck().all(queue, 0) ?? [];
  return {
    queue, label: lane.label, where: lane.where, own: false, at: lane.at, waiting: waits.n, working: n('processing').n, places: lane.places ?? null, finishedToday: over.finished ?? 0, failedToday: over.failed ?? 0,
    typicalMs: middle(took), oldestAt: iso(waits.oldest), lastError: wrong?.error ? { at: iso(wrong.finished_at), text: plain(wrong.error) } : null, broker: atBroker(lane.at),
  };
}
const AT = { agents: [QUEUES.runs], learning: ['ml_queue'], program: ['code_runs'] };
function ofOthers(queue, since) {
  const o = OTHERS[queue], c = countsOf(queue, since), last = lastOf(queue);
  return {
    queue, label: o.label, where: o.where, own: true, at: AT[queue] ?? [], waiting: c.waiting, working: c.working, places: o.places, finishedToday: c.finished, failedToday: c.failed, typicalMs: middle(last.took), oldestAt: iso(c.oldest),
    lastError: last.failed?.error ? { at: iso(last.failed.finishedAt), text: plain(last.failed.error) } : null, broker: atBroker(AT[queue] ?? []),
  };
}
// Which of the kinds of work that the PC speaks of (services/pc/words.js) a line is.
const AT_PC = { video: 'video', image: 'picture', lipsync: 'lipsync', audio: 'sound', mesh: 'model3d', deepfake: 'face', room: 'room', download: 'download', live: 'live', learning: 'training' };
/** Where the owner's day begins. At most two days ago, otherwise midnight in UTC. */
export const dayOf = (since, now = Date.now()) => (Number.isFinite(since) && since <= now && since >= now - 2 * DAY ? since : Math.floor(now / DAY) * DAY);
/** Can it be emptied? Not what the editor, the tools, machine learning and the judge keep for themselves. */
export const canEmpty = (queue) => Object.hasOwn(LANES, queue) || queue === 'agents';
export const lineNow = (queue, since) => ({ ...(Object.hasOwn(OTHERS, queue) ? ofOthers(queue, since) : ofMessages(queue, since)), kind: AT_PC[queue] ?? null, can: canEmpty(queue) ? ['empty'] : [], keptMs: OTHERS[queue]?.keptMs ?? null, ...(apart(queue) && { apart: true }) });
const linesNow = (since) => NAMES.map((queue) => lineNow(queue, since));
/** `messages`: whether the table is there. `pc`: whether it is on, when it last spoke, and for each `kind` whether its program runs. */
export async function lines(since) { await askBroker(); return { lines: linesNow(since), since, messages: !!table(), pc: signs.look() }; }

// ── While somebody watches ──────────────────────────────────────

const json = JSON.stringify;
/** What is new since the last look, or null. One that only slid off the end of the first page is not gone. */
export function changes(was, now) {
  const before = new Map(was.items.map((i) => [i.id, json(i)])), is = new Set(now.items.map((i) => i.id)), full = now.items.length === PAGE, last = now.items.at(-1);
  const items = now.items.filter((i) => before.get(i.id) !== json(i));
  const gone = was.items.filter((i) => !is.has(i.id) && !(full && i.queuedAt <= last.queuedAt)).map((i) => i.id);
  const old = new Map(was.lines.map((l) => [l.queue, json(l)])), changed = now.lines.filter((l) => old.get(l.queue) !== json(l));
  const pc = ({ on, runs }) => json([on, runs]), more = { ...(was.messages !== now.messages && { messages: now.messages }), ...(pc(was.pc) !== pc(now.pc) && { pc: now.pc }) };      // it speaks every few seconds, that is no news
  return items.length || gone.length || changed.length || Object.keys(more).length ? { lines: changed, items, gone, ...more } : null;
}
const groups = new Map();              // what they look at → { filter, since, last, fns }
let timer = null;
const look = ({ filter, since }) => ({ lines: linesNow(since), since, messages: !!table(), pc: signs.look(), ...page(filter) });
function tick() {
  askBroker();
  for (const g of groups.values()) {
    try { const now = look(g), news = changes(g.last, now); g.last = now; if (news) for (const fn of [...g.fns]) fn(news); } catch (err) { logger.warn(`The owner's view of the lines: ${err.message}`); }
  }
}
/** fn gets the whole first and then only what changes. Gives back how to stop that. */
export async function watch({ since, ...filter }, fn) {
  await askBroker();
  const key = json([since, filter]), g = groups.get(key) ?? { filter, since, fns: new Set() };
  if (!g.fns.size) { g.last = look(g); groups.set(key, g); }
  timer ??= setInterval(tick, 1000);
  fn({ whole: true, ...g.last });
  g.fns.add(fn);
  return () => { g.fns.delete(fn); if (!g.fns.size) groups.delete(key); if (!groups.size) { clearInterval(timer); timer = null; } };
}
