// What a listener hears of a press, and how the events are numbered. Every turn has a thousand numbers of its own: 1 is
// `compiling`, 2 and up are the tests, 999 is the end. So whoever comes back says the last number they saw, and a stream
// can be told again from the result alone, when the judge has long gone on.
//
//   queued { position, estimateMs, again? }      without a number: only the newest one counts
//   compiling { total, again? } · test { n, status, … } · done { the result } · failed { code, message }
//   saved { id }       behind `done`, when the history of the visitor has it. id is null when it couldn't be kept

const TURN = 1000;
export const numbered = (turn, event) => ({ seq: turn * TURN + (event.type === 'compiling' ? 1 : event.type === 'test' ? 2 + event.n : 999), ...event });

/** Our own trouble, in words. */
export const FAILED = {
  BROKEN: 'Our server could not finish this run, and it was not your code. Please press again.',
  WAITED: 'This run waited too long for its turn, so it was taken out of the line. Please press again.',
  LEFT: 'Nobody was listening to this run any more, so it was taken out of the line.',
  AWAY: 'The server that runs code is not there right now. Please try again in a few minutes.',
};

/** What is known of a run that its visitor stopped. */
export const stoppedResult = ({ kind, slug, lang, version }, tests = [], total = 0) => ({
  kind, slug, lang, version, verdict: 'stopped', passed: tests.filter((t) => t.status === 'right').length, total, ms: null, memory: null, compileMs: null, tests, stopped: true,
});

/** The events of a run that is over, from its row and its result. */
export function retold(row, result) {
  if (row.status === 'failed') return [numbered(row.turn, { type: 'failed', code: row.code, message: FAILED[row.code] ?? result?.message ?? FAILED.BROKEN })];
  const { tests = [] } = result ?? {};
  return [
    ...(row.turn || tests.length ? [numbered(row.turn, { type: 'compiling', total: result.total, ...(row.turn > 1 && { again: true }) })] : []),
    ...tests.map((test, n) => numbered(row.turn, { type: 'test', n, ...test })).filter((t) => t.status !== 'skipped'),
    numbered(row.turn, { type: 'done', ...result }),
  ];
}
