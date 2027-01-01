// Loaded before the server and the worker in tests (`node --import`).

import fs from 'node:fs';
import os from 'node:os';
import { listen } from '../limits/rates.mjs';

listen();

// Tests can say how much disk is free: { freeBytes } over IPC, or TEST_FREE_BYTES.
let free = process.env.TEST_FREE_BYTES ? Number(process.env.TEST_FREE_BYTES) : null;
const real = fs.statfsSync;
fs.statfsSync = (...args) => (free === null ? real(...args) : { bavail: free, bsize: 1 });

// Outside Linux ffmpeg runs below normal priority. On a busy PC it then gets next to
// no time, and a clip of a second takes longer than a test waits.
os.setPriority = () => {};

// Nothing in the editor has a reason to call another server.
globalThis.realFetch = globalThis.fetch;
globalThis.fetch = (url) => { console.log(`OUTSIDE CALL ${url}`); return Promise.reject(new Error('no network in tests')); };

// Windows can't deliver SIGTERM to a child, so tests ask for a clean shutdown over IPC.
process.on('message', (m) => { if (m === 'shutdown') process.emit('SIGTERM', 'SIGTERM'); else if (m && 'freeBytes' in m) { free = m.freeBytes; process.send(m); } });
