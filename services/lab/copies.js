// How often the code of a Lab demo is taken: one number per day, demo and framework.
// Nothing about the visitor is stored with it, no key, no address, no time of day.
//
// If the table can't be made, the server runs on without this counter, and both
// functions below throw CounterOff.

import { db } from '../aiVideo/db.js';
import logger from '../../helpers/logger.js';
import { ownerLook } from '../database/threads.js';
import { assertRoom } from '../diskRoom.js';

// The same names as LAB_KITS and KITS in the site's src/data/labKits.js.
// tests/lab compares them when the site's folder is there.
export const DEMOS = new Set([
  'aurora', 'morphing', 'marquee', 'textanim', 'neon', 'wave',
  'warp', 'neural', 'particles', 'glitch', 'matrix', 'fractal', 'holographic',
  'magnetic', 'cube', 'gradient', 'shadow',
  'solar', 'gameoflife', 'gravity',
  'sorting', 'pathfinding', 'bst', 'graph', 'rbtree', 'heap', 'dp',
  'tictactoe', 'code',
  'liquid-glass', 'scroll-reveal', 'flashlight', 'shatter', 'silk', 'photo-spiral',
]);
export const FRAMEWORKS = new Set(['react', 'tailwind', 'next', 'vue', 'svelte', 'angular', 'html', 'javascript', 'typescript', 'python', 'java', 'cpp']);

export const MOST_WEEKS = 104; // what the settings can ask for, and how long a day is kept
const BATCH = 500;             // old rows that go at once, so that nobody waits for it
const DAY = 86_400_000;

export class CounterOff extends Error {
  constructor() {
    super('Copies are not being counted right now.');
    Object.assign(this, { name: 'CounterOff', status: 503, code: 'NOT_AVAILABLE' });
  }
}

const WEEKS = `
  SELECT date(day, '-6 days', 'weekday 1') AS week, demo, framework, SUM(count) AS count
    FROM lab_copies WHERE day >= ?
   GROUP BY week, demo, framework
   ORDER BY week, count DESC, demo, framework`;

let q = null;
try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS lab_copies (
      day       TEXT NOT NULL,
      demo      TEXT NOT NULL,
      framework TEXT NOT NULL,
      count     INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (day, demo, framework)
    );
    CREATE INDEX IF NOT EXISTS idx_lab_copies_demo ON lab_copies(demo, framework, day);
  `);
  q = {
    add: db.prepare(`
      INSERT INTO lab_copies (day, demo, framework, count) VALUES (?, ?, ?, 1)
      ON CONFLICT(day, demo, framework) DO UPDATE SET count = count + 1`),
    drop: db.prepare(`DELETE FROM lab_copies WHERE rowid IN (SELECT rowid FROM lab_copies WHERE day < ? LIMIT ${BATCH})`),
  };
} catch (err) {
  q = null;
  logger.error('The table lab_copies could not be made, copies of the Lab stay uncounted', err.message);
}

const need = () => { if (!q) throw new CounterOff(); };

const dayOf = (time) => new Date(time).toISOString().slice(0, 10);

/** The Monday a day belongs to. */
const mondayOf = (time) => dayOf(time - ((new Date(time).getUTCDay() + 6) % 7) * DAY);

// Rows that no week of the settings reaches any more, looked for once a day, and
// again with the next copy as long as a whole batch was found.
let tidied = null;
function tidy(now) {
  const today = dayOf(now);
  if (tidied === today) return;
  try {
    if (q.drop.run(mondayOf(now - MOST_WEEKS * 7 * DAY)).changes < BATCH) tidied = today;
  } catch (err) {
    tidied = today;
    logger.warn(`[lab] old rows stay until tomorrow: ${err.message}`);
  }
}

/** Counts one copy. False: no such demo or framework. Throws CounterOff, and NoRoom when the disk is nearly full. */
export function countCopy(demo, framework, now = Date.now()) {
  if (!DEMOS.has(demo) || !FRAMEWORKS.has(framework)) return false;
  need();
  tidy(now);
  assertRoom(0, { message: 'The server is short of room, so copies are not being counted right now.' });
  q.add.run(dayOf(now), demo, framework);
  return true;
}

/** The last weeks, oldest first, also those without a copy: { weeks: [Monday], rows: [{ week, demo, framework, count }] }. */
export async function copiesByWeek(weeks = 12, now = Date.now()) {
  need();
  const list = Array.from({ length: weeks }, (_, i) => mondayOf(now - (weeks - 1 - i) * 7 * DAY));
  const [rows] = await ownerLook([WEEKS, [list[0]]]);
  return { weeks: list, rows };
}
