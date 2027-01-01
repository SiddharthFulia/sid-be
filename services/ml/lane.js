// The slots of the server: one child process (workers/mlRun.js) for each run at work, and for a run with a file for one
// turn. How many there may be at the same time says slots.js. It is made when somebody's turn comes and ended after it, so nothing of it is there while nobody trains.
// What it does to itself can't hurt the API: its memory is watched from inside and ends it, its time is
// watched from here.

import { pathToFileURL } from 'url';
import logger from '../../helpers/logger.js';
import { startChild, whenOver } from './child.js';
import { LIMITS, PIECES, SERVER, trainMs } from './config.js';
import { read } from './large.js';
import { Lane, addLane, lookSoon } from './line.js';
import { fileOf } from './models.js';
import { serverSlots } from './slots.js';
import { tables } from './schema.js';

const there = (body) => { if (!body) throw new Error('its file is missing'); return body; };
/** The numbers of a run, for its child. */
async function dataFor(run) {
  const { p } = tables(), input = p.input.get({ id: run.id });
  if (run.kind === 'none') return { kind: 'none' };
  if (run.kind === 'set') return { kind: 'set', set: { id: run.setId, ...JSON.parse(run.options) } };
  if (run.kind === 'own') return { kind: 'own', pack: there(await read('inputs', run.id)) };
  if (run.kind === 'dataset') { const { head, recipe } = p.rows.get({ id: run.datasetId }); return { kind: 'dataset', pack: there(await read('rows', run.datasetId)), columns: JSON.parse(head), recipe: JSON.parse((input?.head || recipe) ?? 'null') }; }
  const keep = p.keep.get({ id: run.id });
  return { kind: 'file', info: { ...JSON.parse(input.head), rows: run.rows, parts: run.parts, d: run.columns }, passes: run.passes, resume: keep ? { at: [keep.pass, keep.part], body: there(await read('keeps', keep.file)) } : null };
}

const server = new Lane('server', SERVER);
let closing = false, resting = false;
/** Before a restart: nobody new begins, what is at work goes on and may end, whoever waits keeps the turn. */
export const restServer = (on = true) => { resting = on; lookSoon(); };
server.work = { free: () => (closing || resting ? 'rests' : null), slots: serverSlots, start: (run) => work(server.begin(run)) };
addLane(server);

function work(job) {
  const { run } = job, left = job.left(), child = startChild();
  let said = '', out = null, kept = false, last = false, begun = false;
  const send = (message) => { if (child.connected) child.send(message, () => {}); };
  const kill = () => { clearTimeout(out); child.kill('SIGKILL'); };
  /** After so long it is ended the hard way, and `then` says what that means. */
  const within = (ms, then) => { clearTimeout(out); out = setTimeout(() => { child.kill('SIGKILL'); then(); }, ms); };

  job.hand = {
    pid: child.pid,
    // Before it has begun there is nothing to wait for, unless it goes on after a pause.
    stop() { send({ type: 'stop' }); within(begun || job.goesOn ? SERVER.stopMs : 0, () => job.stopped()); },
    // What was learned since it was last kept is lost when it doesn't answer, and only that.
    pause() { if (kept) return; kept = true; send({ type: 'pause' }); within(PIECES.stillMs, () => job.letGo()); },
    kill,
  };
  child.stderr.on('data', (text) => { if (said.length < 20_000) said += text; });
  child.on('error', (err) => { logger.error('Machine learning: the child process', err.code ?? err.message); job.failed('FAILED'); });
  whenOver(child, (code, signal) => {
    clearTimeout(out);
    if (job.ended || last) return;
    // Whoever restarts this server may have ended its children too. That is no fault of the run.
    if (closing && !job.stopping) { job.letGo('restart'); return; }
    const memory = /ML:MEMORY|heap out of memory|allocation failed/i.test(said);
    // Only how it ended: what a model says could hold numbers of the data.
    if (!job.stopping) logger.warn(`Machine learning: the training of ${run.model} ended with ${signal ?? code}${memory ? ', too much memory' : ''}`);
    job.failed(memory ? 'MEMORY' : 'FAILED');
  });
  child.on('message', (message) => {
    if (job.ended) return;
    if (message.type === 'ready') { begun = true; if (!job.stopping && !kept) within(left + 5000, () => job.failed('TIMEOUT')); job.started(message); } else if (message.type === 'progress') job.progress(message);
    else if (message.type === 'ask') job.next(message.pass, message.part).then((pack) => { if (!job.ended) send({ type: 'piece', pack: pack ?? null }); });
    else if (message.type === 'kept') { last = message.final; job.kept(message.at, Buffer.from(message.body)).then(() => { if (message.final) job.letGo(); }); } else if (message.type === 'done') job.done(message);
    else if (message.type === 'failed') { if (message.why && process.env.NODE_ENV === 'test') logger.warn(`Machine learning: ${message.why}`); job.failed(message.code, message.words); }
  });
  // Nothing was trained yet, so that is no fault of the order: once more from its place in the line, and then it is said.
  within(SERVER.startMs, () => { if (job.run.attempt < SERVER.attempts) job.letGo('busy'); else job.failed('BUSY'); });
  // What is left for the training itself. A run in pieces counts from its first turn on, so it gets the whole.
  const train = trainMs(left) + (job.file ? job.before : 0);
  dataFor(run).then((data) => {
    if (job.ended) return;
    // Nothing was begun yet, so there is nothing to wait for.
    if (job.stopping && !job.goesOn) { job.stopped(); return; }
    if (job.leaving) { job.letGo(); return; }
    send({ type: 'start', job: { file: pathToFileURL(fileOf(run.model)).href, params: JSON.parse(run.params), way: run.way, seed: run.seed, look: !!run.look, lookCells: LIMITS.lookCells, frameBytes: LIMITS.eventBytes / 2, stateBytes: LIMITS.stateBytes, keepBytes: LIMITS.keepBytes, memoryBytes: SERVER.memoryBytes, lifeMs: left + SERVER.startMs + 15_000, keepMs: PIECES.keepMs, budget: { ms: train, bytes: SERVER.planBytes }, data, test: process.env.NODE_ENV === 'test' } });
  }).catch((err) => { if (job.ended) return; logger.error('Machine learning: a run could not be started', err.code ?? err.message); job.failed('FAILED'); });
}

/** The API ends: a run with a file keeps what it has learned, any other begins anew with the next start. */
export async function closeServer(ms = 4000) {
  closing = true;
  await Promise.all(server.jobs.map((job) => closeOne(job, ms)));
}
async function closeOne(job, ms) {
  if (job.stopping || (job.file && !job.leaving)) {
    job.leave('restart');                                              // nothing for one that was told to stop: it has these seconds for its scores
    for (const until = Date.now() + ms; !job.ended && Date.now() < until;) await new Promise((r) => { setTimeout(r, 20); });
  }
  // One that has just ended still writes its model down.
  for (const until = Date.now() + ms; job.ended && server.jobs.includes(job) && Date.now() < until;) await new Promise((r) => { setTimeout(r, 20); });
  if (!job.ended && job.stopping) job.stopped();
  if (!job.ended) { job.ended = true; job.window?.close(); job.hand.kill(); }
}
