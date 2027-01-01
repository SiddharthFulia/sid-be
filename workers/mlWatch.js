// Stands beside the training in its process (mlRun.js) and is never busy, whatever the training does. It ends the process
// when all of its memory is too much (typed arrays too, which --max-old-space-size doesn't count), when its time is long
// over, and when the server that started it is gone.
import fs from 'node:fs';
import { workerData } from 'node:worker_threads';

// The server says who it is: should it be gone before this line is reached, process.ppid is somebody else already.
const { bytes, every, until } = workerData, pause = new Int32Array(new SharedArrayBuffer(4)), parent = Number(process.env.ML_SERVER_PID) || process.ppid;
const end = (why) => { try { fs.writeSync(2, `ML:${why}\n`); } catch { /* nobody listens */ } process.kill(process.pid, 'SIGKILL'); };
// Linux gives a process another parent when its own is gone. Windows keeps the number, so there it is asked for.
const alone = () => { if (process.ppid !== parent) return true; try { process.kill(parent, 0); return false; } catch (err) { return err.code === 'ESRCH'; } };
for (let n = 0; ; n++) {
  if (process.memoryUsage.rss() > bytes) end('MEMORY');
  if (n % 50 === 0 && (Date.now() > until || alone())) end('ALONE');
  Atomics.wait(pause, 0, 0, every);
}
