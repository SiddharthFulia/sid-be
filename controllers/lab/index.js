import { success } from '../../helpers/res_helper.js';
import { refuse } from '../../helpers/refuse.js';
import { NoRoom } from '../../services/diskRoom.js';
import { CounterOff, MOST_WEEKS, copiesByWeek, countCopy } from '../../services/lab/copies.js';

// No table, or no room on the disk: said in a sentence. Everything else is a fault and goes to the error handler.
const orSay = (what) => async (req, res) => {
  try {
    return await what(req, res);
  } catch (err) {
    if (err instanceof CounterOff || err instanceof NoRoom) return refuse(res, err.status, err.code, err.message);
    throw err;
  }
};

export const postCopy = orSay((req, res) => {
  const { demo, kit } = req.body ?? {};
  if (!countCopy(demo, kit)) return refuse(res, 400, 'NOT_KNOWN', 'There is no such demo or framework in the Lab.');
  return res.status(204).end();
});

export const getCopies = orSay(async (req, res) => {
  const weeks = Number.parseInt(req.query.weeks, 10);
  return success(res, await copiesByWeek(weeks >= 1 && weeks <= MOST_WEEKS ? weeks : 12));
});
