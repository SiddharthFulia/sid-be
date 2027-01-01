// Every number of this section. Each can be changed with an environment variable, and
// GET /api/ml/status tells the page most of them. README.md has them as a table.

import path from 'path';
import { MB, int as read } from '../editor/config.js';

const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export { MB };
const GB = 1024 * MB;

/** What the environment sets otherwise than it stands here: [{ name, value, standard }]. An old number there wins over a new one here, and nobody would know. The log says it at the start, and the owner's page shows it. */
export const SETTINGS = [];
function int(name, standard) {
  const value = read(name, standard);
  if (value !== standard) SETTINGS.push({ name, value, standard });
  return value;
}

// Who works without an account, and who is signed in.
const mine = (name, guest, account, unit = 1) => ({ guest: int(`ML_GUEST_${name}`, guest) * unit, account: int(`ML_ACCOUNT_${name}`, account) * unit });

export const LIMITS = {
  runsPerMinute:  mine('RUNS_PER_MINUTE', 6, 6),
  runsPerDay:     mine('RUNS_PER_DAY', 60, 120),
  serverSeconds:  mine('SERVER_SECONDS_PER_DAY', 20 * 60, 40 * 60),      // time at work in a day
  gpuSeconds:     mine('GPU_SECONDS_PER_DAY', 15 * 60, 30 * 60),
  pieceBytes:     mine('PIECES_MB_PER_DAY', 8 * 1024, 24 * 1024, MB),     // 1 GB of text in three passes is about 6 GB of pieces
  newBytes:       mine('NEW_MB_PER_DAY', 200, 200, MB),                  // data sets and numbers that come with an order, so that nobody fills the disk by deleting and sending again
  atOnce:         mine('AT_ONCE', 2, 3),                                 // waiting or running
  paused:         mine('PAUSED', 2, 5),
  bytes:          mine('MB', 40, 120, MB),
  datasets:       mine('DATASETS', 10, 60),
  runs:           mine('RUNS', 60, 400),
  models:         mine('MODELS', 20, 100),
  keepDays:       mine('KEEP_DAYS', 14, 365),                            // after the last use
  callsPerMinute: mine('CALLS_PER_MINUTE', 300, 300),
  triesPerMinute: mine('TRIES_PER_MINUTE', 30, 30),                      // orders, also those that are refused
  piecesPerMinute: mine('PIECES_PER_MINUTE', 1200, 1200),
  streams:        mine('STREAMS', 12, 12),                               // open at the same time

  // Everybody together
  allPerMinute:   int('ML_ALL_RUNS_PER_MINUTE', 240),                    // a hundred people in the same minute, and some who try twice
  allPerDay:      int('ML_ALL_RUNS_PER_DAY', 5000),
  allServerSeconds: int('ML_ALL_SERVER_MINUTES_PER_DAY', 16 * 60) * 60,
  allGpuSeconds:  int('ML_ALL_GPU_MINUTES_PER_DAY', 6 * 60) * 60,
  allPieceBytes:  int('ML_ALL_PIECES_GB_PER_DAY', 300) * GB,
  // Each open stream takes two connections of nginx, and with 768 of them (Ubuntu's standard) the whole API would stop
  // answering when they are used up. So the streams of this section take half of them at most
  allStreams:     int('ML_ALL_STREAMS', 192),
  allTabs:        int('ML_ALL_TABS', 96),                                // of these for GET /live. A page can do without that one, but a file only comes when its run is listened to
  totalBytes:     int('ML_TOTAL_MB', 768) * MB,                          // what people keep. The most; with little room on the disk it is less (store.js)
  waitingBytes:   int('ML_WAITING_MB', 1280) * MB,                       // numbers that came with an order and wait for their run: 160 of the largest
  ofFreeDisk:     0.25,                                                  // so much of what is free above the floor may each of the two fill

  // One address. It can be a school with a hundred people, so it may do much more than a person. But a new key costs nothing,
  // so these are what keeps one person from filling a line or using up the day of everybody
  ip: {
    atOnce:          int('ML_IP_AT_ONCE', 100),                          // waiting or running, in both lines
    inFront:         int('ML_IP_IN_FRONT', 20),                          // the 21st of them counts as a second run, see line.js
    runsPerMinute:   int('ML_IP_RUNS_PER_MINUTE', 120),
    runsPerDay:      int('ML_IP_RUNS_PER_DAY', 1000),
    time:            0.25,                                               // of everybody's time at work in a day
    pieceBytes:      int('ML_IP_PIECES_MB_PER_DAY', 75 * 1024) * MB,
    newBytes:        int('ML_IP_MB_PER_DAY', 1024) * MB,
    callsPerMinute:  int('ML_IP_CALLS_PER_MINUTE', 3000),
    triesPerMinute:  int('ML_IP_TRIES_PER_MINUTE', 200),
    piecesPerMinute: int('ML_IP_PIECES_PER_MINUTE', 6000),
    streams:         int('ML_STREAMS_PER_IP', 400),
  },

  // What may be sent
  packBytes:      int('ML_PACK_MB', 8) * MB,
  jsonBytes:      1 * MB,
  jsonParts:      50_000,
  headBytes:      512 * 1024,                                            // of a pack: 1,000 columns with their classes
  recipeBytes:    32 * 1024,
  rows:           200_000,
  columns:        1000,
  classes:        200,
  nameChars:      80,
  labelChars:     120,                                                   // name of a column or class
  largest:        1e15,
  compare:        6,
  page:           20,
  pageMost:       50,

  // What is kept of a run
  eventBytes:     256 * 1024,
  eventsBytes:    4 * MB,                                                // all of one run; then the pictures are left out
  resultBytes:    1 * MB,
  stateBytes:     8 * MB,
  workerJson:     2 * MB,                                                // of the PC in one body, without the large parts
  keepBytes:      24 * MB,                                               // of a pause, as JSON: the model and the rows for its scores
  replays:        int('ML_REPLAYS', 3),                                  // so many runs of a visitor keep their events
  curvePoints:    1000,
  eventHours:     int('ML_EVENT_HOURS', 24),                             // after that a finished run has its result and curves, not every event
  stillMs:        int('ML_STILL_MS', 30 * SECOND),                       // somebody who listens and reads nothing is cut off after this
  bodiesAtOnce:   int('ML_BODIES_AT_ONCE', 12),                          // large ones, 8 MB each, that are read and worked on at the same moment
  bodyWaitMs:     int('ML_BODY_WAIT_MS', 50 * SECOND),                   // and so long the others wait for that, before their first byte is read
  bodiesWaiting:  300,
  lookCells:      20_000,                                                // rows × features of a run that may be watched
};

// What both places have in common. A run with a file gives its place back while others wait, and goes on later.
const place = (name, { runMs, streamMs, sliceMs, ops, cells, queue, waitMs }) => ({
  runMs:          int(`ML_${name}_RUN_MS`, runMs),
  streamMs:       int(`ML_${name}_STREAM_MS`, streamMs),                 // a run with a file, in all
  sliceMs:        int(`ML_${name}_SLICE_MS`, sliceMs),
  ops:            int(`ML_${name}_OPS`, ops),                            // steps of arithmetic: only an outer wall, what decides is the time (pace.js)
  cells:          int(`ML_${name}_CELLS`, cells),                        // rows × features of a sample set
  queue:          int(`ML_${name}_QUEUE`, queue),
  doorMs:         int(`ML_${name}_DOOR_MS`, 6 * HOUR),                   // nobody is let into a line that is longer than this
  waitMs:         int(`ML_${name}_WAIT_MS`, waitMs),                     // for the first start, then it ends as WAITED
});

// The server: each training is a child process of its own (lane.js).
export const SERVER = {
  ...place('SERVER', { runMs: 5 * MINUTE, streamMs: 15 * MINUTE, sliceMs: 2 * MINUTE, ops: 1_000_000_000_000, cells: 20_000_000, queue: 150, waitMs: 8 * HOUR }),
  slots:          int('ML_SERVER_SLOTS', 2),                             // trainings at the same time. The second one only while (slots.js):
  slotFreeBytes:  int('ML_SLOT_FREE_MB', 2048) * MB,                     //   so much memory is free
  slotLateMs:     int('ML_SLOT_LATE_MS', 50),                            //   and the API was not so late in the last seconds
  planBytes:      int('ML_SERVER_PLAN_MB', 200) * MB,                    // what model.cost() and the data may need
  memoryBytes:    int('ML_SERVER_MEMORY_MB', 300) * MB,                  // the whole process is ended above this
  heapMb:         int('ML_SERVER_HEAP_MB', 220),
  attempts:       2,                                                     // a restart of the server in the middle of it is one
  stopMs:         int('ML_STOP_MS', 5 * SECOND),                         // after a stop, for the scores and the model of what was learned. Then it is ended the hard way
  startMs:        int('ML_START_MS', 30 * SECOND),                       // to load the code and make the numbers
  scoreMs:        int('ML_SCORE_MS', 45 * SECOND),                       // kept of runMs for the scores at the end
  // A run is refused when it is expected to take so many times as long as a training may: of a model whose pace two runs have
  // shown here, and of any other. cost() is an upper bound, and on easy data some models end after a hundredth of it.
  doubt:          { known: 1, fresh: int('ML_SERVER_DOUBT', 2) },
};
/** What is left for the training itself. */
export const trainMs = (left) => Math.max(left * 0.5, left - SERVER.scoreMs);
SERVER.trainMs = trainMs(SERVER.runMs);

// Short work on a table for the API (helper.js). One after the other, beside the slots: all together are the most that runs here.
export const HELPER = {
  memoryBytes:    int('ML_HELPER_MEMORY_MB', 200) * MB,                  // the whole process is ended above this. The largest table, 8 million numbers of one byte each, needs 180
  heapMb:         int('ML_HELPER_HEAP_MB', 80),
  line:           int('ML_HELPER_LINE', 150),                            // their numbers stay on the disk until it is their turn
  waitMs:         int('ML_HELPER_WAIT_MS', 50 * SECOND),
  partBytes:      1 * MB,
};

// The graphics card of the PC (card.js).
export const CARD = {
  ...place('GPU', { runMs: 10 * MINUTE, streamMs: 30 * MINUTE, sliceMs: 3 * MINUTE, ops: 100_000_000_000_000, cells: 200_000_000, queue: 150, waitMs: 8 * HOUR }),
  slots:          int('ML_GPU_SLOTS', 4),                                // the most. How many it is the PC says with each beat
  lostMs:         int('ML_GPU_LOST_MS', 12 * SECOND),                    // a run the PC doesn't name among those at work, and of which it said nothing for so long
  busyMs:         int('ML_GPU_BUSY_MS', 10 * MINUTE),                    // waiting for a card that does something else, or is off
  roomMs:         int('ML_GPU_ROOM_MS', 2 * HOUR),                       // waiting for a PC that only has no memory for it right now
  rooms:          9,                                                     // so often the PC may give one run back because its memory is needed, then the run ends or rests
  attempts:       3,                                                     // a PC that is closed or goes away in the middle of it is one
  rows:           { 't-sne': 50_000 },                                   // it compares all rows with each other. Every other model takes what a set has and `cells` allow
  memoryBytes:    int('ML_GPU_MEMORY_MB', 3072) * MB,
  temperature:    int('ML_GPU_TEMPERATURE', 83),
  onMs:           int('ML_GPU_ON_MS', 60 * SECOND),                      // after a beat
  knownMs:        int('ML_GPU_KNOWN_MS', 30 * SECOND),                   // after a start: so long a PC that hasn't said anything yet may still be there. It beats every 20 seconds
  silentMs:       int('ML_GPU_SILENT_MS', 45 * SECOND),                  // a run without a word from the worker is lost
  packBytes:      int('ML_GPU_PACK_MB', 40) * MB,                        // larger sample sets are made on the PC
  makeMs:         60 * SECOND,
  stopMs:         int('ML_GPU_STOP_MS', 6 * SECOND),                     // the PC hears of it within a second, then as on the server
  pollMs:         int('ML_GPU_POLL_MS', 10 * SECOND),                    // a piece is waited for so long in one request
  // A step takes from 0.004 to 3 ns there (56,000 pictures), because the number of batches decides and cost() doesn't tell
  // it. So only what is surely too long is refused, whatever was seen before.
  doubt:          { known: int('ML_GPU_DOUBT', 10), fresh: int('ML_GPU_DOUBT', 10) },
};
CARD.trainMs = CARD.runMs;                                               // the worker gives the scores their own time

// A file of any size comes in pieces (window.js, feed.js).
export const PIECES = {
  rows:           65_536,
  bytes:          4 * MB,                                                // the numbers of X in one piece
  headBytes:      64 * 1024,
  windowBytes:    int('ML_WINDOW_MB', 16) * MB,                          // of a run at work, here or on the way
  aheadBytes:     int('ML_AHEAD_MB', 8) * MB,                           // of each of the next ones in line
  aheads:         int('ML_AHEADS', 3),                                   // so many of them
  slowMs:         int('ML_PIECE_SLOW_MS', 5 * SECOND),                   // a slot that waited so long for pieces, and more than it worked, goes to somebody else meanwhile
  most:           16,                                                    // pieces in one window
  atOnce:         int('ML_PIECES_AT_ONCE', 4),                           // on their way for one run
  perSecond:      int('ML_PIECES_MB_PER_SECOND', 64) * MB,               // of everybody together. A crowd needs half as long again at 48, and the others don't feel the difference
  waitMs:         1000,                                                  // a piece that is too early for that waits so long, those of a run at work as long as it takes
  lookMs:         int('ML_LOOK_MS', 10 * SECOND),                        // for looking through one in the thread. It takes a few ms: after this the thread hangs, and a new one is begun
  lateMs:         int('ML_PIECE_LATE_MS', 20 * SECOND),                  // the next piece has to be here by then
  firstMs:        int('ML_PIECE_FIRST_MS', 5 * SECOND),                  // the first byte of the first one, when the slot is empty
  stillMs:        int('ML_PIECE_STILL_MS', 10 * SECOND),                 // every so often at least stillBytes of a piece have to come
  stillBytes:     int('ML_PIECE_STILL_KB', 160) * 1024,                  // 16 KB a second
  endMs:          int('ML_PIECE_END_MS', 90 * SECOND),                   // and nobody needs longer than this for one
  lates:          3,                                                     // in a row, then the run pauses
  forgiven:       32,                                                    // pieces learned since the last time it was late
  awayMs:         int('ML_AWAY_MS', 10 * SECOND),
  backMs:         int('ML_BACK_MS', 60 * SECOND),                        // after a start: so long nobody from before it is late or away, whoever isn't there yet is passed over
  keepMs:         int('ML_KEEP_MS', 30 * SECOND),
  feedMs:         int('ML_FEED_MS', 5 * SECOND),                         // the same wish is said again
  pausedMs:       int('ML_PAUSED_MS', 3 * DAY),
  attempts:       8,                                                     // restarts in the middle of one run
  passes:         50,
  parts:          1_000_000,
  fileRows:       20_000_000_000,
};

// Nobody's second run is overtaken by new people for longer than this (line.js).
export const AGED_MS = int('ML_AGED_MS', 10 * MINUTE);

export const DATA_DIR = path.resolve(process.env.ML_DATA_DIR || path.join(process.cwd(), 'data', 'ml'));
/** Training gives way to everything else on the computer. Only the tests may say no, or they stand still while others work on theirs. */
export const GIVES_WAY = process.env.NODE_ENV === 'production' || process.env.ML_GIVES_WAY !== 'no';
/** Models of the tests, never on the live server. Every folder in there has a model.js, as in shared/models. */
export const TEST_MODELS = process.env.NODE_ENV !== 'production' && process.env.ML_TEST_MODELS ? path.resolve(process.env.ML_TEST_MODELS) : null;
