// Every number of this section. Each can be changed with an environment variable.

import path from 'path';
import { MB, int } from '../editor/config.js';

export const DAY = 86_400_000;
export { MB };
// Who works without an account, and who is signed in.
const mine = (name, guest, account, unit = 1) => ({ guest: int(`ALGO_GUEST_${name}`, guest) * unit, account: int(`ALGO_ACCOUNT_${name}`, account) * unit });

export const LIMITS = {
  runs:        mine('RUNS', 500, 3000),                 // kept, the newest
  texts:       mine('TEXTS', 100, 500),                 // different codes and errors kept, the newest
  bytes:       mine('KB', 512, 4096, 1024),             // of them, packed
  runsPerDay:  mine('RUNS_PER_DAY', 600, 1500),
  historyDays: int('ALGO_GUEST_HISTORY_DAYS', 90),      // after the last visit of a guest
  guestDays:   int('ALGO_GUEST_DAYS', 365),             // the same for a guest without a star and a solved question; the others stay
  countDays:   400,                                     // numbers by day, for the owner
  judgedDays:  7,                                       // for so long a run of our own judge is known by its id
  copies:      int('ALGO_COPIES', 2),                   // of who starred and solved what, one each day
  newest:      2000,                                    // runs the owner can page through

  // One address. Behind one can be a school or everybody of one provider.
  callsPerMinute:  int('ALGO_IP_CALLS_PER_MINUTE', 300),
  writesPerMinute: int('ALGO_IP_WRITES_PER_MINUTE', 90),
  ipRunsPerDay:    int('ALGO_IP_RUNS_PER_DAY', 5000),
  ipBytesPerDay:   int('ALGO_IP_MB_PER_DAY', 16) * MB,
  ipGuestsPerDay:  int('ALGO_IP_GUESTS_PER_DAY', 300),
  ipStarsPerDay:   int('ALGO_IP_STARS_PER_DAY', 1000),
  ipSamePerDay:    int('ALGO_IP_SAME_PER_DAY', 10),     // new stars for one question, and new people who solved it, as with the likes of the games

  // Everybody together
  allRunsPerDay:   int('ALGO_ALL_RUNS_PER_DAY', 400_000),
  fileBytes:       int('ALGO_MOST_MB', 2048) * MB,      // above it the codes of who was away longest go
  line:            int('ALGO_LINE', 5000),              // writes that may wait for the disk
  batch:           500,                                 // and go in one step

  codeChars:   50_000,
  errorChars:  2000,
  nameChars:   80,
  brought:     3000,                                    // solved ones from before, at once
  page:        30,
  pageMost:    100,
  weeks:       53,
};

export const DATA_DIR = process.env.ALGO_DATA_DIR || path.join(process.cwd(), 'data', 'algo');
export const FILE = path.join(DATA_DIR, 'algo.db');

export const kindOf = (owner) => (owner.startsWith('a:') ? 'account' : 'guest');
export const dayNo = (at) => Math.floor(at / DAY);
export const dayName = (day) => new Date(day * DAY).toISOString().slice(0, 10);
