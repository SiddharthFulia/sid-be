// The judge's side of the thread in workers/judgeMaker.js. One for each slot, and it stays: the problems it has read and
// the right answers it has worked out are there for the next press. One that hangs is ended and replaced.

import { Worker } from 'node:worker_threads';
import { KEEP } from './config.js';

const FILE = new URL('../../workers/judgeMaker.js', import.meta.url);

/** The thread broke or hangs. That is our fault, never the visitor's. */
export class MakerError extends Error { constructor(message) { super(message); this.name = 'MakerError'; } }

export class Maker {
  constructor() { this.jobs = 0; this.thread = null; this.hear = null; this.fail = null; this.said = []; this.reading = false; }

  /** Starts the thread before it is needed: reading its files takes longer than a small program. */
  warm() {
    if (this.thread) return;
    const thread = new Worker(FILE, { workerData: { answers: KEEP.answers }, resourceLimits: { maxOldGenerationSizeMb: 512 } });
    thread.unref();
    this.thread = thread;
    thread.on('message', (m) => { if (this.thread === thread && m.job === this.jobs) { if (m.t === 'read') this.pass(); else this.hear?.(m); } });
    const gone = (why) => { if (this.thread !== thread) return; this.thread = null; this.fail?.(new MakerError(why)); };
    thread.on('error', (err) => gone(err.code ?? err.message));
    thread.on('exit', (code) => gone(`ended with ${code}`));
  }
  /** A press begins. hear(message) gets everything that is said about it, fail(err) at most one thing: that the thread is gone. */
  begin(order, hear, fail) {
    this.warm();
    this.jobs += 1;
    this.hear = hear;
    this.fail = fail;
    this.said = [];
    this.reading = false;
    this.send({ t: 'begin', order });
  }
  send(message, transfer) {
    // What the program said before that is read before that.
    if (this.said.length) this.pass();
    this.thread?.postMessage({ job: this.jobs, ...message }, transfer);
  }
  /**
   * Bytes that the program said. A program can say a hundred thousand little pieces in a moment, and each of them would
   * make the thread search again. So what comes while it reads is collected and goes over in one piece.
   */
  out(buffer) { this.said.push(buffer); if (!this.reading) this.pass(); }
  pass() {
    this.reading = this.said.length > 0;
    if (!this.reading) return;
    const bytes = new Uint8Array(Buffer.concat(this.said));
    this.said = [];
    this.thread?.postMessage({ job: this.jobs, t: 'out', bytes }, [bytes.buffer]);
  }
  end() { this.send({ t: 'end' }); this.hear = null; this.fail = null; }
  /** It hangs: away with it. */
  drop() { const { thread } = this; this.thread = null; this.hear = null; this.fail = null; thread?.terminate(); }
  close() { this.drop(); }
}
