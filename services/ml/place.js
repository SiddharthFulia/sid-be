// Where a run trains when its visitor left that open (`where: 'auto'`, README.md, "Where it trains"): at first, and again
// while it waits, when the other place would be done clearly sooner or its own place is gone. And how any run changes
// its place.

import logger from '../../helpers/logger.js';
import { card } from './card.js';
import { MlError } from './errors.js';
import { logLine } from './facts.js';
import { timeLeft } from './limits.js';
import { lanes, lookSoon, onLook } from './line.js';
import { planFor } from './plan.js';
import { tables } from './schema.js';
import { Diary, changeLine, dropEvents } from './store.js';
import { note } from './stream.js';

const MINUTE = 60_000;
export const PLACES = ['server', 'gpu'];
export const otherThan = (lane) => (lane === 'gpu' ? 'server' : 'gpu');
/** A place that is busy for now is counted as so much later, and one without memory, which can last for hours, as later still. One that is off is never done. */
const LATER = { busy: 5 * MINUTE, memory: 30 * MINUTE, warm: 2 * MINUTE, rests: MINUTE, off: Infinity, closed: Infinity };
const GAIN = { ms: 20_000, part: 1 / 3, moves: 2 };

// ── When it would be done ───────────────────────────────────────

/** In how many ms a run is done there that waits so long first. A file that takes several turns stands in the line again after each of them. */
function doneAfter(lane, run, wait) {
  const rest = lane.rest(run), turns = run.kind === 'file' ? Math.max(0, Math.ceil(rest / lane.numbers.sliceMs) - 2) : 0;
  return (LATER[lane.blocked()] ?? 0) + wait + rest + turns * lane.look().last;
}
/** The same for one that isn't in this line: a new one, or one from the other place. */
export const doneIn = (name, run) => { const lane = lanes[name]; return doneAfter(lane, run, lane.waitAs(run)); };

// When no place can take it, the visitor hears of the one that comes closer: what they could change says more than a
// place that is off, and a line that is full for now more than a run that is too large.
const FAR = new Set(['PLACE_OFF', 'GPU_OFF', 'NO_MODEL']), LARGE = new Set(['TOO_BIG', 'UNFIT']);
const closeness = ({ code, more }) => (FAR.has(code) ? 0 : LARGE.has(code) ? 1 + Math.min(0.9, (more.data?.rows ?? 0) / 1e9) : 2);
/** refused: { server: MlError, gpu: MlError } */
export const closest = (refused) => Object.values(refused).reduce((best, one) => (closeness(one) > closeness(best) ? one : best));

// ── From one line into the other ────────────────────────────────

const WAITS = new Set(['queued', 'feeding']);
const json = (text) => (text ? JSON.parse(text) : null);
/** What the order of this run was, for another place. Own numbers were looked at when it was made. */
function orderOf(run, where, input) {
  const order = { model: run.model, where, params: json(run.params), way: run.way, look: !!run.look, passes: run.passes || null }, set = json(run.options);
  const data = run.kind === 'set' ? { kind: 'set', set: run.setId, rows: set.rows, seed: set.seed, noise: set.noise }
    : run.kind === 'file' ? { kind: 'file', rows: run.rows, d: run.columns, parts: run.parts, classes: input.classes, target: input.target, stats: input.stats }
      : run.kind === 'none' ? { kind: 'none' } : { kind: 'known', what: { kind: run.kind, rows: run.rows, columns: run.columns, classes: run.classes } };
  return [order, data];
}
/**
 * The same order in the other line. What was learned here is of no use there, so it begins anew. still(run) throws when
 * the run may not be moved any more, and is asked again after everything that took time. turn: where it stands there.
 */
export async function moveTo(run, where, { still, turn, auto = 0, moves = run.moves }) {
  const { id, lane } = run, { p } = tables(), input = p.input.get({ id });
  const [order, data] = orderOf(run, where, run.kind === 'file' ? json(input?.head) : null), plan = await planFor(order, data, card());
  still();
  // The one step that can fail comes first: then the run is still where it was, with all it had.
  changeLine(id, { lane: where, at: turn, auto, moves, passes: plan.passes, ops: plan.ops, bytes: input ? input.head.length + input.bytes : 0, look: plan.look });
  lanes[lane].forget(id);
  const diary = new Diary(id);
  dropEvents(id, diary.seq).catch((err) => logger.warn('Machine learning: the old curves of a run that was moved stay until it begins', err.code ?? err.message));
  note(diary, 'run.queued', { ...lanes[where].placeOf(id), where, why: 'moved' });
  logLine(diary, 'moved', { from: lane, to: where });
}

// ── By itself ───────────────────────────────────────────────────

const refused = new Map();                                              // run → until when the other place isn't asked again
let busy = false;
/** Nobody is moved who has begun, but for one without a file that the PC had to give back: it begins anew wherever it is. */
const hasBegun = (run) => run.startedAt !== null && !(run.lane === 'gpu' && run.kind !== 'file' && run.pauses > 0);
/** The one for whom a move brings the most, or null. */
function bestMove(now) {
  let best = null;
  for (const name of PLACES) {
    const lane = lanes[name], other = lanes[otherThan(name)], gone = LATER[lane.blocked()] === Infinity;
    if (LATER[other.blocked()] === Infinity || other.rows().length >= other.numbers.queue) continue;
    // Right after a start nobody is moved because the PC hasn't spoken yet.
    if (lane.work.isUnknown?.()) continue;
    const { list, free } = lane.look();
    for (let i = 0; i < list.length; i++) {
      const run = list[i];
      if (!run.auto || hasBegun(run) || run.pass + run.part > 0 || refused.get(run.id) > now) continue;
      // Somebody whose pieces are on their way stays, and nobody is sent to and fro. But a place that is gone holds nobody.
      if (!gone && (lane.aheadOf(run.id)?.window.begun || run.moves >= GAIN.moves)) continue;
      const there = doneIn(otherThan(name), run), here = gone ? Infinity : doneAfter(lane, run, free[i]), gain = here - there;
      if (gain > Math.max(GAIN.ms, gone ? 0 : here * GAIN.part) && (!best || gain > best.gain)) best = { run, where: otherThan(name), gain };
    }
  }
  return best;
}
/** One move at most, with each look at the lines. */
async function balance() {
  if (busy) return;
  const now = Date.now(), best = bestMove(now);
  if (!best) return;
  busy = true;
  const { run, where } = best, { q } = tables();
  try {
    if (timeLeft(run.owner, where, run.ipHash) <= 0) throw new MlError(429, 'TIME_USED', 'No time left there.');
    const still = () => { const is = q.runById.get({ id: run.id }); if (!is || !WAITS.has(is.status) || is.lane !== run.lane || !is.auto || hasBegun(is)) throw new MlError(409, 'NOT_NOW', 'It has changed meanwhile.'); };
    await moveTo(run, where, { still, turn: run.queuedAt, auto: 1, moves: run.moves + 1 });
    lookSoon();
  } catch (err) {
    refused.set(run.id, now + 10 * MINUTE);
    if (refused.size > 1000) refused.delete(refused.keys().next().value);
    if (!(err instanceof MlError)) logger.error('Machine learning: a run could not change its place', err.code ?? err.message);
  } finally { busy = false; }
}
onLook(() => { balance().catch((err) => logger.error('Machine learning: the two lines could not be compared', err.code ?? err.message)); });
/** For one that is to run here or there, whoever's order it is: { id, owner, ipHash, … } as its line would be. */
export const asNew = ({ owner, ip }, plan) => ({ id: '~', owner, ipHash: ip, queuedAt: Date.now(), ms: 0, pass: 0, part: 0, ...plan });
