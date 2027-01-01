// From the press of a button to what the PC made of it. A press is a job with a log, as the ones of the server
// are; the order goes out on the line (line.js), and what the PC says about it becomes lines of the job.
//
// One job for a program at a time. Only a forced one may come while a normal one runs: then the normal one
// ends there and here. A job ends with the word of the PC, and when that doesn't come, with an honest
// sentence: taken by nobody means that nothing happened there, taken without a word means that we don't know.

import { performance } from 'node:perf_hooks';
import { ALL, DO, ENDS, LABELS, LIMITS, MODES, PROGRAMS, labelOf, sentence } from './words.js';

const MINUTE = 60_000;
const UP = ['running', 'waiting'];
// When this server ends before the PC has said how it went. They also stand in the lines as `died`, for a server that was
// ended by force: the next one finds the job without an end and says the last of them (services/care/jobs.js).
const NOT_OUT = 'The server restarted before the order went out to the PC, so nothing was done there. Please press again.';
const OUT = 'The server restarted after the order had gone out to the PC, so it never heard how it ended. Look at what runs there now.';

export class PcError extends Error {
  constructor(status, code, message, more = {}) { super(message); Object.assign(this, { status, code, more }); }
}

const VERB = { start: 'Start', stop: 'Stop', restart: 'Restart' };
const title = ({ do: verb, program, mode }) => `${VERB[verb]}${mode === 'force' && verb !== 'start' ? ' at once' : ''}: ${labelOf(program)}`;

/** Exactly three words from the lists. Nothing else in the body is looked at. */
export function readPress(body) {
  const { do: verb, program, mode = 'normal' } = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const known = (list, word) => typeof word === 'string' && list.includes(word);
  if (!known(DO, verb)) throw new PcError(400, 'VALIDATION', 'Only start, stop and restart exist.');
  if (!known([...PROGRAMS, ALL], program)) throw new PcError(400, 'VALIDATION', 'There is no such program on the PC.');
  if (!known(MODES, mode)) throw new PcError(400, 'VALIDATION', 'Only normal and force exist.');
  return { do: verb, program, mode };
}

export function createJobs({ line, state, openJob, quietMs = 5 * MINUTE, mono = () => performance.now(), onChange = () => {} }) {
  let closed = false;
  const running = new Map();    // n -> { n, press, names, log, taken, handed, timer }
  let pressed = [];             // when, in the last minute

  const at = (names) => [...running.values()].filter((r) => r.names.some((name) => names.includes(name)));

  function end(r, how, code, say) {
    if (!running.delete(r.n)) return;
    clearTimeout(r.timer);
    line.drop(r.n);
    for (const id of r.names) r.log.line({ step: 'item', id, state: how, say: say ?? sentence(how === 'done' ? 'done' : 'failed', id) });
    r.log.end(how, { code, say });
    onChange();
  }
  /** Without a word for so long nobody can say how it went. */
  const wait = (r) => {
    clearTimeout(r.timer);
    r.timer = setTimeout(() => end(r, 'failed', 'NO_WORD', 'The order went out to the PC, but it did not say how it ended. Look at what runs there now.'), quietMs);
    r.timer.unref?.();
  };

  /** Started by the small starter, which can't see how it goes on: it is done when the new window says that it runs. */
  function look(r) {
    if (!r.handed || !state.get().watcher) return;
    const all = r.names.map((name) => state.of(name)).filter((p) => p && p.state !== 'off');
    if (all.length && all.every((p) => UP.includes(p.state))) end(r, 'done');
  }

  return {
    press(body) {
      const press = readPress(body);
      if (closed) throw new PcError(503, 'RESTARTING', 'The server is restarting. Please press again in a minute.', { retryAfterMs: 15_000 });
      if (!line.on()) throw new PcError(409, 'PC_OFF', 'The PC is off or not connected, so nothing can be done there right now.');
      const off = (name) => state.of(name)?.state === 'off';
      const names = press.program === ALL ? PROGRAMS.filter((name) => !off(name)) : [press.program];
      if (press.do !== 'stop' && names.every(off)) throw new PcError(409, 'SWITCHED_OFF', `${press.program === ALL ? 'Everything' : LABELS[press.program]} is switched off in the settings of the PC.`);
      const others = at(names), stronger = press.mode === 'force' && press.do !== 'start' && others.every((r) => r.press.mode === 'normal' && r.names.every((name) => names.includes(name)));
      if (others.length && !stronger) throw new PcError(409, 'BUSY', 'The PC is still carrying out another order for this.', { data: { job: others[0].log.job } });
      const now = mono();
      pressed = pressed.filter((t) => now - t < MINUTE);
      if (pressed.length >= LIMITS.perMinute) throw new PcError(429, 'TOO_MANY', 'That were many orders in a minute. Wait a moment.', { retryAfterMs: Math.ceil(MINUTE - (now - pressed[0])) });
      pressed.push(now);

      const log = openJob({ kind: 'pc', ids: [press.program], do: press.do, mode: press.mode, say: title(press) });
      for (const r of others) end(r, 'failed', 'FORCED', 'Replaced by an order to do it at once.');
      log.line({ step: 'affected', items: names.map((id) => ({ id, label: LABELS[id], work: state.of(id)?.work ?? [] })), died: NOT_OUT });
      const r = { press, names, log, taken: false, handed: false, last: '' };
      line.give(press, (n) => { r.n = n; running.set(n, r); });
      onChange();
      return log.job;
    },

    /** From the line: the PC has it. */
    given(n) {
      const r = running.get(n);
      if (!r) return;
      r.taken = true;
      r.log.line({ step: 'taken', say: 'The order is on its way to the PC.', died: OUT });      // written before the answer goes out
      wait(r);
    },
    /** From the line: a minute is over. */
    void(n, given) {
      const r = running.get(n);
      if (r && !given) end(r, 'failed', 'NOT_TAKEN', 'The PC did not fetch the order within a minute, so nothing was done there.');
    },
    /** What the PC said about its orders. Only the one who holds the line gets this far. */
    said(lines) {
      for (const l of lines) {
        const r = running.get(l.n);
        if (!r) continue;
        r.taken = true;
        line.drop(l.n);
        wait(r);
        if (l.step === 'handed-over') r.handed = true;
        if (!ENDS.includes(l.step)) {
          const id = l.name ?? r.press.program, step = `${id} ${l.step}`;
          if (r.last !== step) r.log.line({ step: 'item', id, state: l.step, say: sentence(l.step, id) });      // both halves on the PC may say it
          r.last = step;
          continue;
        }
        if (l.step === 'done') end(r, 'done');
        else end(r, 'failed', { failed: 'FAILED', refused: 'REFUSED', void: 'TOO_LATE' }[l.step], sentence(l.step, r.press.program));
      }
    },
    /** The state is new. */
    changed() { for (const r of [...running.values()]) look(r); },
    /** Another program on the PC holds the line now. What the one before had taken, nobody will speak about any more. */
    otherHolder(wasStarter) {
      for (const r of [...running.values()].filter((one) => one.taken && !one.handed)) {
        if (wasStarter && r.press.do !== 'stop') r.handed = true;      // that is how the small starter starts something
        else end(r, 'failed', 'CLOSED', 'The window on the PC was closed before it had said how this ended. Look at what runs there now.');
      }
    },
    /** The job that is at work for a program, if there is one. */
    of: (name) => at([name])[0]?.log.job.id ?? null,
    /** This server ends, and the orders with it: each job says what is known. */
    close() {
      closed = true;
      for (const r of [...running.values()]) end(r, 'failed', 'RESTARTED', r.taken ? OUT : NOT_OUT);
    },
  };
}
