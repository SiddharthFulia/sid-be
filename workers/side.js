// The other end of helpers/side.js: does the jobs of one module, one after the other. `null` ends it.
import fs from 'node:fs';
import os from 'node:os';
import v8 from 'node:v8';
import vm from 'node:vm';
import { parentPort, workerData } from 'node:worker_threads';

if (workerData.nice) {
  // On Linux a thread has a number of its own, and a place of its own in the queue for the processor.
  try { os.setPriority(Number(fs.readlinkSync('/proc/thread-self').split('/').pop()), workerData.nice); } catch { /* not Linux */ }
}
const jobs = await import(workerData.module);

/** Bytes that fill a buffer of their own are handed over, the others are copied. */
const whole = (value) => [value, ...Object.values(value && typeof value === 'object' && !ArrayBuffer.isView(value) ? value : {})]
  .filter((v) => ArrayBuffer.isView(v) && v.byteLength > 4096 && v.byteLength === v.buffer.byteLength).map((v) => v.buffer);

// What a large job leaves behind stays in memory until the next one needs the room, and that can be never. So a thread that
// has grown by more than 24 MB cleans up when it has been quiet for a second. It keeps nobody waiting but itself.
const GROWN = 24 * 1024 * 1024, filled = () => { const m = v8.getHeapStatistics(); return m.total_heap_size + m.external_memory; };
let clean = null, before = filled(), timer = null;
const quiet = () => {
  if (filled() - before < GROWN) return;
  if (!clean) { v8.setFlagsFromString('--expose-gc'); clean = vm.runInNewContext('gc'); }
  clean();
  before = filled();
};

parentPort.on('message', async (job) => {
  clearTimeout(timer);
  if (!job) { await jobs.end?.(); process.exit(); }
  try {
    const value = await jobs[job.what](...job.args);
    const give = [...new Set(whole(value))];
    parentPort.postMessage({ id: job.id, value, holds: filled() - give.reduce((n, b) => n + b.byteLength, 0) }, give);
  } catch (err) {
    parentPort.postMessage({ id: job.id, holds: filled(), error: { message: err.message, name: err.name, code: err.code, status: err.status, data: err.data } });
  }
  timer = setTimeout(quiet, 1000);
});
