// The judge's part in a restart that waits until what is at work has ended (scripts/care.sh). The other programs take
// theirs with takePart() in services/care/restart.js. That one opens the database of the site, and this process never
// does. So the judge does here what is needed: it says who it is, stops beginning when it is asked to, and tells the log
// of the restart what became of the programs that ran.
//
// What goes back into the line stands in the judge's own file. So there is no list of it here, and nothing to follow.

import logger from '../../helpers/logger.js';
import { idOf } from '../care/work/atwork.js';
import { get, isJob, put, tell } from '../care/work/files.js';
import { KIND, PROCESS, atWork } from './atWork.js';
import { runOf } from './store.js';

const LOOK_MS = 500;
const LONGEST_MS = 5 * 60_000;                         // no order to end may take longer
const FORGOTTEN_MS = Number(process.env.CARE_FORGOTTEN_MS ?? 60_000);      // so long after its time nobody has come: it goes on as if nothing had been

/**
 * rest(on): nothing new begins, and goes on again. busy(): how many are at work.
 * Gives back { left() }, for the end of the process: what could not finish went back into the line.
 */
export function takePart({ rest, busy }) {
  const since = new Date().toISOString();
  let told = '', timer = null, job = null;
  const open = new Map();                              // the programs that ran when the order came: ref → id
  const say = (more) => {
    const card = { pid: process.pid, since, ending: false, ...more }, text = JSON.stringify(card);
    if (text === told) return;
    try { put(`process-${PROCESS}.json`, card); told = text; } catch (err) { logger.warn(`[judge] its card could not be written: ${err.code ?? err.message}`); }
  };
  const log = (line) => { try { tell(job, line); } catch (err) { logger.warn(`[judge] the log of the restart: ${err.code ?? err.message}`); } };
  const over = () => {
    const here = new Set(atWork().running.map((r) => r.ref));
    for (const [ref, id] of open) if (!here.has(ref)) {
      const state = { queued: 'gave-back', running: 'gave-back', failed: 'failed' }[runOf(ref)?.status] ?? 'finished';
      open.delete(ref);
      log({ step: 'item', of: PROCESS, id, state });
    }
  };
  process.on('SIGUSR2', () => {
    const order = get('restart.json'), until = Date.parse(order?.until), now = Date.now();
    if (timer || order?.mode !== 'normal' || !isJob(order.job) || !(until > now) || until > now + LONGEST_MS) return;
    logger.info('[judge] a restart is coming: what is at work may end, nothing new begins');
    const ending = { ending: true, endingSince: new Date(now).toISOString(), until: new Date(until).toISOString() };
    const look = () => {
      try { over(); } catch (err) { logger.warn(`[judge] what ended could not be read: ${err.code ?? err.message}`); }
      if (Date.now() <= until + FORGOTTEN_MS) { say({ ...ending, left: busy() }); return; }
      logger.warn('[judge] nobody came to restart it, it goes on');
      clearInterval(timer);
      timer = null;
      rest(false);
      say();
    };
    job = order.job;
    open.clear();
    const { running } = atWork();
    log({ step: 'affected', of: PROCESS, items: running.map(({ ref, at, progress }) => ({ id: idOf('program', ref), kind: 'program', label: KIND.label, where: KIND.where, startedAt: new Date(at).toISOString(), progress: Math.round(progress * 100) / 100, normal: KIND.normal, force: KIND.force })) });
    for (const { ref } of running) { const id = idOf('program', ref); open.set(ref, id); log({ step: 'item', of: PROCESS, id, state: 'finishing' }); }
    rest(true);
    timer = setInterval(look, LOOK_MS);
    look();
  });
  say();                                               // only now: whoever reads the card may send the signal
  return { left() { clearInterval(timer); if (open.size) over(); } };
}
