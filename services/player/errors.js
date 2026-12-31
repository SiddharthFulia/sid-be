// An answer that says no. controllers/player turns it into a response.
export class PlayerError extends Error {
  constructor(status, code, message, more = {}) {
    super(message);
    Object.assign(this, { status, code, more });
  }
}
/** Too many at the same moment. */
export const busy = () => new PlayerError(503, 'BUSY', 'Many people are logging in right now. Try again in a moment.', { retryAfterMs: 5000 });
/** Nobody is there any more to read this. */
export const hungUp = () => new PlayerError(499, 'GONE', 'The connection was closed.');
/** Something that was typed or sent is not right. `field` says which. */
export const invalid = (field, message, more = {}) => new PlayerError(400, 'VALIDATION', message, { field, ...more });
