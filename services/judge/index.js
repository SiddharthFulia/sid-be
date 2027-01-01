// The beginning and the end of this section, for server.js.

import logger from '../../helpers/logger.js';
import { startLine, stopLine } from './line.js';

export function startJudgeLine() { try { startLine(); } catch (err) { logger.error('[judge] the line could not be opened', err.code ?? err.message); } }
/** Streams are closed by the controller. */
export async function stopJudgeLine() { try { await stopLine(); } catch (err) { logger.error('[judge] the end was not orderly', err.code ?? err.message); } }
export { forgetAccount, forgetRun, forgetVisitor } from './account.js';
