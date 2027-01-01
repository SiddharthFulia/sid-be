// The process in which visitors' numbers are worked on (workers/mlRun.js): lowest priority, a heap of its own size, no
// secret in its environment, nothing to read but the files of this section, and no code out of texts.

import { fork } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { GIVES_WAY, SERVER, TEST_MODELS } from './config.js';

const RUN = fileURLToPath(new URL('../../workers/mlRun.js', import.meta.url)), HOME = path.resolve(path.dirname(RUN), '..');
const NICE = GIVES_WAY && os.platform() === 'linux' ? ['/usr/bin/nice', '/bin/nice'].find((f) => fs.existsSync(f)) : null;

/** What the child may read: this section, and nothing that holds a secret. Only where this Node knows how to forbid the rest. */
const may = () => {
  const flag = ['--permission', '--experimental-permission'].find((f) => process.allowedNodeEnvironmentFlags.has(f));
  if (!flag) return [];
  const read = ['services/ml', 'services/editor/config.js', 'helpers/refuse.js', 'workers/mlRun.js', 'workers/mlWatch.js', 'package.json'].map((f) => path.join(HOME, f));
  return [flag, '--allow-worker', ...[...read, ...(TEST_MODELS ? [TEST_MODELS] : [])].map((f) => `--allow-fs-read=${fs.existsSync(f) && fs.statSync(f).isDirectory() ? path.join(f, '*') : f}`)];
};
const MAY = ['--max-semi-space-size=8', '--disallow-code-generation-from-strings', '--no-warnings', ...may()];
/** The end of a child, after its last words: on a busy computer 'exit' can come before the messages that were sent first. then(code, signal) */
export function whenOver(child, then) {
  child.once('exit', (code, signal) => {
    let told = false;
    const tell = () => { if (told) return; told = true; clearTimeout(timer); setImmediate(then, code, signal); };
    const timer = setTimeout(tell, 2000);
    if (child.connected) child.once('disconnect', tell); else tell();
  });
}
/** A fresh process that waits for its order. heapMb: of its objects; all of its memory is watched from inside (workers/mlWatch.js). */
export function startChild(heapMb = SERVER.heapMb) {
  const flags = [`--max-old-space-size=${heapMb}`, ...MAY];
  const env = { NODE_ENV: process.env.NODE_ENV ?? '', ML_SERVER_PID: String(process.pid), ...(process.env.SystemRoot && { SystemRoot: process.env.SystemRoot }), ...(TEST_MODELS && { ML_TEST_MODELS: TEST_MODELS }), ...(!GIVES_WAY && { ML_GIVES_WAY: 'no' }) };
  // Through `nice`, so that every thread of it has the lowest priority from its first moment.
  const child = fork(RUN, [], { execPath: NICE ?? process.execPath, execArgv: NICE ? ['-n', '19', process.execPath, ...flags] : flags, env, serialization: 'advanced', stdio: ['ignore', 'ignore', 'pipe', 'ipc'], cwd: HOME, windowsHide: true });
  if (!NICE && GIVES_WAY) try { os.setPriority(child.pid, os.constants.priority.PRIORITY_LOW); } catch { /* then as it is */ }
  return child;
}
