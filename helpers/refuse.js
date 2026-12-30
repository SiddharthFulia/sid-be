/**
 * Reads what is still coming and throws it away. A connection that closes in the
 * middle of an upload shows the browser a fault, not the answer that was sent.
 */
export const drain = (req) => new Promise((done) => {
  if (req.readableEnded || req.destroyed) return done();
  for (const event of ['end', 'close', 'error']) req.once(event, done);
  req.resume();
});

/** An answer that says no: a plain sentence, a code for the page and, if waiting helps, for how long. */
export const refuse = (res, status, code, message, more = {}) => {
  if (more.retryAfterMs) res.setHeader('Retry-After', Math.ceil(more.retryAfterMs / 1000));
  return res.status(status).json({ status: false, message, code, data: null, ...more });
};
