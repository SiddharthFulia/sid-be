// Settings, Queues: every line with its messages, behind the vault. What they hold is in services/queues/README.md.
//
//   GET  /admin/queues/lines?since=                     -> { lines: [Line], since, messages }
//   GET  /admin/queues/messages?queue=&state=&q=&before= -> { items: [Message], next }
//   GET  /admin/queues/messages/:id                     -> { message }, with `body` and the whole `order`
//   GET  /admin/queues/live?since=&queue=&state=&q=     -> text/event-stream: first { whole: true, lines, since, messages, items, next },
//                                                          then what changed, at most once a second: { lines, items, gone }
//   POST /admin/queues/messages/:id/again | /out        -> { message }
//   POST /admin/queues/lines/:queue/empty               -> { out, left, removed, line }: orders taken out, those that wait all the
//                                                          same, messages the broker threw away (null: it didn't say)

import { refuse } from '../../helpers/refuse.js';
import { success } from '../../helpers/res_helper.js';
import { again, out } from '../../services/queues/messages.js';
import { emptyLine, givenUp, sendAgain } from '../../services/queues/send.js';
import { NAMES, STATES, canEmpty, dayOf, lineNow, lines, one, page, watch } from '../../services/queues/view.js';
import { stopForOwner, stopWaiting } from '../../services/swarm/queue.js';

const BEAT_MS = 15_000, MOST_WAITING = 1024 * 1024;
const text = (v) => (typeof v === 'string' && v && v.length <= 200 ? v : null);
const sinceOf = (req) => dayOf(Number(text(req.query.since) ?? NaN));
/** What is asked for, or the answer that it is no question. */
function filterOf(req, res) {
  const { queue, state, q } = Object.fromEntries(['queue', 'state', 'q'].map((k) => [k, text(req.query[k])]));
  if ((queue && !NAMES.includes(queue)) || (state && !STATES.includes(state))) { refuse(res, 400, 'NO_SUCH', 'There is no such line or state.'); return null; }
  return { queue, state, q };
}
const quiet = (res) => res.set('Cache-Control', 'no-store');

export const getLines = async (req, res) => { quiet(res); return success(res, await lines(sinceOf(req))); };
export function getMessages(req, res) { quiet(res); const filter = filterOf(req, res); return filter && success(res, page({ ...filter, before: text(req.query.before) })); }
const gone = (res) => refuse(res, 404, 'NO_MESSAGE', 'That message is not there any more.');
export function getMessage(req, res) { quiet(res); const message = one(req.params.id); return message ? success(res, { message }) : gone(res); }

const press = (doing, sorry) => (req, res) => {
  quiet(res);
  const { id } = req.params, was = one(id);
  if (!was) return gone(res);
  if (was.own && !was.can.length) return refuse(res, 409, 'NOT_NOW', sorry);
  const done = was.own ? doing === out && stopForOwner(was.job) : doing(Number(id));
  if (done === null) return gone(res);
  if (!done) return refuse(res, 409, 'NOT_NOW', sorry);
  if (doing === out && !was.own) givenUp(was.queue, was.job);      // a film waits for its shots
  sendAgain();
  return success(res, { message: one(id) });
};
export const postAgain = press(again, 'Only one that failed or was taken out can be tried again.');
export const postOut = press(out, 'Only one that waits or is at work can be taken out.');

/** Everything that waits in a line. What somebody works on goes on. */
export async function postEmpty(req, res) {
  quiet(res);
  const { queue } = req.params;
  if (!NAMES.includes(queue)) return refuse(res, 404, 'NO_LINE', 'There is no such line.');
  if (!canEmpty(queue)) return refuse(res, 409, 'NOT_NOW', 'This line can not be emptied from here.');
  const done = { left: 0, removed: null, ...(queue === 'agents' ? stopWaiting() : await emptyLine(queue)) };
  return success(res, { ...done, line: lineNow(queue, sinceOf(req)) });
}

export async function getLive(req, res) {
  const filter = filterOf(req, res);
  if (!filter) return;
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  let stop = null, over = false;
  const beat = setInterval(() => res.write(':\n\n'), BEAT_MS);
  res.once('close', () => { over = true; clearInterval(beat); stop?.(); });
  // Whoever doesn't read for so long gets cut off, and the whole again when they come back.
  stop = await watch({ since: sinceOf(req), ...filter }, (news) => { if (res.writableLength > MOST_WAITING) res.destroy(); else if (!res.writableEnded) res.write(`data: ${JSON.stringify(news)}\n\n`); });
  if (over) stop();
}
