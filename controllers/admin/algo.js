// GET /admin/algo and what is below it: what the algorithms section does. Counts, sizes, and runs without who and
// without what they wrote.

import { overview, questions, runs, tables } from '../../services/algo/owner.js';
import { langNo, verdictNo, BY } from '../../services/algo/words.js';
import { idFor } from '../../services/algo/store.js';
import { refuse } from '../../helpers/refuse.js';
import logger from '../../helpers/logger.js';

const daysOf = (req) => Math.min(365, Math.max(1, parseInt(req.query.days, 10) || 30));
const answer = (what) => async (req, res) => {
  try { return res.json({ status: true, message: 'ok', data: await what(req) }); } catch (err) {
    if (err.name === 'AlgoError') return refuse(res, err.status, err.code, err.message, err.more);
    logger.error(`algorithms, owner: ${req.route.path}`, err.code ?? err.message);
    return refuse(res, 500, 'FAILED', 'That did not work. Try again in a minute.');
  }
};
// A word that isn't known finds nothing, and says so by an empty list.
const number = (text, no) => (text === undefined || text === '' ? null : [no(text) ?? -1]);

export const getAlgo = answer((req) => overview(daysOf(req)));
export const getAlgoQuestions = answer((req) => questions(daysOf(req)));
export const getAlgoRuns = answer(({ query }) => runs(Number(query.before) > 0 ? Number(query.before) : null, Math.min(100, Math.max(1, parseInt(query.limit, 10) || 30)),
  { verdict: number(query.verdict, verdictNo), lang: number(query.lang, langNo), question: number(query.slug, idFor), by: number(query.by, (w) => (BY.includes(w) ? BY.indexOf(w) : null)) }));
export const getAlgoTables = answer((req) => tables(req.query.sizes === 'yes'));
