// GET /admin/ml: what the machine learning section does. Counts and sizes, nothing of anybody.

import { overview } from '../../services/ml/owner.js';

export const getMl = async (req, res) => {
  const days = Math.min(90, Math.max(1, parseInt(req.query.days, 10) || 30));
  return res.json({ status: true, message: 'ok', data: await overview(days) });
};
