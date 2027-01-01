// A check of the queue is a message like every other (services/queues): written down, sent until the broker has it, and
// done once. There is no job behind it, only the line it leaves in its history, so the consumer makes the row of one that
// was sent by a version without the table.

import { db } from '../aiVideo/db.js';
import { claim, giveBack, messageOf, put, settle } from '../queues/messages.js';
import { table } from '../queues/table.js';

const take = db.transaction((id, worker) => { if (!messageOf('keepalive', id)) put('keepalive', id); return claim('keepalive', id, worker); });
/** Like claim() in services/queues/messages.js. Null: nothing is written down yet, so it is done as it comes. */
export const claimCheck = (id, worker) => (table() ? take.immediate(id, worker) : null);
export const endCheck = (id, attempt, write) => settle('keepalive', id, { attempt, state: 'finished' }, write);
/** It went wrong on the way. The consumer tries it again. */
export const leaveCheck = (id, attempt) => { try { giveBack('keepalive', id, attempt); } catch { /* the database refuses everything: its time ends, then it is sent again */ } };
/** Given up by the consumer: it has given it back before, or it is at it without end. */
export const failCheck = (id, error) => { const m = messageOf('keepalive', id); if (m) settle('keepalive', id, { attempt: m.open ? m.attempt : null, state: 'failed', error }); };
