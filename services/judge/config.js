// Every number of running visitors' programs. Each can be changed with an environment variable, and
// GET /api/judge/languages tells the page most of them. README.md has them as a table.

import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { int } from '../editor/config.js';

const KB = 1024, SECOND = 1000, MINUTE = 60 * SECOND;
export const MB = 1024 * KB;
export const DAY = 24 * 60 * MINUTE;

// Who presses without an account, and who is signed in.
const mine = (name, guest, account) => ({ guest: int(`JUDGE_GUEST_${name}`, guest), account: int(`JUDGE_ACCOUNT_${name}`, account) });

export const LIMITS = {
  perMinute:      mine('PER_MINUTE', 12, 20),
  perDay:         mine('PER_DAY', 300, 800),
  seconds:        mine('SECONDS_PER_DAY', 15 * 60, 30 * 60),             // in a day. What costs how much: PRESS.clock
  atOnce:         mine('AT_ONCE', 3, 4),                                 // waiting or running

  // One address can be a school
  ipPerMinute:    int('JUDGE_IP_PER_MINUTE', 200),
  ipPerDay:       int('JUDGE_IP_PER_DAY', 4000),
  ipSeconds:      int('JUDGE_IP_SECONDS_PER_DAY', 2 * 3600),
  ipAtOnce:       int('JUDGE_IP_AT_ONCE', 60),
  ipCalls:        int('JUDGE_IP_CALLS_PER_MINUTE', 900),
  streamsPerIp:   int('JUDGE_STREAMS_PER_IP', 80),
  ipTold:         int('JUDGE_IP_TOLD_PER_MINUTE', 400),                  // how many streams may be opened
  ipBytes:        int('JUDGE_IP_MB_PER_MINUTE', 24) * MB,                // programs in and results out, together

  // Everybody together
  allSeconds:     int('JUDGE_ALL_SECONDS_PER_DAY', 14 * 3600),
  line:           int('JUDGE_LINE', 300),
  doorMs:         int('JUDGE_DOOR_MS', 10 * MINUTE),                     // nobody is let into a line that is longer than this

  // What may be sent
  codeBytes:      64 * KB,
  ownTests:       12,
  ownBytes:       100 * KB,                                              // all inputs of one's own together
  stillMs:        int('JUDGE_STILL_MS', 30 * SECOND),                    // somebody who listens and reads nothing is cut off after this
};

// One press at work
export const PRESS = {
  // Measured: with two cores one press after the other is ready sooner than two at once, and the time it shows is always the
  // same. Each place needs two cores.
  slots:          int('JUDGE_SLOTS', os.availableParallelism() < 4 ? 1 : 2),
  nice:           int('JUDGE_NICE', 10),                                 // how far the judge and its rooms step back: 0 not at all, 19 the most
  attempts:       3,                                                     // a restart in the middle of it, or trouble with the room, is one
  refused:        10,                                                    // so often a room may not open before that counts as one: nothing was begun
  wholeMs:        int('JUDGE_WHOLE_MS', 60 * SECOND),                    // of the clock for all tests together. What the compiler may take stands in languages.js
  timeMs:         { least: 100, usual: 1000, most: 10 * SECOND },        // what an order may ask for one test
  memoryMb:       { least: 16, usual: 256, most: 512 },
  printBytes:     64 * KB,                                               // what a program may print in one test, its answer not counted
  answerBytes:    4 * MB,
  // The fence around a test: its limit, half of it on top, and time to start and to read the input. A program is only slow when
  // its own time says so (the reader of the website) or when it runs into the fence.
  fence:          { part: 0.5, ms: int('JUDGE_FENCE_MS', 700), startMs: int('JUDGE_START_MS', 4 * SECOND), perMb: 250, wall: 3, most: 60 * SECOND },
  // These start within a few ms. So each test has a process of its own, and its memory is its own. All others keep one for all tests.
  apart:          new Set(['c', 'cpp', 'rust', 'go']),
  // A program that has its input and does nothing only holds the slot. When it used less than this part of the processor for so
  // long it is ended, and the press with it.
  idle:           { ms: int('JUDGE_IDLE_MS', 2 * SECOND), part: 0.02 },
  clock:          int('JUDGE_CLOCK_PERCENT', 10) / 100,                  // a press costs its processor's time, or this much of the time it had the slot, whichever is more
  // What the compiler made for a Run starts again for the Submit of the same program (built.js). 0: it is compiled each time
  keepBuilt:      int('JUDGE_KEEP_BUILT', 1) === 1,
  builtMs:        3 * SECOND,                                            // to take it out of the room. After that it is compiled again next time
  makeMs:         int('JUDGE_MAKE_MS', 20 * SECOND),                     // our own part of one test: making the input, or the right answer
  ownMs:          { one: int('JUDGE_OWN_MS', SECOND), all: int('JUDGE_OWN_ALL_MS', 3 * SECOND) },   // and to check inputs of a visitor and answer them. It counts as their time
  shown:          2000,                                                  // letters of an input or an answer that go to the page
  // What is kept and sent of it, in bytes of JSON (short.js): all tests together, what the first one that isn't right printed,
  // what each other one printed, a text of an error, one of a compiler, and the most a result ever has.
  result:         { all: 64 * KB, first: 16 * KB, other: 3 * KB, error: 2 * KB, compiler: 8 * KB, most: 112 * KB },
};

// When the second slot is used
export const ROOM = {
  freeMb:         int('JUDGE_FREE_MB', 1500),                            // memory that has to be free
  othersBusy:     int('JUDGE_OTHERS_BUSY', 60) / 100,                    // of one core: what everything else on this machine may need
  lagMs:          int('JUDGE_API_LAG_MS', 40),                           // the API says how late it is. Above this it needs the processor itself
  lookMs:         2 * SECOND,
  againMs:        int('JUDGE_AGAIN_MS', 30 * SECOND),                     // one that isn't right is looked at again after this
  tryMs:          [300, 1000, 3000],                                     // one that only didn't open just now is tried again so soon, before anybody hears of it
};

// What is kept
export const KEEP = {
  doneMs:         int('JUDGE_KEEP_MS', 60 * MINUTE),                     // a result, for whoever comes back to it
  sameMs:         int('JUDGE_SAME_MS', 20 * MINUTE),                     // the same program with the same tests gets the same result
  awayMs:         int('JUDGE_AWAY_MS', 30 * SECOND),                     // a Run nobody listens to leaves the line. A Submit stays: its result goes into the history
  waitMs:         int('JUDGE_WAIT_MS', 30 * MINUTE),
  fileBytes:      int('JUDGE_FILE_MB', 200) * MB,                        // above this nothing new is taken. At three quarters of it the oldest results go before their hour is over
  builtBytes:     64 * MB,                                               // what the compiler made, in the memory of the judge (built.js)
  builtMs:        int('JUDGE_BUILT_MS', 20 * MINUTE),
  answers:        64 * MB,                                               // right answers in the memory of the judge
};

// Nobody is overtaken by new people for longer than this (order.js).
export const AGED_MS = int('JUDGE_AGED_MS', 2 * MINUTE);
/** How much earlier a slow one has to come to go before a quick one, in times of what it takes longer (order.js). 0: only who came first counts. */
export const QUICK = int('JUDGE_QUICK', 8);
/** What an address had of the place in the last `ms` counts: each `round` of it is one turn of everybody (order.js). */
export const HAD = { ms: 10 * MINUTE, round: int('JUDGE_ROUND_MS', 30 * SECOND) };
/** So many from one address have their turn together; the next ones count as their second press (order.js). */
export const ADDRESS_ROUND = int('JUDGE_ADDRESS_ROUND', 8);

export const QUEUES = { runs: 'code_runs', failed: 'code_runs_failed', dlx: 'code_runs.dlx' };
export const BEAT_MS = int('JUDGE_BEAT_MS', 2 * SECOND);
/** The disk was full: so long nobody of the judge tries to write again. */
export const FULL_MS = int('JUDGE_FULL_MS', 30 * SECOND);
/** The judge is there as long as it was heard of within this time. */
export const AWAY_MS = 6 * BEAT_MS;

export const DATA_DIR = path.resolve(process.env.JUDGE_DATA_DIR || path.join(process.cwd(), 'data', 'judge'));
/** The line between the API and the judge: a file only this user may open. Windows has no such files, so there it is a name. */
export const WIRE = process.platform === 'win32' ? `\\\\.\\pipe\\sid-judge-${crypto.createHash('sha256').update(DATA_DIR).digest('hex').slice(0, 16)}` : path.join(DATA_DIR, 'judge.sock');
/** A room for the tests. Never on the live server. */
export const TEST_ROOM = process.env.NODE_ENV !== 'production' && process.env.JUDGE_TEST_ROOM ? path.resolve(process.env.JUDGE_TEST_ROOM) : null;
