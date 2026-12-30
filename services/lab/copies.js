// How often the code of a Lab demo is taken: one number per day, demo and framework.
// Nothing about the visitor is stored with it, no key, no address, no time of day.

import { db } from '../aiVideo/db.js';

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

const ADD = db.prepare(`
  INSERT INTO lab_copies (day, demo, framework, count) VALUES (?, ?, ?, 1)
  ON CONFLICT(day, demo, framework) DO UPDATE SET count = count + 1`);

const dayOf = (time) => new Date(time).toISOString().slice(0, 10);

/** The Monday a day belongs to. */
const mondayOf = (time) => dayOf(time - ((new Date(time).getUTCDay() + 6) % 7) * 86_400_000);

/** Counts one copy. False: no such demo or framework. */
export function countCopy(demo, framework, now = Date.now()) {
  if (!DEMOS.has(demo) || !FRAMEWORKS.has(framework)) return false;
  ADD.run(dayOf(now), demo, framework);
  return true;
}

/** The last weeks, oldest first, also those without a copy: { weeks: [Monday], rows: [{ week, demo, framework, count }] }. */
export function copiesByWeek(weeks = 12, now = Date.now()) {
  const list = Array.from({ length: weeks }, (_, i) => mondayOf(now - (weeks - 1 - i) * 7 * 86_400_000));
  const rows = db.prepare(`
    SELECT date(day, '-6 days', 'weekday 1') AS week, demo, framework, SUM(count) AS count
      FROM lab_copies WHERE day >= ?
     GROUP BY week, demo, framework
     ORDER BY week, count DESC, demo, framework`).all(list[0]);
  return { weeks: list, rows };
}
