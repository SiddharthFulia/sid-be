// Import this first. The database lives in the folder a process starts in
// (services/aiVideo/db.js), so a test started in the project folder would use,
// and change, the real one. This gives the test file an empty folder instead.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = process.cwd();
const remove = (dir) => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* Windows keeps an open database until the process ends */ } };
for (const name of fs.readdirSync(os.tmpdir())) {
  const old = path.join(os.tmpdir(), name);
  if (name.startsWith('sid-be-test-') && Date.now() - fs.statSync(old, { throwIfNoEntry: false })?.mtimeMs > 600_000) remove(old);
}
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sid-be-test-'));
process.env.DOTENV_CONFIG_PATH = path.join(folder, 'none.env');
process.chdir(folder);
process.on('exit', () => { process.chdir(home); remove(folder); });
