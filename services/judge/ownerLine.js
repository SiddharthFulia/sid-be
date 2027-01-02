// The programs of visitors as one line in the owner's list of all lines (services/queues/others.js): state, times, language
// and which question. The program, what it printed, its tests and whose it is aren't even asked for.

import { KEEP, PRESS } from './config.js';
import { findVersion } from './languages.js';
import { questionOf } from './questions.js';
import { RUN_STATE, askRuns, endedSince } from './store.js';

const KIND = { run: 'Run', submit: 'Submit', program: 'Own program' };
const WHY = {
  BROKEN: 'Our server could not finish this run, and it was not the program\'s fault.',
  WAITED: 'It waited too long for its turn, so it was taken out of the line.',
  LEFT: 'Nobody was listening to it any more, so it was taken out of the line.',
  AWAY: 'The process that runs programs was not there.',
  QUESTION: 'The page and the server had different versions of this question.',
  INPUT: 'A test of this visitor has an input that the question doesn\'t allow.',
};
/** What is wrong with the judge's file is told by the judge. The other lines are shown all the same. */
const ask = (...question) => { try { return askRuns(...question); } catch { return []; } };
/** Only words of ours leave this file, also if something else stood in the table. */
const inWords = (slug) => { const words = questionOf(slug) ? slug.replaceAll('-', ' ') : null; return words && words[0].toUpperCase() + words.slice(1); };
function languageOf(lang, version) {
  const v = findVersion(lang, version), { name } = v?.lang ?? {};
  if (!v) return null;
  const [first, then] = v.standard?.startsWith(name) ? [v.standard, v.name] : v.name.startsWith(name) ? [v.name, v.standard] : [name, v.name];
  return then ? `${first}, ${then}` : first;
}

export const ownerLine = {
  label: 'Programs of visitors', table: 'runs', key: 'id',
  states: { queued: ['queued', 'running'], processing: ['running'], finished: ['done'], failed: ['failed'], stopped: ['done', 'failed'] },
  // How often it was really begun. One that is only prepared has a turn already, and may have to give it back.
  fields: { attempt: "turn - (status = 'running' AND startedAt IS NULL)", queuedAt: 'queuedAt', error: 'code', kind: 'kind', text: 'slug', lang: 'lang', version: 'version' },
  more: {
    ask, state: RUN_STATE, and: "owner <> '' AND", over: 'finishedAt >= @since',      // without an owner: somebody has deleted it
    places: PRESS.slots, keptMs: KEEP.doneMs, counted: (since) => { try { return endedSince(since); } catch { return {}; } }, inTurn: false, apart: true,
    say: ({ lang, version, ...r }) => ({ ...r, kind: KIND[r.kind] ?? null, text: inWords(r.text), language: languageOf(lang, version), error: r.error && (WHY[r.error] ?? 'It did not work out.') }),
  },
};
