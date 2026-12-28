// Errors that are safe to show. `controllers/swarm` turns them into responses.

export class SwarmError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = 'SwarmError';
    this.status = status;
    this.code = code;
    Object.assign(this, extra);
  }
}

export const invalid  = (message) => new SwarmError(400, 'VALIDATION', message);
export const notFound = (what = 'That') => new SwarmError(404, 'NOT_FOUND', `${what} was not found in this workspace.`);

// Every model is cooling down. The run goes back to the queue and retries.
export class CapacityError extends Error {
  constructor(retryInMs, reason = 'The models are busy') {
    super(reason);
    this.name = 'CapacityError';
    this.retryInMs = Math.max(1_000, Math.round(retryInMs));
  }
}

// The person pressed stop, or the process is shutting down.
export class StoppedError extends Error {
  constructor(reason = 'stopped') {
    super(reason);
    this.name = 'StoppedError';
    this.reason = reason;
  }
}
