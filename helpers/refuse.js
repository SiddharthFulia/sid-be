/** An answer that says no: a plain sentence, a code for the page and, if waiting helps, for how long. */
export const refuse = (res, status, code, message, more = {}) => {
  if (more.retryAfterMs) res.setHeader('Retry-After', Math.ceil(more.retryAfterMs / 1000));
  return res.status(status).json({ status: false, message, code, data: null, ...more });
};
