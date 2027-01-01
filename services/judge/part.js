// The judge's part in a restart that waits until what is at work has ended (scripts/care.sh). The other programs take
// theirs with takePart() in services/care/restart.js. That one opens the database of the site, and this process never
// does. So the judge does the two things the script needs: it says who it is, and it stops beginning when it is asked to.
//
// What goes back into the line stands in the judge's own file. So there is no list of it here, and nothing to follow.

import logger from '../../helpers/logger.js';
import { get, isJob, put } from '../care/work/files.js';
import { PROCESS } from './atWork.js';

const LOOK_MS = 500;
const LONGEST_MS = 5 * 60_000;                         // no order to end may take longer
const FORGOTTEN_MS = Number(process.env.CARE_FORGOTTEN_MS ?? 60_000);      // so long after its time nobody has come: it goes on as if nothing had been

/** rest(on): nothing new begins, and goes on again. busy(): how many are at work. */
export function takePart({ rest, busy }) {
  const since = new Date().toISOString();
  let told = '', timer = null;
  const say = (more) => {
    const card = { pid: process.pid, since, ending: false, ...more }, text = JSON.stringify(card);
    if (text === told) return;
    try { put(`process-${PROCESS}.json`, card); told = text; } catch (err) { logger.warn(`[judge] its card could not be written: ${err.code ?? err.message}`); }
  };
  process.on('SIGUSR2', () => {
    const order = get('restart.json'), until = Date.parse(order?.until), now = Date.now();
    if (timer || order?.mode !== 'normal' || !isJob(order.job) || !(until > now) || until > now + LONGEST_MS) return;
    logger.info('[judge] a restart is coming: what is at work may end, nothing new begins');
    const ending = { ending: true, endingSince: new Date(now).toISOString(), until: new Date(until).toISOString() };
    const look = () => {
      if (Date.now() <= until + FORGOTTEN_MS) { say({ ...ending, left: busy() }); return; }
      logger.warn('[judge] nobody came to restart it, it goes on');
      clearInterval(timer);
      timer = null;
      rest(false);
      say();
    };
    rest(true);
    timer = setInterval(look, LOOK_MS);
    look();
  });
  say();                                               // only now: whoever reads the card may send the signal
}
