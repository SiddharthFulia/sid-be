// agent_runs queue handler: runs the agent chat outside the API process and
// sends every live event back on the caller's reply queue.

import { QUEUES, RUN } from '../services/swarm/config.js';
import { assertTopology } from '../services/swarm/queue.js';
import { executeRun, releaseActiveRuns } from '../services/swarm/executor.js';

export default {
  queue:    QUEUES.runs,
  dlx:      QUEUES.dlx,
  failed:   QUEUES.failed,
  prefetch: RUN.concurrency,
  setup:    assertTopology,
  work:     ({ runId }) => (typeof runId === 'string' && /^[\w-]{1,100}$/.test(runId) ? ['chat', runId] : null),

  async handle({ runId }, { publish, replyTo, redelivered }) {
    const send = ({ runId: id, ...event }) => {
      if (replyTo) publish(replyTo, Buffer.from(JSON.stringify(event)), { correlationId: id, contentType: 'application/json' });
    };
    const enqueue = (queue, id, extra = {}) => publish(queue, Buffer.from(JSON.stringify({ runId: id, requestId: id })), {
      persistent: true, contentType: 'application/json', messageId: id, correlationId: id, replyTo, ...extra,
    });

    const { next, retryInMs, released } = await executeRun(runId, { send, redelivered });
    if (next) enqueue(QUEUES.runs, next);
    if (retryInMs) enqueue(QUEUES.retry, runId, { expiration: String(Math.round(retryInMs)) });
    return { ack: !released };   // released = shutting down: leave it unacknowledged so the broker redelivers it
  },

  shutdown: releaseActiveRuns,
};
