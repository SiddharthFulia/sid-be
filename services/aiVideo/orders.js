// Orders for the PC: one small message with the number of a job. Videos and trainings don't depend on it, the PC asks
// for them over HTTP as well. All others would wait for ever if their message got lost: while the broker is away, or
// with a server that ends between the two. So each has a line (services/care/work/lines.js) from before it is sent
// until the broker says that it has it, and what still has one is sent again as long as its job waits.
//
// Only the API sends again (startOrders). The consumer is connected to the broker too, but what is on its way is known in
// the process that sent it, so two of them would send the same order.
//
// A message may come twice then, when the broker had it and its answer got lost. The PC gets its work from the row of the job.

import logger from '../../helpers/logger.js';
import { closing, isAtWork, signIn } from '../care/work/atwork.js';
import { addLine, allLines, dropLine, lineOf } from '../care/work/lines.js';
import { db } from './db.js';
import { WAITS_FOR_PC, getRoomJob } from './roomStore.js';

const AGAIN_MS = Number(process.env.ORDERS_AGAIN_MS ?? 15_000);
const waits = (sql) => (id) => !!db.prepare(sql).get(id);
// Does the job still wait for somebody to take it?
const LANES = {
  image: waits("SELECT 1 FROM enhanced_images WHERE imageId = ? AND status = 'queued'"),
  lipsync: waits("SELECT 1 FROM lipsync_jobs WHERE jobId = ? AND status = 'queued'"),
  audio: waits("SELECT 1 FROM audio_jobs WHERE jobId = ? AND status = 'queued'"),
  mesh: waits("SELECT 1 FROM mesh_jobs WHERE jobId = ? AND status = 'queued'"),
  deepfake: waits("SELECT 1 FROM deepfake_jobs WHERE jobId = ? AND status = 'queued'"),
  download: waits("SELECT 1 FROM yt_jobs WHERE id = ? AND status = 'queued'"),
  room: (id) => { const job = getRoomJob(id); return job?.status === 'rendering' && job.progressMessage === WAITS_FOR_PC; },
};

let send = null;
/** fn(queue, message, done): true when it is on its way. done(err) comes later, with null when the broker has it. */
export const sendWith = (fn) => { send = fn; };

const onTheWay = new Map();             // ref → how it is taken off the owner's list, of those nobody has confirmed
async function go(ref, { queue, message }) {
  if (onTheWay.has(ref)) return true;
  onTheWay.set(ref, null);
  const over = (err) => {
    onTheWay.delete(ref);
    if (!err) dropLine('order', ref);
  };
  try {
    if (await send(queue, message, over)) return true;
    over('not sent');
  } catch (err) { over(err); }
  return false;
}

// The owner sees those that could not be sent.
const shown = new Map();
const show = (ref) => { if (!isAtWork('order', ref)) shown.set(ref, signIn('order', ref)); };
const hide = (ref) => { shown.get(ref)?.signOut(); shown.delete(ref); };

/** True when it was sent. Otherwise it is sent as soon as that is possible. */
export async function order(lane, id, queue, message) {
  const ref = `${lane}:${id}`;
  addLine('order', ref, { queue, message });
  const sent = await go(ref, { queue, message });
  if (!sent) show(ref);
  return sent;
}
/** For a lane that tells its visitor at once that it did not work out. */
export function forget(lane, id) { dropLine('order', `${lane}:${id}`); hide(`${lane}:${id}`); }

let looking = false, timer = null;
/** When the server starts, whenever the broker is there again, and every few seconds. Costs one look into a table that is empty as a rule. */
export async function sendAgain() {
  if (!timer || looking || closing()) return;
  looking = true;
  try {
    for (const ref of shown.keys()) if (!lineOf('order', ref)) hide(ref);
    let away = false;
    for (const { kind, ref, args } of allLines()) {
      if (kind !== 'order' || onTheWay.has(ref)) continue;
      const at = ref.indexOf(':'), lane = ref.slice(0, at);
      if (!LANES[lane]?.(ref.slice(at + 1))) { dropLine('order', ref); hide(ref); continue; }
      if (!lineOf('order', ref)) { hide(ref); continue; }                              // it got through while another one was waited for
      if (away || !(await go(ref, args))) { away = true; show(ref); continue; }         // the others would not get through either
      logger.info(`An order for the PC was sent late: ${lane}`);
      hide(ref);
    }
  } catch (err) { logger.warn(`Orders for the PC: ${err.message}`); } finally { looking = false; }
}
export function startOrders() {
  if (timer) return;
  timer = setInterval(sendAgain, AGAIN_MS);
  timer.unref();
  sendAgain();
}
