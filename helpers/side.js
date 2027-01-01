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

export class Side {
  /** `heap`: MB the thread may fill. `nice`: 1 to 19, behind everything else when the processor is busy (Linux). */
  constructor(module, { idle = 60_000, heap = 128, nice = 0 } = {}) {
    Object.assign(this, { module, idle, heap, nice, line: [], now: null, thread: null, timer: null, no: 0 });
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
      if (job.longest) job.stop = setTimeout(() => { this.lost?.(Object.assign(new Error('it took too long'), { code: 'TOO_LONG' })); }, job.longest).unref();
      try { this.thread.postMessage({ id: job.id, what: job.what, args: job.args }, job.give); } catch (err) { clearTimeout(job.stop); this.now = null; job.fail(err); }
    }
    if (this.now || !this.thread) return;
    this.thread.unref();
    clearTimeout(this.timer);
    if (this.idle !== Infinity) this.timer = setTimeout(() => this.end(), this.idle).unref();
  }

  start() {
    const thread = new Worker(new URL('../workers/side.js', import.meta.url), { execArgv: [], workerData: { module: this.module, nice: this.nice }, resourceLimits: { maxOldGenerationSizeMb: this.heap, maxYoungGenerationSizeMb: 24 } });
    const lost = (err) => {
      if (this.thread !== thread) return;
      this.thread = null;
      thread.terminate();
      const job = this.now;
      this.now = null;
      clearTimeout(job?.stop);
      job?.fail(err);
      if (job) logger.error(`The thread of ${this.module} ended during ${job.what}: ${err.code ?? err.message}`);
      this.next();
    };
    thread.on('message', ({ id, value, error }) => {
      const job = this.now;
      if (job?.id !== id) return;
      this.now = null;
      clearTimeout(job.stop);
      if (error) job.fail(Object.assign(new Error(error.message), error)); else job.done(value);
      this.next();
    });
    this.lost = lost;
    thread.on('error', lost);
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
