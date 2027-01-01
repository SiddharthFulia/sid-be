// The queue `code_runs` in RabbitMQ. Every press is one message that stays until its run is over, also when this whole
// computer restarts. It carries nothing but the id. Which press is next isn't decided by the order of the messages but
// by who has waited (order.js); a message says that there is one more to do, and it is acknowledged when that one is over.
//
// The broker is somewhere else and may be away. Then nothing waits for it: the judge hears of new runs over the short
// way (wire.js), and looks by itself too.

import amqplib from 'amqplib';
import logger from '../../helpers/logger.js';
import { QUEUES } from './config.js';

export async function assertTopology(ch) {
  await ch.assertExchange(QUEUES.dlx, 'fanout', { durable: true });
  await ch.assertQueue(QUEUES.failed, { durable: true });
  await ch.bindQueue(QUEUES.failed, QUEUES.dlx, '');
  await ch.assertQueue(QUEUES.runs, { durable: true, deadLetterExchange: QUEUES.dlx });
}

// ── The API sends ───────────────────────────────────────────────

let ready = null, preparing = null;
async function channel() {
  const { getChannel } = await import('../aiVideo/messageQueue.js');
  const ch = await getChannel();
  if (!ch || ch === ready) return ch;
  preparing ??= assertTopology(ch).then(() => { ready = ch; }).finally(() => { preparing = null; });
  await preparing;
  return ch;
}
/** Nobody waits for it, and it never throws. */
export async function publish(id) {
  try {
    const ch = await channel();
    if (!ch) return false;
    ch.sendToQueue(QUEUES.runs, Buffer.from(JSON.stringify({ id })), { persistent: true, contentType: 'application/json', messageId: id });
    return true;
  } catch (err) { ready = null; logger.warn(`[judge] the broker did not take a message: ${err.message}`); return false; }
}

// ── The judge receives ──────────────────────────────────────────

const AT_ONCE = 20;
/**
 * A connection of its own that comes back by itself. heard(id): a message came. isOver(id): 'done', 'failed', or null while there
 * is still something to do. { settle(id): its run is over now, close() }
 */
export function receive({ heard, isOver, url = process.env.RABBITMQ_URL || '' }) {
  if (!url) { logger.info('[judge] no RABBITMQ_URL: runs come over the short way only'); return { settle() {}, close: async () => {}, here: () => false }; }
  let connection = null, over = false, tries = 0, again = null;
  const held = new Map();                              // id → [{ ch, msg }]
  const answer = ({ ch, msg }, how) => { try { if (how === 'failed') ch.nack(msg, false, false); else ch.ack(msg); } catch { /* the connection is gone, it comes again */ } };
  const later = () => {
    if (over || again) return;
    again = setTimeout(() => { again = null; begin(); }, Math.min(30_000, 500 * 2 ** Math.min(tries++, 6)));
    again.unref();
  };
  async function begin() {
    try {
      const mine = await amqplib.connect(url, { heartbeat: 30 });
      if (over) { await mine.close(); return; }
      connection = mine;
      mine.on('error', (err) => logger.warn(`[judge] broker: ${err.message}`));
      mine.on('close', () => { if (connection === mine) connection = null; held.clear(); if (!over) { logger.warn('[judge] the broker is gone, runs come over the short way'); later(); } });
      const ch = await mine.createChannel();
      ch.on('error', (err) => logger.warn(`[judge] channel: ${err.message}`));
      ch.on('close', () => { if (!over && connection === mine) mine.close().catch(() => {}); });
      await assertTopology(ch);
      await ch.prefetch(AT_ONCE);
      await ch.consume(QUEUES.runs, (msg) => {
        if (!msg) { mine.close().catch(() => {}); return; }      // the queue was deleted there
        let id = null;
        try { ({ id } = JSON.parse(msg.content.toString())); } catch { /* no message of ours */ }
        if (typeof id !== 'string') { answer({ ch, msg }, 'failed'); return; }
        const how = isOver(id);
        if (how) { answer({ ch, msg }, how); return; }
        held.set(id, [...(held.get(id) ?? []), { ch, msg }]);
        heard(id);
      }, { noAck: false });
      tries = 0;
      logger.info(`[judge] listening on ${QUEUES.runs}`);
    } catch (err) {
      if (!over) logger.warn(`[judge] the broker can't be reached: ${err.message}`);
      connection?.close().catch(() => {});
      connection = null;
      later();
    }
  }
  begin();
  return {
    here: () => connection !== null,
    settle(id, how) { for (const one of held.get(id) ?? []) answer(one, how); held.delete(id); },
    /** What isn't acknowledged goes back into the queue. */
    async close() { over = true; clearTimeout(again); const mine = connection; connection = null; try { await mine?.close(); } catch { /* it was gone already */ } },
  };
}
