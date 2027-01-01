// The PC with the graphics card, as the settings see it: what runs there, and start, stop and restart.
// controllers/admin/pc.js is the owner's side, controllers/gpuWorker/pc.js the side of the PC. The same
// rules stand once more in remote.py on the PC, which believes nothing of this.
//
//   words.js   everything that can be said, in both directions
//   line.js    who on the PC listens, and the orders on their way
//   state.js   what the PC said last
//   jobs.js    a press of a button, its log and its end
//   signs.js   whether the PC is on at all, from every program there: also without the window

import { openJob } from '../care/jobs.js';
import { createJobs } from './jobs.js';
import { createLine } from './line.js';
import { signs } from './signs.js';
import { createState } from './state.js';
import { KINDS, labelOf } from './words.js';

/** All of it, for the tests with times of their own. */
export function createPc({ open = openJob, times = {}, mono, wall } = {}) {
  const listeners = new Set(), clocks = { ...(mono && { mono }), ...(wall && { wall }) };
  const tell = () => { for (const fn of listeners) fn(); };
  let jobs = null;
  const line = createLine({ ...times, ...clocks, onGiven: (n) => jobs.given(n), onVoid: (n, given) => jobs.void(n, given), onHolder: (wasStarter) => { jobs.otherHolder(wasStarter); tell(); }, onSilent: () => tell() });
  const state = createState({ ...(wall && { wall }), onChange: () => { jobs.changed(); tell(); } });
  jobs = createJobs({ line, state, openJob: open, onChange: tell, ...(times.quietMs && { quietMs: times.quietMs }), ...(mono && { mono }) });

  return {
    /** For the PC: its orders. null when another program there holds the line. */
    async orders({ id, starter, after }, gone) { return line.claim(id, starter) ? line.ask(id, after, gone) : null; },
    /** For the PC: what runs there. false as above. */
    said({ id, starter }, body) {
      if (!line.claim(id, starter)) return false;
      jobs.said(state.put(id, body));
      if (!starter) for (const p of state.get().programs) signs[['stopped', 'failed', 'off'].includes(p.state) ? 'over' : 'heard'](p.name);
      if (body?.bye === true) { line.bye(id); tell(); }
      return true;
    },
    press: jobs.press,

    /** For the owner. What was there last stays visible when the PC is off; `on` says that it is old. */
    view() {
      const holder = line.holder(), { watcher, startsWithWindows, card } = state.get(), on = line.on();
      return { on, seenAt: holder ? new Date(holder.seenAt).toISOString() : null, watcher: on && watcher, startsWithWindows, programs: state.programs().map((p) => ({ ...p, job: jobs.of(p.name) })), card: on ? card : null, log: state.log() };
    },
    /** What is at work there, for the list of everything that is (/admin/care/work). Nothing of it ends when this server does. */
    work: () => (line.on() ? state.work().map((w) => ({ id: w.id, kind: w.kind, label: `${KINDS[w.kind]} on the PC (${labelOf(w.program)})`, where: 'pc', startedAt: w.startedAt, progress: w.progress, normal: 'goes-on', force: 'goes-on' })) : []),
    /** Called whenever one of the two above may look different. Gives back how to stop that. */
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    close() { jobs.close(); line.close(); },
  };
}

export const pc = createPc();
