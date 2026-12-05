// RabbitMQ publisher for Sentinel UPLOAD jobs (contract §6). Rides the
// shared connection/channel owned by services/aiVideo/messageQueue.js —
// one connection per process keeps us under CloudAMQP's 40-connection cap.
// LIVE sessions bypass the queue entirely (direct WS "start").

import { getChannel } from '../aiVideo/messageQueue.js';
import logger from '../../helpers/logger.js';

export const QUEUE_LIVE_PROCESS = 'live.process';

const PUBLISH_MAX_ATTEMPTS = 3;
const PUBLISH_RETRY_BASE_MS = 200;

export async function publishLiveProcess(payload) {
  const body = Buffer.from(JSON.stringify({ ...payload, enqueuedAt: Date.now() }));
  let lastErr = null;
  for (let attempt = 1; attempt <= PUBLISH_MAX_ATTEMPTS; attempt++) {
    const ch = await getChannel();
    if (!ch) { lastErr = 'broker unavailable'; break; }
    try {
      // assertQueue is idempotent — cheap insurance that survives channel
      // recycles without needing our own "asserted" bookkeeping.
      await ch.assertQueue(QUEUE_LIVE_PROCESS, { durable: true });
      const ok = ch.sendToQueue(QUEUE_LIVE_PROCESS, body, {
        persistent: true,
        contentType: 'application/json',
      });
      if (ok) {
        if (attempt > 1) logger.info(`RabbitMQ live.process publish recovered on attempt ${attempt}`);
        return true;
      }
      lastErr = 'backpressure';
    } catch (err) {
      lastErr = err.message;
    }
    if (attempt < PUBLISH_MAX_ATTEMPTS) {
      await new Promise(r => setTimeout(r, PUBLISH_RETRY_BASE_MS * Math.pow(2, attempt - 1)));
    }
  }
  logger.error(`RabbitMQ live.process publish failed after ${PUBLISH_MAX_ATTEMPTS} attempts: ${lastErr}`);
  return false;
}
