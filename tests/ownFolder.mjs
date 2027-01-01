// Import this first. The database lives in the folder a process starts in
// (services/aiVideo/db.js), so a test started in the project folder would use,
// and change, the real one. This gives the test file an empty folder instead.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = process.cwd();
const remove = (dir) => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* Windows keeps an open database until the process ends */ } };
// What others left behind goes. The number in the name is that of the process it belongs to: while that one
// runs its folder is in use, however old it looks. Without a number nobody can tell, so that stays for hours.
const isThere = (pid) => { try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; } };
for (const name of fs.readdirSync(os.tmpdir())) {
  const mine = name.match(/^sid-be-tests?-(?:(\d+)-)?/);
  if (!mine) continue;
  const old = path.join(os.tmpdir(), name), minutes = mine[1] && !isThere(Number(mine[1])) ? 10 : 360;
  if (Date.now() - fs.statSync(old, { throwIfNoEntry: false })?.mtimeMs > minutes * 60_000) remove(old);
}
const folder = fs.mkdtempSync(path.join(os.tmpdir(), `sid-be-tests-${process.pid}-`));
process.env.DOTENV_CONFIG_PATH = path.join(folder, 'none.env');
process.chdir(folder);
process.on('exit', () => { process.chdir(home); remove(folder); });
