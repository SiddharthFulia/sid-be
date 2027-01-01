// Refusals that a visitor reads, and the sentences for runs that went wrong.

export class MlError extends Error {
  constructor(status, code, message, more = {}) {
    super(message);
    Object.assign(this, { name: 'MlError', status, code, more });
  }
}
export const invalid = (field, message) => new MlError(400, 'VALIDATION', message, { field });
export const unfit = (message) => new MlError(400, 'UNFIT', message);
/** The same words for what is missing and for what belongs to somebody else. */
export const notFound = (what) => new MlError(404, 'NOT_FOUND', `${what} was not found. It may have been deleted.`);
export const notYet = () => new MlError(503, 'NOT_AVAILABLE', 'Training on the server is not available right now. Training in the browser works as always.');

/** Why a run ended badly. What a model or the PC said about it is never shown: it could hold numbers of the data. */
export const ENDS = {
  MEMORY: 'This training needed more memory than one run may take. Fewer rows or a smaller model will fit.',
  TIMEOUT: 'This training took longer than one run may take. Fewer rows or fewer rounds will finish in time.',
  BAD_NUMBERS: 'The training ran away: its numbers grew without end. A smaller learning rate or scaled columns usually help.',
  UNFIT: 'This model and these data do not go together.',
  HOT: 'The graphics card got too warm, so the run was ended to protect it. Try again later, or train on the server.',
  GPU_LOST: 'The computer with the graphics card went away in the middle of the run. Try again, or train on the server.',
  WAITED: 'This run waited too long for its turn. Try again later, or train it in the browser.',
  BUSY: 'The server was too busy to begin this run. Try it again in a moment.',
  LEFT: 'This run was paused for three days and nobody came back to it, so it was ended.',
  INTERRUPTED: 'The server was restarted in the middle of this run more than once. Please start it again.',
  FAILED: 'The training did not work out. Other settings or other data may help.',
};
const ON_THE_CARD = { BUSY: 'The computer with the graphics card was too busy to begin this run. Try it again in a moment.' };
/** The sentence for it. */
export const endOf = (code, lane) => (lane === 'gpu' && ON_THE_CARD[code]) || ENDS[code] || ENDS.FAILED;
