// Centralized error handling.
//
// Express 5 forwards rejected promises from async route handlers straight
// to error middleware — no per-route wrapper needed. Controllers can
// either throw / reject (lands here) or keep using the res_helper
// error() shortcut for inline validation responses.
//
// Contract (matches helpers/res_helper.js plus a legacy `error` key so
// existing FE `data.error` reads keep working):
//   { status: false, message: <friendly>, error: <friendly> }
//
// Friendly-message policy: raw internal err.message (stack traces, SQL,
// upstream dumps) is NEVER sent to the client for 5xx. An error opts in
// to exposing its own message by setting err.expose = true (http-errors /
// body-parser convention) or err.friendly = true.

import logger from '../helpers/logger.js';
import { plainError } from '../helpers/plainError.js';

const GENERIC_MESSAGES = {
  400: 'That request looks invalid.',
  401: 'You need to be authorized to do that.',
  403: "You don't have permission to do that.",
  404: 'Not found.',
  409: 'That conflicts with the current state — refresh and try again.',
  410: 'That resource is no longer available.',
  413: 'That is too much for one request.',
  422: 'That request could not be processed.',
  429: 'Too many requests — please slow down and try again shortly.',
  500: 'Something went wrong on our side — please try again.',
  502: 'An upstream service had a problem — please try again.',
  503: 'The service is temporarily unavailable — please try again shortly.',
  504: 'That took too long — please try again.',
};

// 404 for unmatched /api routes. Mounted AFTER the main router in app.js
// (scoped to /api) so static serving and the SSE stream are untouched.
export function notFound(req, res) {
  res.status(404).json({ status: false, message: 'Not found', error: 'Not found' });
}

// Final error middleware — must be mounted last (4-arg signature).
export function errorHandler(err, req, res, next) {
  // Mid-stream failure (SSE, video streaming…): headers are gone, let
  // Express terminate the connection.
  if (res.headersSent) return next(err);

  const parsed = Number(err?.status || err?.statusCode);
  const status = Number.isInteger(parsed) && parsed >= 400 && parsed <= 599 ? parsed : 500;

  // Full detail stays server-side only.
  logger.error(
    `[errorHandler] ${req.method} ${req.originalUrl} → ${status}: ${err?.message || err}`,
    err?.stack || ''
  );

  const canExpose = (err?.expose === true || err?.friendly === true)
    && typeof err?.message === 'string' && err.message;
  const message = canExpose
    ? plainError(err.message, status)
    : (GENERIC_MESSAGES[status]
        || (status < 500 ? GENERIC_MESSAGES[400] : GENERIC_MESSAGES[500]));

  res.status(status).json({ status: false, message, error: message });
}
