// Running the programs of visitors on this server. What each address takes and answers: services/judge/README.md.
import { entry } from './entry.js';
import { KEEP, LIMITS, PRESS } from '../judge/config.js';

const MINUTE = 60_000, both = ({ guest, account }, as = (v) => v.toLocaleString('en')) => `${as(guest)} for a guest, ${as(account)} for an account`;
const PAGE = '/algorithms/problems/:topic', CALLS = `${LIMITS.ipCalls} a minute for one address`;
const RUNS = `a minute ${both(LIMITS.perMinute)}; a day ${both(LIMITS.perDay)}, with ${both(LIMITS.seconds, (s) => s / 60)} minutes of work; ${both(LIMITS.atOnce)} at once; ${LIMITS.codeBytes / 1024} KB of code, ${LIMITS.ownTests} inputs of one's own`;

export default [
  { at: 'GET /api/judge/languages', limit: CALLS,
    what: 'Lists the languages and versions that run here, how many programs wait or run right now, and how much a visitor has left for today.' },
  { at: 'POST /api/judge/runs', limit: RUNS, keep: KEEP.sameMs / 1000, body: ['lang!=python', 'version', 'code!=print(1)', 'slug', 'kind', 'state', 'only:array', 'own:array', 'open:boolean', 'tests:array', 'time:number', 'memory:number'],
    what: 'Puts a program into the line, with the tests of a problem or with inputs of its own, and says its place and how long it will take to begin.' },
  { at: 'GET /api/judge/runs/:id/events', limit: `${LIMITS.streamsPerIp} open at once for one address; kept for ${KEEP.doneMs / MINUTE} minutes`, query: ['after:number=0'],
    what: 'Tells live what happens with a program: its place, the compiler, every test, and the result.' },
  { at: 'DELETE /api/judge/runs/:id', limit: CALLS,
    what: `Stops a program that waits or runs. By itself one test ends at its limit, and all tests together after ${PRESS.wholeMs / 1000} seconds.` },
].map((e) => ({ kind: 'judge/runs', page: PAGE, ...e })).map(entry('lab'));
