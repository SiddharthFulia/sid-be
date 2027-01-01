import { Side } from '../../helpers/side.js';

/** For what takes a moment. */
export const files = new Side('../services/files/jobs.js', { idle: 5 * 60_000, heap: 64 });
/** For what takes seconds, such as a video of 2 GB out of its parts. */
export const joining = new Side('../services/files/jobs.js', { idle: 30_000, heap: 64, nice: 10 });
