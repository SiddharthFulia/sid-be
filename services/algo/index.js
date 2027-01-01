// The beginning and the end of this section, for server.js and the clean-up of every hour.

import logger from '../../helpers/logger.js';
import { forgetGone } from './account.js';
import { copyOnceADay, endLooking } from './owner.js';
import { close, ready, tidy } from './store.js';

/** Once an hour, and once after the start. */
export async function sweep() {
  const accounts = await forgetGone();
  return { accounts, ...await tidy(), copies: Number(await copyOnceADay()) };
}
/** Opens the tables, so that the first visitor doesn't wait for it. */
export function startAlgo() {
  ready().then(async () => { const n = await forgetGone(); if (n) logger.info(`algorithms: ${n} accounts were gone already`); }).catch((err) => { logger.error('Algorithms: the start', err.code ?? err.message); });
}
export async function stopAlgo() { endLooking(); await close(); }
