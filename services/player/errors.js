// An answer that says no. controllers/player turns it into a response.
export class PlayerError extends Error {
  constructor(status, code, message, more = {}) {
    super(message);
    Object.assign(this, { status, code, more });
  }
}
/** Something that was typed or sent is not right. `field` says which. */
export const invalid = (field, message, more = {}) => new PlayerError(400, 'VALIDATION', message, { field, ...more });
