// Videos to watch, for the PC. They take the way of every line (services/queues): written down, sent, and
// sent again as long as the broker has not said that it has them.
// LIVE sessions bypass the queue entirely (direct WS "start").

import { db } from '../aiVideo/db.js';
import { publishLiveJob } from '../aiVideo/messageQueue.js';
import { forget, messageOf, put } from '../queues/messages.js';
import { updateSession } from './store.js';

/** The session waits from now on, and its message is written down in the same step. False: it can't be sent, now or later. */
export async function startWatching(session, payload) {
  db.transaction(() => { updateSession(session.id, { status: 'queued', error: null }); put('live', session.id, payload); }).immediate();
  if (await publishLiveJob(payload) || (process.env.RABBITMQ_URL && messageOf('live', session.id))) return true;
  forget('live', session.id);
  updateSession(session.id, { status: session.status });
  return false;
}
