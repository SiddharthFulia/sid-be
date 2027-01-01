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
/** The page and this server have different versions of a question. Nobody knows here which one is newer, so it is true both ways. */
export const QUESTION = "This question is not the same on the page and on the server right now. Please load the page again. If that doesn't help, try again in a few minutes.";
export const otherQuestion = () => new JudgeError(409, 'QUESTION', QUESTION);
export const notReady = (retryAfterMs = 15_000) => new JudgeError(503, 'NOT_READY', 'The server that runs code is not there right now. Please try again in a moment.', { retryAfterMs });
