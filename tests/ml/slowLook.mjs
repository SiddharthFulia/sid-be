// Stands in for services/ml/check.js in the thread: slow, hanging or dying, as the file SLOW_LOOK says at that moment.
import fs from 'node:fs';
import { look as real } from '../../services/ml/check.js';

export async function look(...args) {
  const { ms = 0, hangs = false, dies = false } = JSON.parse(fs.readFileSync(process.env.SLOW_LOOK, 'utf8'));
  if (dies) process.exit(1);
  while (hangs) { /* for ever */ }
  await new Promise((r) => { setTimeout(r, ms); });
  return real(...args);
}
