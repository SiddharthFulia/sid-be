// agent_runs queue handler: runs the agent chat outside the API process and
// sends every live event back on the caller's reply queue.

import { QUEUES, RUN } from '../services/swarm/config.js';
import { assertTopology } from '../services/swarm/queue.js';
import { executeRun, releaseActiveRuns } from '../services/swarm/executor.js';
import { sendSoon } from '../services/swarm/runs.js';

export default {
  queue:    QUEUES.runs,
  dlx:      QUEUES.dlx,
  failed:   QUEUES.failed,
  prefetch: RUN.concurrency,
  mostMs:   RUN.timeoutMs + 60_000,
  setup:    assertTopology,
  work:     ({ runId }) => (typeof runId === 'string' && /^[\w-]{1,100}$/.test(runId) ? ['chat', runId] : null),

  // The message says that there is work. Which run that is gets decided when a place is free (claimRun).
  async handle({ runId: asked }, { publish, replyTo, redelivered, began }) {
    const send = ({ runId: id, ...event }) => {
      if (replyTo) publish(replyTo, Buffer.from(JSON.stringify(event)), { correlationId: id, contentType: 'application/json' });
    };
    const enqueue = (queue, id, extra = {}) => publish(queue, Buffer.from(JSON.stringify({ runId: id, requestId: id })), {
      persistent: true, contentType: 'application/json', messageId: id, correlationId: id, replyTo, ...extra,
    });

    const { runId, next, retryInMs, released } = await executeRun(asked, { send, redelivered, any: true, began });
    // released = shutting down: a message for that run, which the next consumer takes up at once.
    const now = next || (released && runId);
    if (now) { try { enqueue(QUEUES.runs, now); } catch { sendSoon(now); } }       // the line is down: the API sends it with its next look
    if (retryInMs) enqueue(QUEUES.retry, runId, { expiration: String(Math.round(retryInMs)) });
  },

  shutdown: releaseActiveRuns,
};
