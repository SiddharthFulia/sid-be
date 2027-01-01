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

// ── The line to the broker ─────────────────────────────────────
//
// There is one at a time. keep() opens it and waits for its end. Whatever goes wrong with it, while it is set up or
// later (the connection, only its channel, a queue that is taken away), closes the whole of it, and then the next one is
// opened. So there are never two sets of consumers, and never none that looks like one.

let line = null, shuttingDown = false, leave = null;
const leaving = new Promise((r) => { leave = r; });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Twice as long after each try: 1 s, 2 s, 4 s ... A shutdown doesn't wait for it. */
const pause = (tries, most) => Promise.race([sleep(Math.min(1000 * 2 ** tries, most)), leaving]);

async function open() {
  const connection = await amqplib.connect(URL, { heartbeat: 30, timeout: 15_000 });      // the heartbeat only begins after the greeting
  const me = { connection, channel: null, tags: new Map(), busy: Promise.resolve() };
  me.broken = new Promise((_, no) => { me.end = (why) => no(new Error(why)); });
  me.broken.catch(() => {});
  connection.on('error', (err) => logger.error(`[consumer] connection error: ${err.message}`));
  connection.on('close', () => me.end('the connection was closed'));
  return me;
}
/** Every queue with what belongs to it. They are there already as a rule, then nothing happens. */
async function setUp(me) {
  me.channel = await me.connection.createChannel();
  me.channel.on('error', (err) => logger.error(`[consumer] channel error: ${err.message}`));
  me.channel.on('close', () => me.end('the channel was closed'));
  for (const h of HANDLERS) {
    await me.channel.assertExchange(h.dlx, 'fanout', { durable: true });
    await me.channel.assertQueue(h.failed, { durable: true });
    await me.channel.bindQueue(h.failed, h.dlx, '');
    await me.channel.assertQueue(h.queue, { durable: true, deadLetterExchange: h.dlx });
    await h.setup?.(me.channel);
  }
}

// One after the other, so that taking messages and taking none any more don't get in each other's way.
const inTurn = (me, fn) => (me.busy = me.busy.catch(() => {}).then(fn));
const subscribe = (me) => inTurn(me, async () => {
  for (const h of HANDLERS) {
    if (me.tags.has(h) || shuttingDown || ending()) continue;
    await me.channel.prefetch(h.prefetch || 1);
    const { consumerTag } = await me.channel.consume(h.queue, (msg) => (msg ? onMessage(h, msg, me.channel) : me.end(`${h.queue} was taken away`)), { noAck: false });
    me.tags.set(h, consumerTag);
  }
});
/** No more messages come. Those that came already go on. */
const unsubscribe = (me) => inTurn(me, async () => {
  for (const [h, tag] of me.tags) { me.tags.delete(h); try { await me.channel.cancel(tag); } catch { /* that line is down, so nothing comes over it either */ } }
});

async function keep(first) {
  for (let tries = 0; !shuttingDown;) {
    let me = null, since = Date.now();
    try {
      me = await open();
      await Promise.race([setUp(me), me.broken]);
      line = me;
      since = Date.now();
      logger.info(`[consumer] connected — ${HANDLERS.length} queue(s): ${HANDLERS.map((h) => h.queue).join(', ')}`);
      await Promise.race([subscribe(me), me.broken]);
      first();
      await me.broken;
    } catch (err) {
      if (shuttingDown) return;
      if (me && Date.now() - since > 60_000) tries = 0;
      logger.warn(`[consumer] no line to the broker (${err.message}). The next try comes in ${Math.min(2 ** tries, 30)} s`);
    }
    line = null;
    // A try that failed halfway leaves an open connection otherwise, and the broker allows only so many.
    try { me?.connection.close().catch(() => {}); } catch { /* it is closed */ }
    await pause(tries, 30_000);
    tries = Math.min(tries + 1, 10);
  }
}

// ── One message ────────────────────────────────────────────────

const inFlight = new Set();

// Publishing uses whatever channel is open now; acks must go to `from`, the
// channel that delivered the message, which may be gone after a reconnect.
const publish = (queue, content, options) => line.channel.sendToQueue(queue, content, options);

function onMessage(handler, msg, from) {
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
  rest: async () => { if (line) await unsubscribe(line); },
  goOn: () => { if (line) subscribe(line).catch((err) => logger.error(`[consumer] subscribe failed: ${err.message}`)); },
});

// What is at work gets a few seconds to end. What is left goes back to the queue.
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  leave();
  logger.info(`[consumer] ${signal} — draining`);
  const announced = ending() !== null;
  if (!announced) beginEnd(Date.now() + WAIT_MS);
  if (line) await unsubscribe(line);
  await part.finish(announced ? Math.min(WAIT_MS, 1_000) : WAIT_MS);
  beginClosing();
  for (const h of HANDLERS) h.shutdown?.();
  await Promise.race([Promise.allSettled([...inFlight]), sleep(4_000)]);
  part.left();
  try { await line?.channel.close(); } catch { /* it is closed */ }
  try { await line?.connection.close(); } catch { /* it is closed */ }
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

// ── Go ────────────────────────────────────────────────────────

logger.info('[consumer] boot');
up();                                // without a broker it is up as well, and goes on asking for one
part.follow();                       // before the line to the broker: after a restart it says that nothing more comes, also when there is none
await new Promise(keep);
await new Promise(() => {}); // block forever — shutdown() calls process.exit
