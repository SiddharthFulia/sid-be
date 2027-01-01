// Algorithms: stars, solved questions and the history of runs. What each address takes and answers: services/algo/README.md.
import { entry } from './entry.js';
import { LIMITS } from '../algo/config.js';

const n = (v) => v.toLocaleString('en'), both = ({ guest, account }, as = n) => `${as(guest)} for a guest, ${as(account)} for an account`;
const PAGES = ['/algorithms', '/algorithms/problems/:topic'], CALLS = `${n(LIMITS.callsPerMinute)} a minute for one address`, WRITES = `${n(LIMITS.writesPerMinute)} changes a minute for one address`;
const MORE = ['X-Client-Key'];

const open = [
  { at: 'GET /api/algo/counts', kind: 'algo/counts', limit: CALLS,
    what: 'Says how many people starred and solved each question. It comes from memory.' },
];
const mine = [
  { at: 'GET /api/algo/mine', limit: CALLS,
    what: 'Gives the starred, solved and tried questions of this browser or account.' },
  { at: 'PUT /api/algo/stars/:slug', limit: `${LIMITS.ipSamePerDay} new stars a day for one question and ${n(LIMITS.ipStarsPerDay)} for all from one address`,
    what: 'Gives a question a star. A second time changes nothing.' },
  { at: 'DELETE /api/algo/stars/:slug', limit: WRITES,
    what: 'Takes the star of a question back.' },
  { at: 'PUT /api/algo/mine/solved', limit: `${n(LIMITS.brought)} questions at once`, body: ['solved!:array'],
    what: 'Marks questions as solved that were solved before the server knew of them. They do not count in the number for everybody.' },
  { at: 'GET /api/algo/mine/days', limit: CALLS, query: ['weeks:number=16', 'offset:number=330'],
    what: 'Counts the runs of this browser or account by day, for the last weeks.' },
  { at: 'DELETE /api/algo/mine', limit: WRITES, body: ['sure!:boolean', 'what:array'],
    what: 'Deletes the runs, solved marks and stars of this browser or account, or those of them that are named.' },
].map((e) => ({ kind: 'algo/mine', ...e }));
const runs = [
  { at: 'POST /api/algo/runs', limit: `a day ${both(LIMITS.runsPerDay)}; ${n(LIMITS.codeChars)} characters of code`, body: ['slug!', 'kind!=submit', 'lang!=python', 'version', 'verdict!=accepted', 'passed!:number', 'total!:number', 'ms:number', 'memory:number', 'failed:object', 'error', 'code!'],
    what: 'Writes down a run that the browser itself has checked. Runs of our own judge are written down by the server.' },
  { at: 'GET /api/algo/runs', limit: `${LIMITS.page} on one page; kept are ${both(LIMITS.runs)}`, query: ['slug', 'verdict', 'lang', 'level', 'section', 'after', 'limit:number=30'],
    what: 'Lists the runs of this browser or account, the newest first, without the code.' },
  { at: 'GET /api/algo/runs/:id', limit: CALLS,
    what: 'Gives one run of this browser or account with its code and its error.' },
  { at: 'DELETE /api/algo/runs/:id', limit: WRITES,
    what: 'Deletes one run with its code. A solved question stays solved.' },
].map((e) => ({ kind: 'algo/runs', ...e }));
const owner = [
  { at: 'GET /api/admin/algo', query: ['days:number=30'],
    what: 'Counts runs, stars and solved questions of the algorithms section by day, topic, level, language and verdict.' },
  { at: 'GET /api/admin/algo/questions', query: ['days:number=30'],
    what: 'Gives every question with its runs, stars and how many people tried and solved it.' },
  { at: 'GET /api/admin/algo/runs', query: ['before:number', 'limit:number=30', 'verdict', 'lang', 'slug', 'by'], limit: `the newest ${n(LIMITS.newest)}`,
    what: 'Lists the newest runs of everybody, without who it was and without the code.' },
  { at: 'GET /api/admin/algo/tables', query: ['sizes'],
    what: 'Counts the rows of the tables of the algorithms section, and with sizes=yes measures them.' },
].map((e) => ({ kind: 'admin/algo', page: '/settings', who: 'vault', ...e }));

export default [...[...open, ...mine, ...runs].map((e) => entry('algo')({ page: PAGES, header: MORE, ...e })), ...owner.map(entry('owner'))];
/** For the section's own text. */
export const ABOUT = `Stars, solved questions and the history of runs. Everything belongs to the browser or the account it was made with. A guest keeps the newest ${n(LIMITS.runs.guest)} runs for ${LIMITS.historyDays} days after the last visit, an account the newest ${n(LIMITS.runs.account)}.`;
