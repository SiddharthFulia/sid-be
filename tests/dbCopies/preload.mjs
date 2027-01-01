// Loaded before the server and the copying process in tests (`node --import`).
import fs from 'node:fs';
import os from 'node:os';
import { endWhenAsked } from '../endItself.mjs';

endWhenAsked(process.cwd());
// How much is free on the invented disk: '9e9,1' says 9 GB at the first look and 1 byte from then on.
const free = process.env.TEST_FREE_BYTES?.split(',').map(Number);
if (free) fs.statfsSync = () => ({ bavail: free.length > 1 ? free.shift() : free[0], bsize: 1 });
// The same out of a file, for a disk that changes meanwhile, for all processes alike.
const said = process.env.TEST_FREE_FILE;
if (said) fs.statfsSync = () => ({ bavail: Number(fs.readFileSync(said, 'utf8')), bsize: 1 });
// On a busy PC a process below normal priority gets next to no time.
os.setPriority = () => {};
// A copy that lasts as long as the test wants: it begins when that file is there.
const hold = process.env.TEST_COPY_BEGINS_WITH, still = new Int32Array(new SharedArrayBuffer(4));
if (hold && process.argv[1]?.endsWith('databaseCopy.js')) for (const end = Date.now() + 120_000; !fs.existsSync(hold) && Date.now() < end;) Atomics.wait(still, 0, 0, 20);
// Windows can't deliver SIGINT to a child, so the test asks for it.
if (process.env.TEST_SERVER && process.argv[1]?.endsWith('server.js')) process.on('message', (m) => { if (m === 'shutdown') process.emit('SIGINT', 'SIGINT'); });
