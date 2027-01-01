// The room in which programs of visitors run, as the settings know it. scripts/judge-setup.sh puts it
// there and looks after it; scripts/care.sh starts that as a job like any other. From here only words
// go along that stand below or in that script's own list of tools.

import fs from 'node:fs/promises';

import logger from '../../helpers/logger.js';
import { ask, supported } from './script.js';

/** What the owner can press. `clock` is missing on purpose: that one only comes from the clock below. */
export const ORDERS = ['plan', 'install', 'check', 'look', 'renew', 'switch-on', 'switch-off', 'undo'];
export const TOOL = /^[a-z][a-z0-9]{1,15}$/;

/** The tools of the setup: [{ id, label, sets, bytes, loadBytes }], or null when this version has none. */
export async function tools() {
  const text = await fs.readFile('scripts/judge-setup.sh', 'utf8').catch(() => null);
  if (text === null) return null;
  return [...text.matchAll(/^([a-z][a-z0-9]{1,15})\|(small all|all)\|([^|\n]{1,120})\|(\d{1,6})\|[^|\n]*\|[^|\n]*\|(\d{1,6})$/gm)]
    .map(([, id, sets, label, mb, load]) => ({ id, label, sets: sets.split(' '), bytes: mb * 1_048_576, loadBytes: load * 1_048_576 }));
}

/**
 * Once a day. Renews the room, if its owner has switched that on, and never beside another job: then it
 * tries again half an hour later. `start` is the one of index.js.
 */
export async function clock(start, { tries = 8, pause = 30 * 60_000 } = {}) {
  if (!supported()) return null;
  const { judge } = await ask(['judge']);
  if (judge?.state?.daily !== true) return null;
  const { job, busy } = await start({ args: ['judge', 'clock'] });
  if (busy && tries > 1) setTimeout(() => { clock(start, { tries: tries - 1, pause }).catch((err) => logger.warn(`[care] the room for programs: ${err.message}`)); }, pause).unref();
  return job ?? null;
}
