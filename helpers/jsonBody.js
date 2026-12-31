// A JSON parser with a limit and words of its own, for parts of the site that are
// open to everybody. Mounted in app.js before the site's own body parser, which
// takes up to 50 MB.

import express from 'express';

export const jsonBody = (limit, tooLarge, type = 'application/json') => [
  express.json({ limit, type }),
  (err, _req, res, next) => (err.type === 'entity.too.large' ? res.status(413).json({ status: false, message: tooLarge, code: 'TOO_LARGE' }) : err.type === 'entity.parse.failed' ? res.status(400).json({ status: false, message: 'That request could not be read.', code: 'VALIDATION' }) : next(err)),
];
