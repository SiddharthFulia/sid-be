// For tests in which a process dies in the middle without a word. Of a child of our own there is a handle, and
// child.kill() is enough. Of a child of that child we only know a number, out of a file or from earlier, and nobody
// may be ended by that alone: a number is given out again as soon as its process is gone, on Windows within seconds,
// and then it is somebody else's. So such a process is asked to end itself, and only who has that number and watches
// that folder hears it.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { isMainThread } from 'node:worker_threads';

const order = (folder, pid) => path.join(folder, `end-${pid}`);

/** In the process, as early as possible (`node --import`). */
export function endWhenAsked(folder) {
  if (!isMainThread) return;
  const mine = order(folder, process.pid);
  fs.rmSync(mine, { force: true });              // for one that had this number before
  setInterval(() => { if (fs.existsSync(mine)) { fs.rmSync(mine, { force: true }); process.kill(process.pid, 'SIGKILL'); } }, 10).unref();
}
/** In the test. It happens a moment later, or never when nobody of this folder has that number. */
export const askToEnd = (folder, pid) => fs.writeFileSync(order(folder, pid), '');

/** Whether somebody has that number, and not who. */
export const taken = (pid) => { try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; } };

/**
 * For one that hangs and hears nothing any more. `life` is that of its parent: from when to when it lived. The process is
 * ended only when it is ours beyond doubt: it has the number, `parent` was its parent, it began within that life, and
 * `script` is in its words. It is held open while that is looked at, so the number can't change hands in between.
 * Gives back 'gone', 'ended' or 'somebody else'. Throws, and ends nobody, when it can't be said.
 */
export function endOurs(pid, { parent, life: { from, to }, script, folder }) {
  if (![pid, parent].every((n) => Number.isInteger(n) && n > 1)) throw new Error(`no numbers of processes: ${pid}, ${parent}`);
  const unsure = (why) => new Error(`process ${pid} is still there, and it can't be said whose it is, so nobody was ended: ${why}`);
  if (process.platform === 'linux') {
    // A process there is an orphan once its parent is gone. Its folder says it just as well: nobody else has that one.
    let where, words;
    try { where = fs.readlinkSync(`/proc/${pid}/cwd`); words = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8'); } catch (err) { if (!taken(pid)) return 'gone'; throw unsure(err.code); }
    if (where !== fs.realpathSync(folder) || !words.includes(script)) return 'somebody else';
    process.kill(pid, 'SIGKILL');
    return 'ended';
  }
  const text = `$ErrorActionPreference = 'Stop'
    try { $p = [Diagnostics.Process]::GetProcessById(${pid}) } catch { 'gone'; exit }
    try { $null = $p.Handle } catch { 'somebody else'; exit }
    $at = ([DateTimeOffset]$p.StartTime).ToUnixTimeMilliseconds()
    $w = Get-CimInstance Win32_Process -Filter 'ProcessId = ${pid}'
    if ($p.HasExited) { 'gone' }
    elseif ($at -gt ${to} -or -not "$($w.CommandLine)".Contains($env:SCRIPT)) { 'somebody else' }
    elseif ($w.ParentProcessId -eq ${parent} -and $at -ge ${from}) { $p.Kill(); 'ended' }
    else { 'another parent, or older than it' }`;
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', text], { encoding: 'utf8', timeout: 60_000, windowsHide: true, env: { ...process.env, SCRIPT: script } }), said = r.stdout?.trim();
  if (!['gone', 'ended', 'somebody else'].includes(said)) throw unsure(said || r.stderr || r.error?.message || r.status);
  return said;
}
