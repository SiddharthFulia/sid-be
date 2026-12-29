// Errors that are safe to show. controllers/editor turns them into responses,
// the worker saves their message on the row.

export class EditorError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = 'EditorError';
    this.status = status;
    this.code = code;
    Object.assign(this, extra);
  }
}

export const invalid = (message, data) => new EditorError(400, 'VALIDATION', message, data ? { data } : {});
// The same answer for a missing id and for one that belongs to somebody else.
export const notFound = (what) => new EditorError(404, 'NOT_FOUND', `${what} was not found.`);
