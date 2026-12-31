// A JSON parser with a limit and words of its own. Those mounted in app.js stand before
// the parser for everything (services/limits/bodies.js); the others are steps of a route.
// `verify` may look at the bytes before they are read as JSON.

import express from 'express';

// Everything a parser finds wrong has a type, except what comes from unpacking (zlib).
const isParsers = (err) => err.status >= 400 && err.status < 500 && !!(err.type || /^(Z_|ERR_)/.test(err.code));

export const jsonBody = (limit, tooLarge, type = 'application/json', verify) => [
  express.json({ limit, type, verify }),
  (err, _req, res, next) => (err.type === 'entity.too.large' ? res.status(413).json({ status: false, message: tooLarge, code: 'TOO_LARGE' }) : isParsers(err) ? res.status(400).json({ status: false, message: 'That request could not be read.', code: 'VALIDATION' }) : next(err)),
];
