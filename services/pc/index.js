// The PC with the graphics card, as the settings see it: what runs there, start, stop and restart, and the lines
// it prints. controllers/admin/pc.js is the owner's side, controllers/gpuWorker/pc.js the side of the PC. The same
// rules stand once more in remote.py on the PC, which believes nothing of this.
//
//   words.js   everything that can be said, in both directions
//   line.js    who on the PC listens, and the orders on their way
//   state.js   what the PC said last
//   jobs.js    a press of a button, its log and its end
//   signs.js   whether the PC is on at all, from every program there: also without the window
//   logs.js    the lines of the programs, while somebody looks at them

import { openJob } from '../care/jobs.js';
import { createJobs } from './jobs.js';
import { createLine } from './line.js';
import { createLogs } from './logs.js';
import { signs } from './signs.js';
import { createState } from './state.js';
import { KINDS, PROGRAMS, SCRIPT, labelOf } from './words.js';

/** All of it, for the tests with times of their own. */
export function createPc({ open = openJob, times = {}, mono, wall } = {}) {
  const listeners = new Set(), clocks = { ...(mono && { mono }), ...(wall && { wall }) }, now = wall ?? Date.now;
  const tell = () => { logs.changed(); for (const fn of listeners) fn(); };
  const iso = (ms) => (ms ? new Date(ms).toISOString() : null);
  let jobs = null, endedAt = null;                          // endedAt: when the script was last seen to end
  const line = createLine({ ...times, ...clocks,
    onGiven: (n) => jobs.given(n), onVoid: (n, given) => jobs.void(n, given), onSilent: () => tell(),
    onHolder: (role) => { jobs.left(role); if (role === SCRIPT) { endedAt = null; state.opened(); jobs.opened(); } tell(); } });
  const state = createState({ ...(wall && { wall }), onChange: () => { jobs.changed(); tell(); } });
  /** Its window is there, but it gives no sign of life on the PC itself. Only the starter can know that. */
  const hangs = () => line.on('starter') && state.window() === 'hangs';
  /** From before the script could be ended from here. */
  const old = () => (line.on(SCRIPT) && !line.can(SCRIPT, SCRIPT)) || (line.on('starter') && !line.can('starter', SCRIPT));
  /** The starter has ended the script, or seen it end. Another one that is there by now has nothing to do with it. */
  function gone(id) {
    if (!line.gone(id, SCRIPT)) return;
    endedAt ??= now();
    state.ended();
    for (const name of ['window', ...PROGRAMS]) signs.over(name);
    tell();
  }
  jobs = createJobs({ line, state, hangs, old, openJob: open, onChange: () => tell(), onGone: gone, ...(times.quietMs && { quietMs: times.quietMs }), ...(mono && { mono }) });
  const startedAt = () => (state.saidBy() === line.holder(SCRIPT)?.id ? state.get().began : null);
  const seenAt = () => iso(Math.max(line.holder(SCRIPT)?.seenAt ?? 0, line.holder('starter')?.seenAt ?? 0));
  const logs = createLogs({ ...clocks, startedAt, seenAt, wake: () => line.wake(), here: (role) => ({ on: line.on(role), can: line.can(role, 'logs'), quiet: line.quiet(role) }) });

  /** The script as a whole. null: this can't be done on that PC. Its state is null when the line just went, and nobody knows. */
  function script() {
    if (old()) return null;
    const alive = line.on(SCRIPT), starter = line.on('starter'), window = starter ? state.window() : null, job = jobs.whole();
    let how = null;
    if (hangs()) how = 'silent';
    else if (alive || window === 'open') how = job && job.do !== 'start' ? 'stopping' : 'running';
    else if (starter || endedAt) how = 'stopped';
    const since = { running: alive ? startedAt() : null, stopping: alive ? startedAt() : null, stopped: iso(endedAt), silent: iso(line.holder(SCRIPT)?.seenAt) }[how] ?? null;
    return { state: how, since, starter: line.on() ? starter : null, job: job?.id ?? null };
  }

  return {
    /** For the PC: { orders, watch }. null when another program there has the place. `knows`: the watch it has. */
    async orders({ id, role, can, after, knows }, gone) {
      if (!line.claim(id, role, can)) return null;
      const early = () => can.includes('logs') && logs.wants(knows);
      const orders = await line.ask(id, role, after, { gone, early });
      return { orders, watch: can.includes('logs') ? logs.current() : null };
    },
    /** For the PC: what runs there. false as above. */
    said({ id, role, can }, body) {
      if (!line.claim(id, role, can)) return false;
      const before = state.window(), lines = state.put(id, role, body, line.on(SCRIPT));
      if (role === 'starter' && state.window() === 'none' && !['none', null].includes(before) && !line.on(SCRIPT)) endedAt ??= now();
      jobs.said(lines, role);
      if (role === SCRIPT) for (const p of state.get().programs) signs[['stopped', 'failed', 'off'].includes(p.state) ? 'over' : 'heard'](p.name);
      if (body?.bye === true) {
        if (role === SCRIPT) endedAt = now();
        line.bye(id, role);
        jobs.left(role);
        jobs.changed();
        tell();
      }
      return true;
    },
    /** For the PC: its lines. null: another one has the place. false: too often. */
    lines({ id, role, can }, body) {
      if (!line.claim(id, role, can)) return null;
      const watch = logs.put(role, id, body);
      return watch === false ? false : { watch };
    },
    press: jobs.press,
    /** For the owner: the lines as they come. */
    look: logs.open,

    /** For the owner. What was there last stays visible when the PC is off; `on` says that it is old. */
    view() {
      const on = line.on(), { startsWithWindows, card } = state.get();
      return { on, seenAt: seenAt(), watcher: line.on(SCRIPT), startsWithWindows, logs: true, script: script(), programs: state.programs().map((p) => ({ ...p, job: jobs.of(p.name) })), card: line.on(SCRIPT) ? card : null, log: state.log() };
    },
    /** What is at work there, for the list of everything that is (/admin/care/work). Nothing of it ends when this server does. */
    work: () => (line.on(SCRIPT) ? state.work().map((w) => ({ id: w.id, kind: w.kind, label: `${KINDS[w.kind]} on the PC (${labelOf(w.program)})`, where: 'pc', startedAt: w.startedAt, progress: w.progress, normal: 'goes-on', force: 'goes-on' })) : []),
    /** Called whenever one of the two above may look different. Gives back how to stop that. */
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    close() { logs.close(); jobs.close(); line.close(); },
  };
}

export const pc = createPc();
