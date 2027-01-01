// Long work, out of the way: while the API itself calculates, reads a large table or packs a map, nobody else gets an
// answer. So it goes to a thread, and this is the one way there.
//
//   const sums = new Side('../services/physics/jobs.js', { idle: 30_000 });      the path as seen from workers/side.js
//   const out = await sums.run('simulate', [params], { signal });                calls its function simulate(params)
//
// The thread starts with the first job, does one after the other, and ends when nobody has asked for `idle` ms, so that it
// takes no memory for nothing. What goes in and comes out is copied, and that happens here: large things should be bytes.
// They are handed over without a copy, in both directions.

import { Worker } from 'node:worker_threads';
import logger from './logger.js';

const all = new Set();
const LOOK = 200, MB = 1024 * 1024;      // ms between two looks at the memory of a thread that works
/** What the process holds outside of the API itself: the threads, and what was given to them. */
const others = () => { const m = process.memoryUsage(); return m.rss - m.heapTotal - m.external; };
const tooMuch = () => Object.assign(new Error('it took too much memory'), { code: 'TOO_MUCH' });

export class Side {
  /**
   * `heap`: MB of objects and texts the thread may hold; Node ends it there. Buffers lie outside of that and nobody counts
   * them, so `most` is for everything together: over it the thread is ended too. Either way the job fails with the code
   * TOO_MUCH, nobody does it again, and the API goes on.
   * `nice`: 1 to 19, behind everything else when the processor is busy (Linux).
   */
  constructor(module, { idle = 60_000, heap = 128, most = heap + 256, nice = 0 } = {}) {
    Object.assign(this, { module, idle, heap, most, nice, line: [], now: null, thread: null, timer: null, no: 0, held: 0 });
    all.add(this);
  }

  /**
   * `give`: buffers in `args` that are given away. `signal`: who waited is gone, so a job that hasn't begun is left out.
   * `longest`: ms for the job itself; then its thread is ended and the error has the code TOO_LONG.
   */
  run(what, args = [], { give = [], signal, longest } = {}) {
    return new Promise((done, fail) => {
      this.line.push({ id: this.no += 1, what, args, give, signal, longest, done, fail });
      this.next();
    });
  }

  next() {
    while (!this.now && this.line.length) {
      const job = this.line.shift();
      if (job.signal?.aborted) { job.fail(Object.assign(new Error('nobody waits for it any more'), { code: 'GONE' })); continue; }
      clearTimeout(this.timer);
      this.thread ??= this.start();
      this.thread.ref();
      this.now = job;
      this.watch(job);
      if (job.longest) job.stop = setTimeout(() => { this.lost?.(Object.assign(new Error('it took too long'), { code: 'TOO_LONG' })); }, job.longest).unref();
      try { this.thread.postMessage({ id: job.id, what: job.what, args: job.args }, job.give); } catch (err) { this.over(job); job.fail(err); }
    }
    if (this.now || !this.thread) return;
    this.thread.unref();
    clearTimeout(this.timer);
    if (this.idle !== Infinity) this.timer = setTimeout(() => this.end(), this.idle).unref();
  }

  /** What the thread holds, in bytes. When it doesn't say so within `LOOK` ms, as much as it may. */
  async holds() {
    const { thread } = this;
    if (!thread) return 0;
    const said = thread.getHeapStatistics?.().then((m) => m.total_heap_size + m.external_memory, () => 0);
    return Promise.race([said, new Promise((r) => { setTimeout(r, LOOK, this.now || said ? this.most * MB : 0).unref(); })].filter(Boolean));
  }

  /**
   * Asks the thread how much it holds. It answers in the middle of its work, but not inside one long call, a question to the
   * database: then the whole process is looked at, by how much it has grown since the job began, without what the API
   * took and by how much the other threads have grown since their last job.
   */
  watch(job) {
    const from = others(), rest = [...all].filter((s) => s !== this).map((side) => ({ side, held: side.held })), { thread } = this;
    let asked = false, looks = false;
    const full = (bytes) => this.now === job && bytes > this.most * MB;
    const grown = async () => {
      if (looks || !full(others() - from)) return;
      looks = true;
      const theirs = await Promise.all(rest.map(async ({ side, held }) => Math.max(0, await side.holds() - held)));
      if (full(others() - from - theirs.reduce((n, bytes) => n + bytes, 0))) this.lost?.(tooMuch());
      looks = false;
    };
    job.eye = setInterval(() => {
      if (asked || !thread.getHeapStatistics) { grown(); return; }
      asked = true;
      thread.getHeapStatistics().then((m) => { asked = false; if (full(m.total_heap_size + m.external_memory)) this.lost?.(tooMuch()); }, () => {});
    }, LOOK).unref();
  }

  /** The job is done, or lost. */
  over(job) { this.now = null; clearTimeout(job?.stop); clearInterval(job?.eye); }

  start() {
    const thread = new Worker(new URL('../workers/side.js', import.meta.url), { execArgv: [], workerData: { module: this.module, nice: this.nice }, resourceLimits: { maxOldGenerationSizeMb: this.heap, maxYoungGenerationSizeMb: 24 } });
    const lost = (err) => {
      if (this.thread !== thread) return;
      this.thread = null;
      thread.terminate();
      const job = this.now;
      this.over(job);
      job?.fail(err);
      if (job) logger.error(`The thread of ${this.module} ended during ${job.what}: ${err.code ?? err.message}`);
      this.next();
    };
    this.held = 0;
    thread.on('message', ({ id, value, error, holds }) => {
      const job = this.now;
      if (job?.id !== id) return;
      this.held = holds;                // after its last job, in bytes
      this.over(job);
      if (error) job.fail(Object.assign(new Error(error.message), error)); else job.done(value);
      this.next();
    });
    this.lost = lost;
    thread.on('error', (err) => lost(err.code === 'ERR_WORKER_OUT_OF_MEMORY' ? tooMuch() : err));
    thread.on('exit', () => lost(new Error('the thread ended')));
    return thread;
  }

  /** Ends the thread when it has nothing to do. The next job starts a new one. */
  end() {
    clearTimeout(this.timer);
    const { thread } = this;
    if (!thread || this.now) return;
    this.thread = null;
    thread.postMessage(null);
  }
}

/** For the memory of the server: the threads that run now. */
export const sides = () => [...all].filter((s) => s.thread).map((s) => ({ module: s.module, waiting: s.line.length + (s.now ? 1 : 0), heap: () => s.thread?.getHeapStatistics?.() }));

/** A signal for run() that fires when the visitor leaves before his answer. */
export function gone(res) {
  const stop = new AbortController();
  res.once('close', () => { if (!res.writableFinished) stop.abort(); });
  return stop.signal;
}
