// Refusals that a visitor reads.

export class JudgeError extends Error {
  constructor(status, code, message, more = {}) {
    super(message);
    Object.assign(this, { name: 'JudgeError', status, code, more });
  }
}
export const invalid = (field, message) => new JudgeError(400, 'VALIDATION', message, { field });
/** The same words for what is missing and for what belongs to somebody else. */
export const notFound = () => new JudgeError(404, 'NOT_FOUND', 'This run was not found. Results are kept here for an hour.');
export const notReady = (retryAfterMs = 15_000) => new JudgeError(503, 'NOT_READY', 'The server that runs code is not there right now. Please try again in a moment.', { retryAfterMs });
