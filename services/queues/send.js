// Sends the messages. A message stands in its table before it is sent, and as long as the broker has not said that it
// has it (`due`), it is sent again. That holds while the broker is away, and with a server that ends between the two.
//
// Four more things bring one back into the line, each looked for by the API alone (startQueues). The consumer is
// connected to the broker too, but what is on its way is known in the process that sent it.
//   the time of whoever worked on it is over   late() in messages.js
//   nobody has it any more                     its program ended, or is silent: gone()
//   the broker lost it                         its queue is empty while messages wait for minutes: lost()
//   nobody ever wrote it down                  a job from a version before this: adopt()
//
// A message too many does no harm: whoever gets it asks first whether it is still to be done (claim).

import logger from '../../helpers/logger.js';
import { closing, isAtWork, signIn } from '../care/work/atwork.js';
import { addLine, allLines, dropLine } from '../care/work/lines.js';
import { clearKeys } from './keys.js';
import { LANES, laneOf } from './lanes.js';
import { SEND_MS, adopt, allOut, clear, forget as drop, gone as takeBack, isSent, late, messageOf, parcel, put, stillWaits, toSend } from './messages.js';
import { goneOnes } from './programs.js';
import { ask, table } from './table.js';

const LOST_MS = Number(process.env.QUEUE_LOST_MS ?? 120_000), LOOK_MS = Number(process.env.QUEUE_LOOK_MS ?? 60_000);
let send = null, countAt = async () => null, emptyAt = async () => null;
/**
 * fn(queue, message, done): true when it is on its way. done(err) comes later, with null when the broker has it.
 * count(queue): how many wait there. purge(queue): takes them away and says how many those were. Both null: no broker.
 */
export const sendWith = (fn, count, purge) => { send = fn; countAt = count ?? countAt; emptyAt = purge ?? emptyAt; };

const onTheWay = new Map();             // ref → since when. A broker that never says anything about it is not waited for without end
const isOut = (ref) => Date.now() - (onTheWay.get(ref) ?? 0) < 30_000;
const atBroker = (queue, body) => LANES[queue].to?.(body) ?? LANES[queue].at[0];
async function go({ queue, key, body, at }) {
  const ref = `${queue}:${key}`;
  if (isOut(ref)) return true;
  onTheWay.set(ref, Date.now());
  const over = (err) => {
    onTheWay.delete(ref);
    if (err) { show({ queue, key, body }); return; }      // also when it seemed to be on its way: the line broke before the broker said that it has it
    isSent(queue, key);
    dropLine('order', ref);
  };
  try {
    while (emptying.has(queue)) await emptying.get(queue);
    if (await send(atBroker(queue, body), { ...body, enqueuedAt: at }, over)) return true;
    over('not sent');
  } catch (err) { over(err); }
  return false;
}

// The owner sees those that could not be sent. The version before this one looks for them in open_work: with the line
// there, going back to it loses none.
const OLD = new Set(['image', 'lipsync', 'audio', 'mesh', 'deepfake', 'download', 'room']);
const shown = new Map();
const show = ({ queue, key, body }) => {
  const ref = `${queue}:${key}`;
  if (!isAtWork('order', ref)) shown.set(ref, signIn('order', ref));
  if (OLD.has(queue)) addLine('order', ref, { queue: atBroker(queue, body), message: body });
};
const hide = (ref) => { shown.get(ref)?.signOut(); if (shown.delete(ref)) dropLine('order', ref); };

/** Into the line, and off to the broker. True when it was sent. Otherwise it is sent as soon as that is possible. */
export async function order(queue, key, body) {
  const m = put(queue, key, body);
  if (m && m.due === null) return true;                       // ordered twice: the broker has it, or somebody works on it
  return go(m ? parcel(m) : { queue, key: String(key), body, at: Date.now() });
}
/** For a line that tells its visitor at once that it did not work out. */
export function forget(queue, key) { drop(queue, key); hide(`${queue}:${key}`); dropLine('order', `${queue}:${key}`); }

// ── A whole line is emptied ─────────────────────────────────────

const emptying = new Map(), PURGE_MS = 8_000;        // queue → the end of it
/**
 * Every order that waits is taken out in one step, then the broker's queue is emptied. What is at work goes on. What is ordered
 * between the two stands in the table and is sent afterwards, or its message would go with the others and nobody would know.
 * `at`: only one of the queues of a line at the broker. { out, removed }: orders and messages, null when the broker didn't say.
 */
export async function emptyLine(queue, at = null) {
  while (emptying.has(queue)) await emptying.get(queue);
  let over = null, late = null;
  emptying.set(queue, new Promise((r) => { over = r; }));
  try {
    const names = at ? [at] : LANES[queue].at, keys = allOut(queue, (body) => names.includes(atBroker(queue, body)));
    for (const key of keys) whenGivenUp({ queue, key });
    const all = Promise.all(names.map(emptyAt)).then((n) => (n.includes(null) ? null : n.reduce((a, b) => a + b, 0)), (err) => { logger.warn(`The queue of ${queue} could not be emptied: ${err.message}`); return null; });
    return { out: keys.length, removed: await Promise.race([all, new Promise((r) => { late = setTimeout(r, PURGE_MS, null); })]) };
  } finally { clearTimeout(late); emptying.delete(queue); over(); }
}

/** Lines that the version before this has left behind, after going back to it and on again. */
function takeOver() {
  for (const { kind, ref, args } of allLines()) {
    if (kind !== 'order' || isOut(ref)) continue;
    const at = ref.indexOf(':'), queue = laneOf(ref.slice(0, at)), key = ref.slice(at + 1);
    if (queue && !messageOf(queue, key) && LANES[queue].own?.(key) === 'queued') put(queue, key, args?.message, { due: Date.now() });
    if (!queue || messageOf(queue, key)?.due == null) dropLine('order', ref);
  }
}

// ── The look every few seconds ──────────────────────────────────

const empty = new Map();       // queue → since when it was seen empty while messages wait
const pause = new Map();       // id → how long it is left alone after it was sent again for that, and until when
/** A broker that came back empty, or a queue that was emptied by hand. */
async function lost(now) {
  for (const [queue, lane] of Object.entries(LANES)) {
    if (!lane.again) continue;
    const rows = ask("SELECT id, queue, key FROM messages WHERE queue = ? AND state = 'queued' AND due IS NULL AND queued_at < ? ORDER BY queued_at LIMIT 200").all(queue, now - LOST_MS).filter((m) => !(pause.get(m.id)?.until > now));
    const there = rows.length ? await countAt(lane.at[0]) : 1;
    if (there !== 0) { empty.delete(queue); continue; }
    if (!empty.has(queue)) { empty.set(queue, now); continue; }
    if (now - empty.get(queue) < LOOK_MS) continue;
    empty.delete(queue);
    logger.warn(`The queue ${lane.at[0]} is empty while ${rows.length} wait for it. They are sent again`);
    for (const { id } of rows) {
      const ms = Math.min((pause.get(id)?.ms ?? LOST_MS) * 2, 3_600_000);      // whoever has it in hand may not have said so yet
      pause.set(id, { ms, until: now + ms });
      ask("UPDATE messages SET due = ? WHERE id = ? AND state = 'queued'").run(now, id);
    }
  }
  for (const [id, p] of pause) if (p.until < now - 3_600_000) pause.delete(id);
}

/** At work, and nobody has it any more. While more messages are ready at the broker than orders wait that were sent, theirs may be among them: then it comes back by itself, and costs no attempt. */
async function gone() {
  for (const queue of new Set(goneOnes().map((m) => m.queue))) {
    const lane = LANES[queue], there = lane.again ? await countAt(lane.at[0]) : 0;
    if (there === null || there > ask("SELECT count(*) AS n FROM messages WHERE queue = ? AND state = 'queued' AND due IS NULL").get(queue).n) continue;
    for (const m of goneOnes()) {
      if (m.queue !== queue) continue;
      const over = takeBack(m);
      if (over) { logger.warn(`${lane.label}: ${over.key} was given up`); whenGivenUp(over); }
    }
  }
}

let whenGivenUp = () => {};
/** What else has to happen when a job is given up, for the lines where something waits for it. */
export const onGivenUp = (fn) => { whenGivenUp = fn; };
/** For one that the owner took out by itself. */
export const givenUp = (queue, key) => whenGivenUp({ queue, key });

let looking = false, timer = null, rounds = 0, counted = 0;
/** When the server starts, whenever the broker is there again, and every few seconds. Looks into indexes that are empty as a rule. */
export async function sendAgain() {
  if (!timer || looking || closing() || !table()) return;
  looking = true;
  try {
    if (rounds++ % 20 === 0) { takeOver(); adopt(); clear(); clearKeys(); }
    for (const gone of late()) { logger.warn(`${LANES[gone.queue].label}: ${gone.key} was given up`); whenGivenUp(gone); }
    const now = Date.now();
    if (now - counted >= Math.min(LOOK_MS, 30_000)) { counted = now; await gone(); await lost(now); }
    for (const ref of shown.keys()) { const at = ref.indexOf(':'); if (messageOf(ref.slice(0, at), ref.slice(at + 1))?.due == null) hide(ref); }
    let away = false;
    for (const { queue, key } of toSend()) {
      const ref = `${queue}:${key}`, it = !isOut(ref) && stillWaits(queue, key);
      if (!it) continue;
      if (!it.body) { isSent(it.queue, it.key); continue; }
      if (away) { show(it); continue; }
      if (!(await go(it))) { away = true; continue; }         // the others would not get through either
      logger.info(`Sent again: ${it.queue}`);
      hide(ref);
    }
  } catch (err) { logger.warn(`Queues: ${err.message}`); } finally { looking = false; }
}
export function startQueues() {
  if (timer) return;
  timer = setInterval(sendAgain, Math.min(SEND_MS, LOOK_MS, 15_000));
  timer.unref();
  sendAgain();
}
