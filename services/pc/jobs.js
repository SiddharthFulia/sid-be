// From the press of a button to what the PC made of it. A press is a job with a log, as the ones of the server
// are; the order goes out on the line (line.js), and what the PC says about it becomes lines of the job.
//
// One job for a program at a time. Only a forced one may come while a normal one runs: then the normal one
// ends there and here. A job ends with the word of the PC, and when that doesn't come, with an honest
// sentence: taken by nobody means that nothing happened there, taken without a word means that we don't know.
//
// Two listen on the PC (line.js). What is meant for a program goes to the script, or to the small starter when no
// script is there. The script as a whole is ended in order by itself, which makes sure first that the starter is
// there, and by force by the starter. Then nobody is left to say how it went: the job is done when the starter sees
// no window any more, or when the new script says its first word.

import { performance } from 'node:perf_hooks';
import { ALL, CODES, DO, ENDS, LABELS, LIMITS, MODES, NAMES, PROGRAMS, SCRIPT, labelOf, sentence } from './words.js';

const MINUTE = 60_000;
const UP = ['running', 'waiting'];
// When this server ends before the PC has said how it went. They also stand in the lines as `died`, for a server that was
// ended by force: the next one finds the job without an end and says the last of them (services/care/jobs.js).
const NOT_OUT = 'The server restarted before the order went out to the PC, so nothing was done there. Please press again.';
const OUT = 'The server restarted after the order had gone out to the PC, so it never heard how it ended. Look at what runs there now.';

export class PcError extends Error {
  constructor(status, code, message, more = {}) { super(message); Object.assign(this, { status, code, more }); }
}

/** The steps after which somebody else says how it ended. */
const HANDED = ['handed-over', 'opening', 'closing'];
const VERB = { start: 'Start', stop: 'Stop', restart: 'Restart' };
const title = ({ do: verb, program, mode }) => `${VERB[verb]}${mode === 'force' && verb !== 'start' ? ' at once' : ''}: ${labelOf(program)}`;

/** Exactly three words from the lists. Nothing else in the body is looked at. */
export function readPress(body) {
  const { do: verb, program, mode = 'normal' } = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const known = (list, word) => typeof word === 'string' && list.includes(word);
  if (!known(DO, verb)) throw new PcError(400, 'VALIDATION', 'Only start, stop and restart exist.');
  if (!known([...NAMES, ALL], program)) throw new PcError(400, 'VALIDATION', 'There is no such program on the PC.');
  if (!known(MODES, mode)) throw new PcError(400, 'VALIDATION', 'Only normal and force exist.');
  return { do: verb, program, mode };
}

export function createJobs({ line, state, hangs, old, openJob, quietMs = 5 * MINUTE, mono = () => performance.now(), onChange = () => {}, onGone = () => {} }) {
  let closed = false;
  const running = new Map();    // n -> { n, press, to, whole, before, names, log, taken, handed, timer }
  let pressed = [];             // when, in the last minute

  const at = (names) => [...running.values()].filter((r) => r.names.some((name) => names.includes(name)));

  function end(r, how, code, say) {
    if (!running.delete(r.n)) return;
    clearTimeout(r.timer);
    line.drop(r.n);
    for (const id of r.whole ? [SCRIPT] : r.names) r.log.line({ step: 'item', id, state: how, say: say ?? sentence(how === 'done' ? 'done' : 'failed', id) });
    r.log.end(how, { code, say });
    onChange();
  }
  /** Without a word for so long nobody can say how it went. */
  const wait = (r) => {
    clearTimeout(r.timer);
    r.timer = setTimeout(() => end(r, 'failed', 'NO_WORD', 'The order went out to the PC, but it did not say how it ended. Look at what runs there now.'), quietMs);
    r.timer.unref?.();
  };

  /** Whoever did it can't see how it goes on. */
  function look(r) {
    if (!r.handed) return;
    if (r.whole && r.press.do === 'stop') { if (!line.on('script') && line.on('starter') && state.window() === 'none') end(r, 'done'); return; }
    // The new window has to have said something itself.
    if (!line.on('script') || state.saidBy() !== line.holder('script').id || state.saidBy() === r.before) return;
    if (r.whole) { end(r, 'done'); return; }
    const all = r.names.map((name) => state.of(name)).filter((p) => p && p.state !== 'off');
    if (all.length && all.every((p) => UP.includes(p.state))) end(r, 'done');
  }

  return {
    press(body) {
      const press = readPress(body), whole = press.program === SCRIPT, { do: verb } = press;
      if (closed) throw new PcError(503, 'RESTARTING', 'The server is restarting. Please press again in a minute.', { retryAfterMs: 15_000 });
      if (!line.on()) throw new PcError(409, 'PC_OFF', 'The PC is off or not connected, so nothing can be done there right now.');
      const alive = line.on('script'), starter = line.on('starter'), ends = whole && verb !== 'start';
      if (whole && old()) throw new PcError(409, 'OLD_SCRIPT', 'The script on the PC is from before this button. It has to be opened anew there once.');
      if (ends && press.mode === 'normal' && hangs()) throw new PcError(409, 'SILENT', 'The script on the PC does not react any more, so it can only be ended at once.');
      // The starter can't do this for a single program, and only the script knows how. After a restart of this server it comes a moment later.
      if (!whole && verb !== 'start' && !alive && line.can('starter', SCRIPT) && state.window() !== 'none') throw new PcError(409, 'SILENT', 'The script on the PC has not been heard of for a moment. Press again in a few seconds. If that goes on, restart the script at once.');
      const to = alive && !(ends && press.mode === 'force' && starter) ? 'script' : 'starter';
      const off = (name) => state.of(name)?.state === 'off';
      const names = whole ? NAMES : press.program === ALL ? PROGRAMS.filter((name) => !off(name)) : [press.program];
      if (!whole && verb !== 'stop' && names.every(off)) throw new PcError(409, 'SWITCHED_OFF', `${press.program === ALL ? 'Everything' : LABELS[press.program]} is switched off in the settings of the PC.`);
      const others = at(names), stronger = press.mode === 'force' && verb !== 'start' && others.every((r) => (r.press.mode === 'normal' || (whole && !r.whole)) && r.names.every((name) => names.includes(name)));
      if (others.length && !stronger) throw new PcError(409, 'BUSY', 'The PC is still carrying out another order for this.', { data: { job: others[0].log.job } });
      const now = mono();
      pressed = pressed.filter((t) => now - t < MINUTE);
      if (pressed.length >= LIMITS.perMinute) throw new PcError(429, 'TOO_MANY', 'That were many orders in a minute. Wait a moment.', { retryAfterMs: Math.ceil(MINUTE - (now - pressed[0])) });
      pressed.push(now);

      const log = openJob({ kind: 'pc', ids: [press.program], do: press.do, mode: press.mode, say: title(press) });
      for (const r of others) end(r, 'failed', 'FORCED', 'Replaced by an order to do it at once.');
      log.line({ step: 'affected', items: names.filter((id) => id !== SCRIPT).map((id) => ({ id, label: LABELS[id], work: state.of(id)?.work ?? [] })), died: NOT_OUT });
      const r = { press, to, whole, before: line.holder('script')?.id ?? null, names, log, taken: false, handed: false, last: '' };
      line.give({ ...press, to }, (n) => { r.n = n; running.set(n, r); });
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
    /** What one of the two on the PC said about its orders. */
    said(lines, role) {
      for (const l of lines) {
        const r = running.get(l.n);
        if (!r || r.to !== role) continue;
        r.taken = true;
        line.drop(l.n);
        wait(r);
        if (HANDED.includes(l.step)) r.handed = true;
        // Ended at once it can't say goodbye. The starter says "stopped" only when it has waited for the end of what it saw there.
        if (r.whole && role === 'starter' && l.step === 'stopped') onGone(r.before);
        if (!ENDS.includes(l.step)) {
          const id = l.name ?? r.press.program, step = `${id} ${l.step}`;
          if (r.last !== step) r.log.line({ step: 'item', id, state: l.step, say: sentence(l.step, id) });      // both halves on the PC may say it
          r.last = step;
          continue;
        }
        if (l.step === 'done') end(r, 'done');
        else end(r, 'failed', CODES[l.step], sentence(l.step, r.press.program));
      }
    },
    /** The state is new. */
    changed() { for (const r of [...running.values()]) look(r); },
    /** A new one is there, or the one there has said goodbye: what it had taken, nobody will speak about any more. */
    left(role) {
      for (const r of [...running.values()].filter((one) => one.to === role && one.taken && !one.handed)) end(r, 'failed', 'CLOSED', 'The window on the PC was closed before it had said how this ended. Look at what runs there now.');
    },
    /** A window opens. That is how the starter starts something, also when its word about that got lost. */
    opened() { for (const r of running.values()) if (r.to === 'starter' && r.taken && r.press.do !== 'stop') r.handed = true; },
    /** The job that is at work for a program, if there is one. One for the whole script stands there, not at each program. */
    of: (name) => at([name]).find((r) => !r.whole)?.log.job.id ?? null,
    /** The one about the script as a whole: { id, do }. */
    whole: () => { const r = [...running.values()].find((one) => one.whole); return r ? { id: r.log.job.id, do: r.press.do } : null; },
    /** This server ends, and the orders with it: each job says what is known. */
    close() {
      closed = true;
      for (const r of [...running.values()]) end(r, 'failed', 'RESTARTED', r.taken ? OUT : NOT_OUT);
    },
  };
}
