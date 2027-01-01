// Loaded before the API and the rooms process in tests (`node --import`): two games of
// our own, and signals, which Windows can't deliver, through a file.
import childProcess from 'node:child_process';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import { isMainThread } from 'node:worker_threads';
import { endWhenAsked } from '../endItself.mjs';
import { GAMES, addGame } from '../../services/rooms/games.js';

const seats = [2, 3, 4, 5, 6, 7, 8], live = { kind: 'live', v: 1, hz: 64, late: false, idle: 45, goal: '' };
export const TEST_GAMES = {
  'test-live': { ...live, name: 'Test live', seats, options: { goal: [3, 200], seconds: [600, 1, 2, 5], trouble: ['no', 'step', 'write', 'bot', 'hang'] } },
  'test-late': { ...live, name: 'Test late', seats: [4, 2, 3], hz: 32, late: true, idle: 3, options: { goal: [200, 3], seconds: [600, 1, 2, 5], trouble: ['no', 'out'] } },
  'test-secret': { ...live, name: 'Test secret', seats, secret: true, options: { goal: [200], seconds: [600], trouble: ['no'] } },
  'test-table': { kind: 'turns', v: 1, name: 'Test table', goal: '', seats: [2], late: false, options: { clock: ['5+3', '0.05+0', '1+2'], trouble: ['no', 'wrong', 'endless'] } },
};
Object.assign(GAMES, TEST_GAMES);
for (const id of Object.keys(TEST_GAMES)) await addGame(id, new URL(`./games/${id === 'test-late' ? 'test-live' : id}.js`, import.meta.url).href);

os.setPriority = () => {};       // on a busy PC a process below the others gets next to no time

endWhenAsked(process.cwd());
if (isMainThread && process.env.TEST_SIGNAL) {
  const timer = setInterval(() => { if (fs.existsSync(process.env.TEST_SIGNAL)) { clearInterval(timer); process.emit('SIGINT', 'SIGINT'); } }, 10);
  timer.unref();
}

// The first rooms process never gets as far as "ready", and hears nothing either.
if (isMainThread && process.env.TEST_STUCK_START && /rooms\.js$/.test(process.argv[1] || '') && !fs.existsSync(process.env.TEST_STUCK_START)) {
  fs.writeFileSync(process.env.TEST_STUCK_START, '');
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);
}

// The rooms process gets its turn only every three seconds, as on a machine with far too much to do.
if (isMainThread && process.env.TEST_NO_TIME && /rooms\.js$/.test(process.argv[1] || '')) {
  const cell = new Int32Array(new SharedArrayBuffer(4));
  setTimeout(() => setInterval(() => Atomics.wait(cell, 0, 0, 3000), 1), 3000);
}

// The rooms process seems to need more memory than it may, from the moment the file is there
// to its end, whoever asks. The one after it is as large as it is.
if (isMainThread && process.env.TEST_SIGNAL && /rooms\.js$/.test(process.argv[1] || '')) {
  const { rss } = process.memoryUsage, file = `${process.env.TEST_SIGNAL}-memory`;
  let large = false;
  process.memoryUsage.rss = () => { if (!large && fs.existsSync(file)) { fs.rmSync(file); large = true; } return large ? 2 ** 30 : rss(); };
}

// On Windows Node lets a child die together with a parent that is killed. On Linux it
// lives on and notices the lost channel, and so it does here when a test asks for it.
if (process.env.TEST_LIKE_LINUX && process.platform === 'win32') {
  const { fork } = childProcess;
  childProcess.fork = (file, args, options) => fork(file, args, { ...options, detached: true, windowsHide: true });
  syncBuiltinESMExports();
}

// The API hears a moment later that the rooms process has a socket, as when it is busy
// just then. Until it knows, the socket is open in both.
if (process.env.TEST_BUSY_API && /server\.js$/.test(process.argv[1] || '')) {
  const { fork } = childProcess;
  childProcess.fork = (...what) => {
    const child = fork(...what), { emit } = child;
    child.emit = (name, m, ...more) => {
      if (m?.cmd !== 'NODE_HANDLE_ACK') return emit.call(child, name, m, ...more);
      setTimeout(() => emit.call(child, name, m, ...more), 200);
      return true;
    };
    return child;
  };
  syncBuiltinESMExports();
}
