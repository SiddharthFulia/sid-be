// Starts ffmpeg and ffprobe for work inside the API, and knows them all: none outlives this process.
// One that went on alone would write into a file that the next process is making anew.

import { spawn, spawnSync } from 'node:child_process';

// On Linux the kernel ends them with us, even if we are killed, and they give way to the answers of the server, as in
// services/editor/ffmpeg.js. What of it is there is found out once, when the server starts.
const works = ([cmd, ...args]) => spawnSync(cmd, [...args, 'true'], { stdio: 'ignore' }).status === 0;
const AROUND = process.platform === 'linux' ? [['setpriv', '--pdeathsig', 'KILL'], ['nice', '-n', '15'], ['ionice', '-c', '3']].filter(works).flat() : [];
const running = new Set();
let over = false;

/** As spawn of node:child_process. */
export function program(name, args, options = {}) {
  if (over) throw new Error('the server is restarting');
  const [cmd, ...all] = [...AROUND, name, ...args];
  const child = spawn(cmd, all, { windowsHide: true, ...options });
  running.add(child);
  for (const end of ['close', 'error']) child.once(end, () => running.delete(child));
  return child;
}
/** At the end of this process. No new one begins after it. */
export function endPrograms() { over = true; for (const child of running) child.kill('SIGKILL'); }
