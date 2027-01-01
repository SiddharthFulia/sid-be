// The small files in data/care through which the three processes of this server, the script that
// restarts them and the log of a restart speak with each other. Only the owner of the process may read them.
//
//   process-<name>.json    who runs: { pid, since, ending }, while it ends also { until, left }
//   restart.json           what the script wants: { job, mode, at, until }
//   affected-<name>.json   what was at work when <name> was restarted, until all of it has ended
//   <job>.jsonl            the log of a job, one line each. Lines are only ever added, whole, in one write

import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

const DIR = path.join(process.cwd(), 'data', 'care');
const JOB = /^[\w-]{1,64}$/;
const at = (name) => path.join(DIR, name);
const folder = () => fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });

/** Whole or not at all: whoever reads at the same moment gets the old one or the new one. */
export function put(name, value) {
  folder();
  const part = at(`.${name}.${randomBytes(4).toString('hex')}`);
  fs.writeFileSync(part, `${JSON.stringify(value)}\n`, { mode: 0o600 });
  // On Windows a file somebody has open can't be replaced for a moment.
  for (let tries = 0; ; tries += 1) {
    try { return fs.renameSync(part, at(name)); } catch (err) { if (tries === 20) { fs.rmSync(part, { force: true }); throw err; } }
  }
}
const parsed = (text) => { try { return JSON.parse(text); } catch { return null; } };
/** null when it isn't there, or is no JSON. */
export const get = (name) => { try { return parsed(fs.readFileSync(at(name), 'utf8')); } catch { return null; } };
export const getLater = (name) => fs.promises.readFile(at(name), 'utf8').then(parsed, () => null);
export const drop = (name) => fs.rmSync(at(name), { force: true });

/** One line for the log of a job. */
export function tell(job, line) {
  if (!JOB.test(String(job))) return;
  folder();
  fs.appendFileSync(at(`${job}.jsonl`), `${JSON.stringify({ at: new Date().toISOString(), ...line })}\n`, { mode: 0o600 });
}
export const isJob = (job) => JOB.test(String(job));
