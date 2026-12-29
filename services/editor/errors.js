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

/** Something about the file or project itself: trying again won't help. */
export class FileError extends Error {
  constructor(message, code = 'BAD_FILE') { super(message); this.name = 'FileError'; this.code = code; }
}
/** The person pressed stop, the row is gone, or the process is shutting down. */
export class Interrupted extends Error {
  constructor(reason) { super(reason); this.name = 'Interrupted'; this.reason = reason; }
}
