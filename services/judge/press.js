// One press, from the program to the result. The room (room.js) runs the visitor's program, the thread (maker.js) makes
// inputs and compares answers, and this passes the bytes between them, sets the limits and decides how it goes on.
//
// One room, one compile, then one process that gets all tests one after the other. When it ends in the middle of a test,
// that test has its verdict, and a Run begins a new process with the next one. A Submit ends there: the tests behind it
// are larger, and nobody has to wait for each of them to fail as well.

import { PRESS } from './config.js';
import { javaFiles } from './java.js';
import { MakerError } from './maker.js';
import { FELL, timeOf } from './shared/code/judged.js';
import { Budget, ends, short } from './short.js';

/** Our trouble. It is tried again, and never counts against the program. `detail` is what the room says about it, for our log only. */
export class Broken extends Error { constructor(message, detail) { super(message); this.name = 'Broken'; this.detail = detail; } }
/** The order itself can't be done. INPUT: the message is for whoever sent it. QUESTION: it was meant for another version of the question. */
export class Refused extends Error { constructor(message, code = 'INPUT') { super(message); Object.assign(this, { name: 'Refused', code }); } }
export class Stopped extends Error { constructor() { super('stopped'); this.name = 'Stopped'; } }

const VERDICTS = { wrong: 'wrong', slow: 'time', memory: 'memory', error: 'error', loud: 'output' };
/** After these nothing more is tried. A Run only ends with one that was too slow, or it would wait for each of them that long. */
const FINAL = { submit: new Set(['slow', 'memory', 'loud']), run: new Set(['slow']) };
const round = (ms) => Math.round(ms * 10) / 10;
const tail = (text, most = 2048) => (text.length <= most ? text : text.slice(-most)).trim();
/** What comes of it within so many ms, null when it fails, undefined when nothing comes. */
const soon = (promise, ms) => { let timer; return Promise.race([Promise.resolve(promise ?? null).catch(() => null), new Promise((ok) => { timer = setTimeout(ok, ms); })]).finally(() => clearTimeout(timer)); };
const compiled = ({ ms }) => (ms === null ? null : Math.round(ms));
const largest = (list) => { const known = list.filter((x) => x != null); return known.length ? Math.max(...known) : null; };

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
    ms: largest(ran.map((t) => t.ms)), memory: largest(ran.map((t) => t.memory)), compileMs: null, tests, stopped: false, ...more,
  };
}
const noCompile = (order, { ms, end, text, line, ours }, more) => ({
  ...resultOf(order, more), verdict: 'compile', compileMs: compiled({ ms }), ...(line && { line }), ...(ours && { ours }), ...(end && end !== 'exit' && { why: end }),
  error: end === 'time' ? 'The compiler took too long and was stopped.' : end === 'memory' ? 'The compiler needed more memory than there is for it.' : short(String(text ?? ''), PRESS.result.compiler),
});

/** What a process that ended says about the test it had at work. 'cut': we ended it, so nobody knows how long it would have taken. */
function fateOf(d, limit) {
  if (d.end === 'time') return { status: 'slow', ms: Math.max(limit, d.cpuMs), fault: d.cpuMs < limit / 2 ? 'idle' : 'cut' };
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
  let trouble = null, over = false;
  const fail = (err) => { trouble ??= err; for (const w of waiting.values()) { clearTimeout(w.timer); w.no(err); } waiting.clear(); };
  const hear = (m) => {
    if (m.t === 'spent') return spent(m.ms);
    if (m.t === 'refused') return fail(new Refused(m.text, m.code));
    if (m.t === 'trouble') return fail(new MakerError(m.text));
    const w = waiting.get(m.t);
    if (!w) { here.set(m.t, [...(here.get(m.t) ?? []), m]); return undefined; }
    clearTimeout(w.timer);
    waiting.delete(m.t);
    return w.yes(m);
  };
  return {
    begin: () => maker.begin(order, hear, fail),
    // After the end the thread belongs to the next press. What this one still wanted to ask must not reach it, and no clock of
    // this one may run on.
    send: (m) => { if (!over) maker.send(m); },
    /** The next message of this kind. With `ms` the thread hangs when it takes longer than that. */
    next(t, ms = 0) {
      const [first, ...rest] = here.get(t) ?? [];
      if (first) { here.set(t, rest); return Promise.resolve(first); }
      const p = new Promise((yes, no) => {
        if (trouble || over) { no(trouble ?? new Stopped()); return; }
        waiting.set(t, { yes, no, timer: ms ? setTimeout(() => { maker.drop(); fail(new MakerError(`no ${t} after ${ms} ms`)); }, ms) : null });
      });
      p.catch(() => {});                               // whoever waits for it hears it anyway
      return p;
    },
    /** A new process begins: nothing that the one before it said is waited for any more. */
    fresh() { for (const t of ['ready', 'answer', 'broken']) { waiting.delete(t); here.delete(t); } },
    end() { over = true; for (const w of waiting.values()) clearTimeout(w.timer); waiting.clear(); maker.end(); },
  };
}

/**
 * order: what stands in the line, see README.md. rooms: room.js. tell(event) gets { type: 'compiling' } and { type: 'test', … } as it
 * goes. gate() is the moment from which it may use the processor: until then its room is opened and nothing runs in it.
 * keeper: get, keep and drop for what the compiler made (built.js), or null.
 * → { result, cpuMs }. Throws Stopped, Refused or Broken, each with cpuMs.
 */
export async function press({ order, rooms, maker, tell, signal, gate = async () => {}, keeper = null }) {
  let begun = Date.now();
  const budget = new Budget();
  let cpuMs = 0, room = null, proc = null, late = false, highest = null;
  const kill = () => proc?.kill();
  signal.addEventListener('abort', kill);
  let whole = null;
  const check = () => { if (signal.aborted) throw new Stopped(); };

  async function compile(files, total) {
    check();
    let built = keeper?.get(files) ?? null;
    const open = async () => { room = await rooms.open({ lang: order.lang, version: order.version, files, signal, ...(built && { built }) }); };
    /** What was kept doesn't fit any more: away with it, and the program is compiled. */
    const anew = async () => { keeper.drop(files); built = null; await room?.close(); room = null; await open(); };
    const broken = (err) => { check(); throw new Broken(err.code ?? err.message, err.detail); };
    await open().catch((err) => {
      if (err.code === 'BAD_BUILT') return anew();
      if (built && err.code === 'NO_ROOM') keeper.drop(files);   // nobody knows whether it was that
      throw err;
    }).catch(broken);
    const ready = Date.now();
    await gate();
    begun += Date.now() - ready;                       // what the one before needed isn't time of this one
    check();
    tell({ type: 'compiling', total });
    let from = performance.now(), c = await room.compile();
    cpuMs += counted(c, from);
    const again = async () => { await anew().catch(broken); from = performance.now(); c = await room.compile(); cpuMs += counted(c, from); };
    if (built && !c.ok && !signal.aborted) await again();
    check();
    if (c.end === 'broken') throw new Broken('the room broke while it compiled', c.detail);
    // It mostly waited for the processor, so others were in the way and not the code.
    if (c.end === 'time' && c.cpuMs < c.ms / 2) throw new Broken('the compiler had to wait too long');
    if (built) c = { ...c, ms: null };                 // nothing was compiled
    else if (c.ok && keeper) {
      const bytes = await soon(room.built?.(), PRESS.builtMs);
      check();
      // No answer: this room waits for it and starts nothing.
      if (bytes === undefined) { await again(); if (!c.ok) throw new Broken('the program could not be compiled once more', c.detail); } else keeper.keep(files, bytes);
    }
    whole = setTimeout(() => { late = true; kill(); }, PRESS.wholeMs);
    return c;
  }
  // A room that broke has no numbers. Then the clock counts, or whoever can break one would have it for nothing. And part of
  // the clock always counts while the visitor's own program runs, or one that sleeps would have the slot for nothing. ours:
  // how long it had to wait for us.
  const counted = (end, from, part = 0) => { const clock = performance.now() - from; return end.end === 'broken' ? clock : Math.max(end.totalCpuMs ?? end.cpuMs ?? end.ms, part * (clock - ours)); };
  let startedAt = 0, ours = 0, idle = false;
  const start = (options) => { startedAt = performance.now(); ours = 0; proc = room.start({ cpuMs: PRESS.fence.startMs, wallMs: PRESS.fence.startMs * PRESS.fence.wall, ...options }); return proc; };
  const ended = async (p) => {
    const d = await p.done;
    proc = null;
    highest = largest([highest, d.memory].filter((m) => m != null));
    cpuMs += counted(d, startedAt, PRESS.clock);
    check();
    if (d.end === 'broken') throw new Broken('the room broke', d.detail);
    return d;
  };

  /** From the moment a program has its input. → a function that ends the looking and says whether it was ended for doing nothing. */
  const lookAfter = (p) => {
    const { ms: most, part } = PRESS.idle, seen = [{ at: performance.now(), cpuMs: 0 }];
    const timer = setInterval(async () => {
      const used = await p.usage().catch(() => null), at = performance.now();
      if (!used || idle) return;
      // The newest look that is long enough ago
      while (seen.length > 1 && at - seen[1].at >= most) seen.shift();
      if (at - seen[0].at >= most && used.cpuMs - seen[0].cpuMs < (at - seen[0].at) * part) { idle = true; p.kill(); } else seen.push({ at, cpuMs: used.cpuMs });
    }, most / 5);
    return () => { clearInterval(timer); return idle; };
  };
  const didNothing = (limit) => ({ status: 'slow', ms: limit, fault: 'idle', text: `Your program waited for ${PRESS.idle.ms / 1000} seconds without doing anything.` });

  // ── A whole program that reads its input by itself ──

  async function programs() {
    const { code, file, tests: given, time, memory } = order, tests = [], { files, said } = order.lang === 'java' ? javaFiles(code) : { files: { [file]: code }, said: (text) => text };
    const c = await compile(files, given.length);
    if (!c.ok) return noCompile(order, { ...c, text: said(c.text ?? '') }, { total: given.length });
    for (const [n, { input }] of given.entries()) {
      const about = { name: `Input ${n + 1}`, group: 'own' };
      if (late || idle || tests.some((t) => t.status === 'slow')) { tests.push({ ...about, status: 'skipped' }); continue; }
      const parts = [], p = start({ memory, outputBytes: PRESS.printBytes, ...fenceOf(time, input.length), onOut: (b) => parts.push(Buffer.from(b)) });
      p.write(Buffer.from(input)).catch(() => {});
      p.end();
      const over = lookAfter(p), d = await ended(p).finally(over), slept = over(), fine = d.end === 'exit' && !d.code, slow = d.cpuMs > time;
      const { status, ms, ...fault } = fine ? { status: slow ? 'slow' : 'unknown', ms: d.cpuMs, ...(slow && { fault: 'slow' }) } : slept ? didNothing(time) : late ? { ...WHOLE, ms: d.cpuMs } : fateOf(d, time);
      const test = budget.take({
        ...about, status, ms: round(ms), memory: d.memory ?? null, limit: time, output: Buffer.concat(parts).subarray(0, PRESS.printBytes).toString('utf8'), ...(d.stderr && { stderr: ends(said(d.stderr), PRESS.result.error) }),
        ...(fault.fault && { fault: Object.fromEntries(Object.entries(fault).filter(([, v]) => v != null)) }),
      });
      tests.push(test);
      tell({ type: 'test', n, ...test });
    }
    return resultOf(order, { tests, compileMs: compiled(c) });
  }

  // ── The function of a problem ──

  async function problem() {
    const mail = mailbox(maker, order, (ms) => { cpuMs += ms; });
    try {
      const planned = mail.next('plan', PRESS.makeMs);
      mail.begin();
      const plan = await planned, total = plan.tests.length, limit = plan.limits.time, submit = order.kind === 'submit', apart = PRESS.apart.has(order.lang), tests = [];
      const c = await compile(plan.files, total);
      const broke = (what) => noCompile(order, { ms: c.ms, ...what }, { total, first: plan.first });
      if (!c.ok) {
        if (c.end === 'time' || c.end === 'memory') return broke({ end: c.end });
        mail.send({ t: 'compiler', text: c.text ?? '' });
        return broke(await mail.next('compiler', PRESS.makeMs));
      }

      // A test that is a little too slow is done once more, by a new process, and the smaller time counts: others on this
      // computer can hold a program up for a moment.
      const before = new Map();
      const onceMore = (n, { status }, ms) => { if (status !== 'right' || ms <= limit || ms > limit * 1.5 || before.has(n)) return false; before.set(n, ms); return true; };
      /** A test is over. → does it go on? */
      const add = ({ n, ...test }, measured, memory) => {
        // null: it never ran.
        const ms = measured === null ? null : Math.min(measured, before.get(n) ?? Infinity), slow = ms > limit && test.status !== 'loud';
        tests[n] = budget.take({ ...test, ms: ms === null ? null : round(ms), memory: memory ?? null, ...(slow && { status: 'slow', fault: { fault: 'slow', ...test.fault } }) });
        tell({ type: 'test', n, ...tests[n] });
        return !FINAL[order.kind].has(tests[n].status);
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
        let alive = !!ready, slept = false;
        while (alive && on && n < total && !late) {
          // Until it has its input the program only waits, and how long we need for that isn't its fault.
          p.lap(WAITS).catch(() => {});
          const asked = performance.now(), line = Buffer.from((await input(n)).line);
          ours += performance.now() - asked;
          await p.lap(fenceOf(limit, line.length)).catch(() => {});
          answer = mail.next('answer');
          p.write(line).catch(() => {});
          mail.send({ t: 'right', n });
          if (n + 1 < total) input(n + 1);             // made while the program works
          const over = lookAfter(p), a = await Promise.race([answer, gone]).finally(over);
          slept = over();
          if (!a) { alive = false; break; }
          answer = null;
          const used = await p.usage().catch(() => null), ms = timeOf(a, used?.cpuMs);
          if (onceMore(n, a.result, ms)) break;
          on = add(a.result, ms, used?.memory);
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
        // It said itself what was wrong with the test before, and fell then. This one hadn't begun.
        if (d.code === FELL && at === n && n > first) continue;
        if (at > n) {                                  // the answer was there, and then it ended
          const a = await (answer ?? mail.next('answer', PRESS.makeMs));
          on = add(a.result, timeOf(a, d.cpuMs), d.memory);
          n += 1;
          continue;
        }
        // No test can be tried when it says so before it is ready, like a function that isn't there.
        const { ms, ...why } = broken ? { status: 'error', ms: 0, fault: broken.fault, text: broken.text, line: broken.line } : slept ? didNothing(limit) : late ? { ...WHOLE, ms: d.cpuMs } : fateOf(d, limit);
        mail.send({ t: 'fate', n, ...why, stderr: tail(d.stderr ?? ''), ready: !!ready });
        const { result, compile: mistake } = await mail.next('fate', PRESS.makeMs);
        if (mistake) return broke(mistake);
        const more = add(result, !ready ? null : why.status === 'slow' ? ms : Math.min(ms, limit), d.memory);
        n += 1;
        // One that ended before it was ready does so every time.
        on = more && !submit && (!!ready || n > first + 1);
      }
      for (const at = n; n < total; n++) {
        const { name, group } = plan.tests[n], cut = late && n === at && !tests.some((t) => t.status in VERDICTS);
        tests[n] = { name, group, ...(cut ? { status: 'slow', ms: null, memory: null, limit, fault: { fault: 'whole' } } : { status: 'skipped' }) };
      }
      const result = resultOf(order, { tests, compileMs: compiled(c) });
      // The look after each test can miss a few ms, the end of a process knows its highest.
      return { ...result, memory: largest([result.memory, highest]) };
    } catch (err) { check(); throw err instanceof MakerError ? new Broken(err.message) : err; } finally { mail.end(); }
  }

  try {
    const result = await (order.kind === 'program' ? programs() : problem());
    return { result: { ...result, took: Date.now() - begun }, cpuMs };
  } catch (err) {
    // Whatever ended it: a process that was still at work has cost something too.
    if (proc) { kill(); cpuMs += counted(await proc.done, startedAt, PRESS.clock); proc = null; }
    err.cpuMs = cpuMs;
    throw err;
  } finally {
    clearTimeout(whole);
    signal.removeEventListener('abort', kill);
    kill();
    await room?.close();
  }
}
