// One press, from the program to the result. The room (room.js) runs the visitor's program, the thread (maker.js) makes
// inputs and compares answers, and this passes the bytes between them, sets the limits and decides how it goes on.
//
// One room, one compile, then one process that gets all tests one after the other. When it ends in the middle of a test,
// that test has its verdict, and a Run begins a new process with the next one. A Submit ends there: the tests behind it
// are larger, and nobody has to wait for each of them to fail as well.

import { PRESS } from './config.js';
import { MakerError } from './maker.js';
import { timeOf } from './shared/code/judged.js';

/** Our trouble. It is tried again, and never counts against the program. `detail` is what the room says about it, for our log only. */
export class Broken extends Error { constructor(message, detail) { super(message); this.name = 'Broken'; this.detail = detail; } }
/** The order itself can't be done. The message is for whoever sent it. */
export class Refused extends Error { constructor(message) { super(message); this.name = 'Refused'; } }
export class Stopped extends Error { constructor() { super('stopped'); this.name = 'Stopped'; } }

const VERDICTS = { wrong: 'wrong', slow: 'time', memory: 'memory', error: 'error', loud: 'output' };
/** After these a Submit ends. */
const FINAL = new Set(['slow', 'memory', 'loud']);
const round = (ms) => Math.round(ms * 10) / 10;
const tail = (text, most = 2048) => (text.length <= most ? text : text.slice(-most)).trim();
const largest = (list) => (list.length ? Math.max(...list) : null);

/** The first test that isn't right says it. Without any right or wrong it is 'unknown': nobody can say what the answer is. */
function verdictOf(tests) {
  const bad = tests.find((t) => t.status in VERDICTS);
  if (bad) return VERDICTS[bad.status];
  return tests.length && tests.every((t) => t.status === 'right') ? 'accepted' : 'unknown';
}
function resultOf({ slug = null, kind, lang, version }, { tests = [], ...more }) {
  const ran = tests.filter((t) => t.status !== 'skipped');
  return {
    kind, slug, lang, version, verdict: verdictOf(tests), passed: tests.filter((t) => t.status === 'right').length, total: tests.length,
    ms: largest(ran.map((t) => t.ms)), memory: largest(ran.map((t) => t.memory).filter((m) => m != null)), compileMs: null, tests, stopped: false, ...more,
  };
}
const noCompile = (order, { ms, end, text, line, ours }, more) => ({
  ...resultOf(order, more), verdict: 'compile', compileMs: Math.round(ms), ...(line && { line }), ...(ours && { ours }),
  error: end === 'time' ? 'The compiler took too long and was stopped.' : end === 'memory' ? 'The compiler needed more memory than there is for it.' : String(text ?? '').slice(0, PRESS.compilerChars),
});

/** What a process that ended says about the test it had at work. */
function fateOf(d, limit) {
  if (d.end === 'time') return { status: 'slow', ms: Math.max(limit, d.cpuMs), fault: d.cpuMs < limit / 2 ? 'idle' : 'slow' };
  if (d.end === 'memory') return { status: 'memory', ms: d.cpuMs, fault: 'memory' };
  if (d.end === 'output') return { status: 'loud', ms: d.cpuMs, fault: 'loud' };
  return { status: 'error', ms: d.cpuMs, fault: 'ended', code: d.code, signal: d.signal };
}
const WHOLE = { status: 'slow', fault: 'whole' };

/** The fence around one test: its limit, half of it on top, and the time to start and to read. */
function fenceOf(limit, bytes) {
  const { part, ms, perMb, wall, most } = PRESS.fence, cpuMs = Math.min(most, Math.round(limit * (1 + part) + ms + (bytes / 1e6) * perMb));
  return { cpuMs, wallMs: Math.min(most * wall, cpuMs * wall + 2000) };
}

const WAITS = { cpuMs: PRESS.fence.startMs, wallMs: PRESS.makeMs + 5000 };

/** The messages of the thread as promises. Every one of them is heard once, whether somebody waits for it already or not. */
function mailbox(maker, order, spent) {
  const waiting = new Map(), here = new Map();
  let trouble = null;
  const fail = (err) => { trouble ??= err; for (const w of waiting.values()) { clearTimeout(w.timer); w.no(err); } waiting.clear(); };
  const hear = (m) => {
    if (m.t === 'spent') return spent(m.ms);
    if (m.t === 'refused') return fail(new Refused(m.text));
    if (m.t === 'trouble') return fail(new MakerError(m.text));
    const w = waiting.get(m.t);
    if (!w) { here.set(m.t, [...(here.get(m.t) ?? []), m]); return undefined; }
    clearTimeout(w.timer);
    waiting.delete(m.t);
    return w.yes(m);
  };
  return {
    begin: () => maker.begin(order, hear, fail),
    send: (m) => maker.send(m),
    /** The next message of this kind. With `ms` the thread hangs when it takes longer than that. */
    next(t, ms = 0) {
      const [first, ...rest] = here.get(t) ?? [];
      if (first) { here.set(t, rest); return Promise.resolve(first); }
      const p = new Promise((yes, no) => {
        if (trouble) { no(trouble); return; }
        waiting.set(t, { yes, no, timer: ms ? setTimeout(() => { maker.drop(); fail(new MakerError(`no ${t} after ${ms} ms`)); }, ms) : null });
      });
      p.catch(() => {});                               // whoever waits for it hears it anyway
      return p;
    },
    /** A new process begins: nothing that the one before it said is waited for any more. */
    fresh() { for (const t of ['ready', 'answer', 'broken']) { waiting.delete(t); here.delete(t); } },
    end() { for (const w of waiting.values()) clearTimeout(w.timer); waiting.clear(); maker.end(); },
  };
}

/**
 * order: what stands in the line, see README.md. rooms: room.js. tell(event) gets { type: 'compiling' } and { type: 'test', … } as it
 * goes. → { result, cpuMs }. Throws Stopped, Refused or Broken, each with cpuMs.
 */
export async function press({ order, rooms, maker, tell, signal }) {
  const begun = Date.now();
  let cpuMs = 0, room = null, proc = null, late = false;
  const kill = () => proc?.kill();
  signal.addEventListener('abort', kill);
  let whole = null;
  const check = () => { if (signal.aborted) throw new Stopped(); };

  async function compile(files) {
    check();
    try { room = await rooms.open({ lang: order.lang, version: order.version, files, signal }); } catch (err) { check(); throw new Broken(err.code ?? err.message, err.detail); }
    check();
    const from = performance.now(), c = await room.compile();
    cpuMs += counted(c, from);
    check();
    if (c.end === 'broken') throw new Broken('the room broke while it compiled', c.detail);
    whole = setTimeout(() => { late = true; kill(); }, PRESS.wholeMs);
    return c;
  }
  // A room that broke has no numbers. Then the clock counts, or whoever can break one would have it for nothing.
  const counted = (end, from) => (end.end === 'broken' ? performance.now() - from : end.totalCpuMs ?? end.cpuMs ?? end.ms);
  let startedAt = 0;
  const start = (options) => { startedAt = performance.now(); proc = room.start({ cpuMs: PRESS.fence.startMs, wallMs: PRESS.fence.startMs * PRESS.fence.wall, ...options }); return proc; };
  const ended = async (p) => {
    const d = await p.done;
    proc = null;
    cpuMs += counted(d, startedAt);
    check();
    if (d.end === 'broken') throw new Broken('the room broke', d.detail);
    return d;
  };

  // ── A whole program that reads its input by itself ──

  async function programs() {
    const { code, file, tests: given, time, memory } = order, tests = [];
    tell({ type: 'compiling', total: given.length });
    const c = await compile({ [file]: code });
    if (!c.ok) return noCompile(order, c, { total: given.length });
    for (const [n, { input }] of given.entries()) {
      const about = { name: `Input ${n + 1}`, group: 'own' };
      if (late) { tests.push({ ...about, status: 'skipped' }); continue; }
      const parts = [], p = start({ memory, outputBytes: PRESS.printBytes, ...fenceOf(time, input.length), onOut: (b) => parts.push(Buffer.from(b)) });
      p.write(Buffer.from(input)).catch(() => {});
      p.end();
      const d = await ended(p), fine = d.end === 'exit' && !d.code, slow = d.cpuMs > time;
      const { status, ms, ...fault } = fine ? { status: slow ? 'slow' : 'unknown', ms: d.cpuMs, ...(slow && { fault: 'slow' }) } : late ? { ...WHOLE, ms: d.cpuMs } : fateOf(d, time);
      const test = {
        ...about, status, ms: round(ms), memory: d.memory ?? null, limit: time, output: Buffer.concat(parts).subarray(0, PRESS.printBytes).toString('utf8'), ...(d.stderr && { stderr: tail(d.stderr) }),
        ...(fault.fault && { fault: Object.fromEntries(Object.entries(fault).filter(([, v]) => v != null)) }),
      };
      tests.push(test);
      tell({ type: 'test', n, ...test });
    }
    return resultOf(order, { tests, compileMs: Math.round(c.ms) });
  }

  // ── The function of a problem ──

  async function problem() {
    const mail = mailbox(maker, order, (ms) => { cpuMs += ms; });
    try {
      const planned = mail.next('plan', PRESS.makeMs);
      mail.begin();
      const plan = await planned, total = plan.tests.length, limit = plan.limits.time, submit = order.kind === 'submit', apart = PRESS.apart.has(order.lang), tests = [];
      tell({ type: 'compiling', total });
      const c = await compile(plan.files);
      const broke = (what) => noCompile(order, { ms: c.ms, ...what }, { total, first: plan.first });
      if (!c.ok) {
        if (c.end === 'time' || c.end === 'memory') return broke({ end: c.end });
        mail.send({ t: 'compiler', text: c.text ?? '' });
        return broke(await mail.next('compiler', PRESS.makeMs));
      }

      /** A test is over. → does it go on? */
      const add = ({ n, ...test }, ms, memory) => {
        const slow = ms > limit && test.status !== 'loud';
        tests[n] = { ...test, ms: round(ms), memory: memory ?? null, ...(slow && { status: 'slow', fault: { fault: 'slow', ...test.fault } }) };
        tell({ type: 'test', n, ...tests[n] });
        return !submit || !FINAL.has(tests[n].status);
      };
      // One input ahead of the program, and each is made once, also when a new process goes on with it.
      let ahead = { n: -1, line: Promise.resolve() };
      const input = (n) => {
        if (ahead.n !== n) { const line = ahead.line.then(() => { mail.send({ t: 'input', n }); return mail.next('input', PRESS.makeMs); }); line.catch(() => {}); ahead = { n, line }; }
        return ahead.line;
      };

      let n = 0, on = true;
      while (n < total && on && !late) {
        // One process, from its first line to its end.
        const first = n;
        mail.fresh();
        mail.send({ t: 'start', n });
        const token = Buffer.from((await mail.next('token', PRESS.makeMs)).line);
        input(n);
        check();
        const p = start({ memory: plan.limits.memory, outputBytes: PRESS.answerBytes + PRESS.printBytes, onOut: (b) => maker.out(b) });
        p.write(token).catch(() => {});
        // Any of these may come first. What a process said before it ended still counts, and the thread says how far it came.
        const gone = p.done.then(() => null);
        let broken = null, answer = null;
        const bad = mail.next('broken').then((m) => { broken = m; return null; });
        bad.catch(() => {});
        const ready = await Promise.race([mail.next('ready'), bad, gone]);
        let alive = !!ready;
        while (alive && on && n < total && !late) {
          // Until it has its input the program only waits, and how long we need for that isn't its fault.
          p.lap(WAITS).catch(() => {});
          const line = Buffer.from((await input(n)).line);
          await p.lap(fenceOf(limit, line.length)).catch(() => {});
          answer = mail.next('answer');
          p.write(line).catch(() => {});
          mail.send({ t: 'right', n });
          if (n + 1 < total) input(n + 1);             // made while the program works
          const a = await Promise.race([answer, gone]);
          if (!a) { alive = false; break; }
          answer = null;
          const used = await p.usage().catch(() => null);
          on = add(a.result, timeOf(a, used?.cpuMs), used?.memory);
          n += 1;
          check();
          if (apart) break;
        }
        if (alive || broken) p.kill();
        const d = await ended(p);
        if (alive) continue;
        mail.send({ t: 'over' });
        const { at } = await mail.next('over', PRESS.makeMs);
        if (broken?.fault === 'compile') return broke({ text: broken.text, line: broken.line });
        if (at > n) {                                  // the answer was there, and then it ended
          const a = await (answer ?? mail.next('answer', PRESS.makeMs));
          on = add(a.result, timeOf(a, d.cpuMs), d.memory);
          n += 1;
          continue;
        }
        // No test can be tried when it says so before it is ready, like a function that isn't there.
        const { ms, ...why } = broken ? { status: 'error', ms: 0, fault: broken.fault, text: broken.text, line: broken.line } : late ? { ...WHOLE, ms: d.cpuMs } : fateOf(d, limit);
        mail.send({ t: 'fate', n, ...why, stderr: tail(d.stderr ?? ''), ready: !!ready });
        const { result, compile: mistake } = await mail.next('fate', PRESS.makeMs);
        if (mistake) return broke(mistake);
        add(result, why.status === 'slow' ? ms : Math.min(ms, limit), d.memory);
        n += 1;
        // One that ended before it was ready does so every time.
        on = !submit && (!!ready || n > first + 1);
      }
      for (const at = n; n < total; n++) {
        const { name, group } = plan.tests[n], cut = late && n === at && !tests.some((t) => t.status in VERDICTS);
        tests[n] = { name, group, ...(cut ? { status: 'slow', ms: 0, memory: null, limit, fault: { fault: 'whole' } } : { status: 'skipped' }) };
      }
      return resultOf(order, { tests, compileMs: Math.round(c.ms) });
    } catch (err) { check(); throw err instanceof MakerError ? new Broken(err.message) : err; } finally { mail.end(); }
  }

  try {
    const result = await (order.kind === 'program' ? programs() : problem());
    return { result: { ...result, took: Date.now() - begun }, cpuMs };
  } catch (err) {
    // Whatever ended it: a process that was still at work has cost something too.
    if (proc) { kill(); cpuMs += counted(await proc.done, startedAt); proc = null; }
    err.cpuMs = cpuMs;
    throw err;
  } finally {
    clearTimeout(whole);
    signal.removeEventListener('abort', kill);
    kill();
    await room?.close();
  }
}
