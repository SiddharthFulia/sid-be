// The other end of helpers/side.js: does the jobs of one module, one after the other. `null` ends it.
import fs from 'node:fs';
import os from 'node:os';
import { parentPort, workerData } from 'node:worker_threads';

if (workerData.nice) {
  // On Linux a thread has a number of its own, and a place of its own in the queue for the processor.
  try { os.setPriority(Number(fs.readlinkSync('/proc/thread-self').split('/').pop()), workerData.nice); } catch { /* not Linux */ }
}
const jobs = await import(workerData.module);

/** Bytes that fill a buffer of their own are handed over, the others are copied. */
const whole = (value) => [value, ...Object.values(value && typeof value === 'object' && !ArrayBuffer.isView(value) ? value : {})]
  .filter((v) => ArrayBuffer.isView(v) && v.byteLength > 4096 && v.byteLength === v.buffer.byteLength).map((v) => v.buffer);

parentPort.on('message', async (job) => {
  if (!job) { await jobs.end?.(); process.exit(); }
  try {
    const value = await jobs[job.what](...job.args);
    parentPort.postMessage({ id: job.id, value }, [...new Set(whole(value))]);
  } catch (err) {
    parentPort.postMessage({ id: job.id, error: { message: err.message, name: err.name, code: err.code, status: err.status, data: err.data } });
  }
});
