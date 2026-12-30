import { success } from '../../helpers/res_helper.js';
import { refuse } from '../../helpers/refuse.js';
import { copiesByWeek, countCopy } from '../../services/lab/copies.js';

export function postCopy(req, res) {
  const { demo, kit } = req.body ?? {};
  if (!countCopy(demo, kit)) return refuse(res, 400, 'NOT_KNOWN', 'There is no such demo or framework in the Lab.');
  return res.status(204).end();
}

export function getCopies(req, res) {
  const weeks = Number.parseInt(req.query.weeks, 10);
  return success(res, copiesByWeek(weeks >= 1 && weeks <= 104 ? weeks : 12));
}
