// Standalone RabbitMQ consumer process.
//
// PM2 starts it with index.js (see ecosystem.config.cjs → `sid-be-consumer`). It
// registers every handler under this folder and dispatches incoming
// messages to the right one based on which queue delivered them.
//
// Architecture recap — three processes:
//   1. server.js      sid-be           API + producer
//   2. consumers/     sid-be-consumer  this process
//   3. worker.py      5090 worker      GPU consumer (at home)
//
// Adding a new BE-owned queue:
//   1. Drop a file next to this one exporting a default object with
//      { queue, dlx, failed, prefetch, handle }, plus optionally
//      setup(channel) for extra queues and shutdown() to wind work down.
//      handle(payload, ctx) may return { ack: false } to leave a message
//      unacknowledged so the broker delivers it again. work(payload) says what
//      that is for the owner's list: [a kind of services/care/work/kinds.js, ref].
//   2. Add it to the HANDLERS array below
//   3. Push. PM2 picks up the change on the next deploy.
//
// See consumers/keepAlive.js for the reference implementation.

import 'dotenv/config';
import amqplib from 'amqplib';
import logger from '../helpers/logger.js';
import { up } from '../helpers/start.js';
import { takePart } from '../services/care/restart.js';
import { beginClosing, beginEnd, ending, signIn } from '../services/care/work/atwork.js';
import keepAlive from './keepAlive.js';
import agentRuns from './agentRuns.js';

const HANDLERS = [
  keepAlive,
  agentRuns,
  // Drop new handlers here.
];

const URL = process.env.RABBITMQ_URL || '';
if (!URL) {
  logger.error('[consumer] RABBITMQ_URL not set — exiting');
  process.exit(1);
}

// Throw this from a handler's `handle` to nack-without-requeue (DLQ).
// Anything else = transient → requeue for retry.
export class PermanentError extends Error {
  constructor(message) { super(message); this.name = 'PermanentError'; }
}

// ── Connection lifecycle ───────────────────────────────────────

let connection = null;
let channel = null;
let ready = false;                   // the line stands, with every queue at its end
let shuttingDown = false;
let reconnectAttempt = 0;
const backoff = () => Math.min(1000 * 2 ** reconnectAttempt, 30_000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
  while (!shuttingDown) {
    try {
      connection = await amqplib.connect(URL, { heartbeat: 30 });
      connection.on('error', (err) => logger.error(`[consumer] connection error: ${err.message}`));
      connection.on('close', () => {
        ready = false;
        if (shuttingDown) return;
        logger.warn('[consumer] connection closed — reconnecting');
        reconnectAttempt = Math.min(reconnectAttempt + 1, 10);
        setTimeout(subscribeAll, backoff());
      });

      channel = await connection.createChannel();
      channel.on('error', (err) => logger.error(`[consumer] channel error: ${err.message}`));

      // Assert every queue's topology up front. Idempotent — safe to run
      // on every boot even if a queue was created by a previous run.
      for (const h of HANDLERS) {
        await channel.assertExchange(h.dlx, 'fanout', { durable: true });
        await channel.assertQueue(h.failed, { durable: true });
        await channel.bindQueue(h.failed, h.dlx, '');
        await channel.assertQueue(h.queue, {
          durable: true,
          deadLetterExchange: h.dlx,
        });
        await h.setup?.(channel);
      }
      reconnectAttempt = 0;
      ready = true;
      const names = HANDLERS.map((h) => h.queue).join(', ');
      logger.info(`[consumer] connected — ${HANDLERS.length} queue(s): ${names}`);
      return;
    } catch (err) {
      logger.warn(`[consumer] connect failed: ${err.message} — retrying in ${backoff()}ms`);
      await sleep(backoff());
      reconnectAttempt = Math.min(reconnectAttempt + 1, 10);
    }
  }
}

let tags = [];
async function subscribe() {
  const from = channel;
  tags = [];
  for (const h of HANDLERS) {
    if (shuttingDown || ending()) return;
    await from.prefetch(h.prefetch || 1);
    const { consumerTag } = await from.consume(h.queue, (msg) => onMessage(h, msg, from), { noAck: false });
    tags.push([from, consumerTag]);
  }
}
/** No more messages come. Those that came already go on. */
async function unsubscribe() {
  for (const [from, tag] of tags.splice(0)) { try { await from.cancel(tag); } catch { /* that line is down, so nothing comes over it either */ } }
}

async function subscribeAll() {
  if (shuttingDown) return;
  try {
    await connect();
    await subscribe();
  } catch (err) {
    logger.error(`[consumer] subscribe failed: ${err.message}`);
    setTimeout(subscribeAll, backoff());
  }
}

const inFlight = new Set();

// Publishing uses whatever channel is open now; acks must go to `from`, the
// channel that delivered the message, which may be gone after a reconnect.
const publish = (queue, content, options) => channel.sendToQueue(queue, content, options);

function onMessage(handler, msg, from) {
  if (!msg) return;
  // It was on its way when we stopped taking any.
  if (shuttingDown || ending()) { try { from.nack(msg, false, true); } catch { /* the broker has it anyway */ } return; }
  const work = run(handler, msg, from).finally(() => inFlight.delete(work));
  inFlight.add(work);
}

async function run(handler, msg, from) {
  const started = Date.now();
  let payload = {}, me = null;
  try {
    payload = JSON.parse(msg.content.toString() || '{}');
  } catch {
    logger.warn(`[consumer/${handler.queue}] unparseable — DLQ`);
    try { from.nack(msg, false, false); } catch {}
    return;
  }

  try {
    const [kind, ref] = handler.work(payload);
    me = signIn(kind, ref);
    const result = await handler.handle(payload, { publish, replyTo: msg.properties.replyTo, redelivered: msg.fields.redelivered });
    if (result?.ack === false) return;
    try { from.ack(msg); } catch {}
    logger.info(`[consumer/${handler.queue}] handled id=${payload.requestId || '-'} in ${Date.now() - started}ms`);
  } catch (err) {
    const permanent = err instanceof PermanentError;
    logger.error(`[consumer/${handler.queue}] ${permanent ? 'permanent' : 'transient'} error: ${err.message}`);
    try { from.nack(msg, false, !permanent); } catch {}
  } finally { me?.signOut(); }
}

// ── Shutdown ───────────────────────────────────────────────────

const WAIT_MS = Number(process.env.CARE_WAIT_MS ?? 7_000);
const part = takePart('sid-be-consumer', {
  rest: unsubscribe,
  // While there is no line, whoever opens the next one listens to it as well.
  goOn: () => { if (ready) subscribe().catch((err) => logger.error(`[consumer] subscribe failed: ${err.message}`)); },
});

// What is at work gets a few seconds to end. What is left goes back to the queue.
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`[consumer] ${signal} — draining`);
  const announced = ending() !== null;
  if (!announced) beginEnd(Date.now() + WAIT_MS);
  await unsubscribe();
  await part.finish(announced ? Math.min(WAIT_MS, 1_000) : WAIT_MS);
  beginClosing();
  for (const h of HANDLERS) h.shutdown?.();
  await Promise.race([Promise.allSettled([...inFlight]), sleep(4_000)]);
  part.left();
  try { if (channel)    await channel.close(); }    catch {}
  try { if (connection) await connection.close(); } catch {}
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

// ── Go ────────────────────────────────────────────────────────

logger.info('[consumer] boot');
up();                                // without a broker it is up as well, and goes on asking for one
part.follow();                       // before that: the log of a restart must not wait for a broker that is away
await subscribeAll();
await new Promise(() => {}); // block forever — shutdown() calls process.exit
