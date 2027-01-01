// The beginning and the end of this section, for server.js.

import logger from '../../helpers/logger.js';
import { emptyLog } from '../overwriting.js';
import { adoptRunning } from './card.js';
import { AGED_MS, DAY, PIECES, SERVER, SETTINGS } from './config.js';
import { logLine } from './facts.js';
import { close } from './job.js';
import { closeServer, restServer } from './lane.js';
import { closeLanes, knewFiles, lanes, look, setLearning } from './line.js';
import { restorePlaces } from './ownerActs.js';
import { makeOwnerTables } from './ownerTables.js';
import { stepsOf } from './plan.js';
import { onceOpen, tables } from './schema.js';
import { Diary, clear } from './store.js';
import { note } from './stream.js';

/** What was running when the last process ended. The PC goes on with its run, a child of the server has died with it. */
function recover() {
  const { q } = tables();
  for (const run of q.working.all({ lane: 'server' })) {
    if (run.why === 'stop') { close(run, { status: 'stopped' }); continue; }
    if (run.attempt >= (run.kind === 'file' ? PIECES.attempts : SERVER.attempts)) { close(run, { status: 'failed', code: 'INTERRUPTED' }); continue; }
    q.again.run({ id: run.id, at: run.queuedAt, late: run.late, attempt: run.attempt, pauses: 0 });
    const diary = new Diary(run.id);
    logLine(diary, 'gave', { why: 'restart' });
    note(diary, 'run.queued', { ...lanes.server.placeOf(run.id), where: 'server', why: 'restart' });
  }
  for (const lane of Object.values(lanes)) for (const run of lane.rows()) q.setStatus.run({ id: run.id, from: 'feeding', status: 'queued' });
  adoptRunning();
}
/**
 * How fast it goes here, from the runs of the last days. Their steps are counted anew: what stands in the table is what
 * cost() said on that day, and when a model gets better costs its old runs would teach a wrong pace. So no number of the
 * costs has to be kept, and nobody has to think of one.
 */
export async function learnPace() {
  const runs = tables().q.lately.all({ from: Date.now() - 7 * DAY }).reverse(), steps = [];
  for (const run of runs) steps.push(await stepsOf(run).catch(() => 0));
  runs.forEach(({ lane, model, ms }, i) => lanes[lane].pace.learn(model, steps[i], ms));
}
/** Who was served last, and how fast files came in: both decide where everybody stands and what wait they hear, so a restart must not forget them. */
function remember() {
  const { q } = tables(), now = Date.now(), served = q.servedLately.all({ from: now - AGED_MS });
  for (const lane of Object.values(lanes)) lane.knew(served.filter((run) => run.lane === lane.name));
  knewFiles(q.filesLately.all({ from: now - 7 * DAY }));
}
/**
 * Without a good copy of the database the section stays off at the start, and comes with one of the next requests. What the
 * process before left at work must not stand there as running for ever.
 */
function takeUp() {
  try {
    restorePlaces();
    remember();
    setLearning(true);
    learnPace().catch((err) => logger.error('Machine learning: how long the last runs took could not be read', err.code ?? err.message)).finally(() => setLearning(false));
    recover();
    clear();
    // The last process may have ended before it came to that.
    tables().log.empty(); emptyLog();
    look();
  } catch (err) { logger.error('Machine learning: the line could not be taken up again', err.code ?? err.message); }
}
/** Before the port opens: new columns, tables and indexes. That can hold up everything for a moment, and here nobody waits yet. */
export const prepareMl = () => makeOwnerTables();
/** Once the server listens. */
export function startMl() {
  if (SETTINGS.length) logger.info(`Machine learning: the environment sets ${SETTINGS.map((s) => `${s.name} to ${s.value} (standard ${s.standard})`).join(', ')}`);
  onceOpen(takeUp);
}
/** In the minutes before a restart: the server begins no new run, and nothing is ended for it. false takes it back. */
export const restMl = (on = true) => restServer(on);
/** Before the process ends. Streams are closed by the controller. */
export async function stopMl() {
  try { await closeServer(); } catch (err) { logger.error('Machine learning: the end was not orderly', err.code ?? err.message); }
  closeLanes();
}
