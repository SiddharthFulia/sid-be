// An answer that says no. controllers/algo turns it into a response.
export class AlgoError extends Error {
  constructor(status, code, message, more = {}) {
    super(message);
    Object.assign(this, { name: 'AlgoError', status, code, more });
  }
}
export const invalid = (field, message) => new AlgoError(400, 'VALIDATION', message, { field });
export const noQuestion = () => new AlgoError(404, 'NO_QUESTION', 'Our server does not have this question. If it is a new one, try again in a few minutes.');
/** The same words for what is missing and for what belongs to somebody else. */
export const notFound = () => new AlgoError(404, 'NOT_FOUND', 'This run was not found. It may have been deleted.');
export const notYet = () => new AlgoError(503, 'NOT_AVAILABLE', 'Stars and history are not available right now. Everything else works as always.');
export const busy = () => new AlgoError(503, 'BUSY', 'Very many people are practising right now. Try again in a moment.', { retryAfterMs: 3000 });
