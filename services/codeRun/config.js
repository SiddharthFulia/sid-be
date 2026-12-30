// Every number and every language of the Run button in one place.

const KB = 1024;
const MINUTE = 60_000;

export const LIMITS = {
  sourceBytes: 20 * KB,
  stdinBytes:   4 * KB,
  bodyBytes:   64 * KB,          // the two above with room for the escapes of JSON

  // The sandbox belongs to somebody else. It once asked for at most five requests a
  // second; these stay well below that even when many people run code at once.
  perMinute:     10,             // for one address; answers from our cache do not count
  perDay:        150,
  sitePerMinute: 60,             // everybody together, the agent chat included
  sitePerDay:    1_500,
  atOnce:        2,              // under way for one address
  siteAtOnce:    6,

  waitMs:       25_000,          // from the question to the last byte of the answer
  answerBytes:  1024 * KB,       // where reading stops
  stdoutChars:  60_000,
  stderrChars:  12_000,

  cacheMs:      15 * MINUTE,
  cacheEntries: 500,
  cacheBytes:   8 * 1024 * KB,
};

export const PAUSE = {
  after:     3,                  // failures in a row
  firstMs:   MINUTE,             // twice as long each time, up to:
  longestMs: 15 * MINUTE,
  refusedMs: 15 * MINUTE,        // the sandbox does not let us in: asking again soon is no use
};

// Name for the sandbox → name for people. A new language is one line here, once
// somebody has run a program in it by hand.
export const LANGUAGES = new Map([
  ['c',      'C'],
  ['cpp',    'C++'],
  ['python', 'Python'],
  ['java',   'Java'],
  ['rust',   'Rust'],
  ['go',     'Go'],
]);

// What the page may tell people. The two times are the published defaults of the
// sandbox, which we cannot change from here. It publishes no memory limit.
export const TOLD = {
  run_timeout_ms:     3_000,
  compile_timeout_ms: 10_000,
  memory_bytes:       null,
  source_bytes:       LIMITS.sourceBytes,
  stdin_bytes:        LIMITS.stdinBytes,
  output_chars:       1_000,          // measured: 1,000 pass, 4,000 end the program at once
  runs_per_minute:    LIMITS.perMinute,
  runs_per_day:       LIMITS.perDay,
};
