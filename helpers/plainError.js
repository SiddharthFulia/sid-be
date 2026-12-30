// What a JSON parser says ("Expected ',' or ']' after array element in JSON at
// position 2802") means nothing to a visitor. Everything that leaves through
// res_helper.js or the error handler passes here; other texts stay as they are.

import logger from './logger.js';

// Node, then Python (the face service and the GPU worker)
const PARSER = /\b(?:in|after) JSON at position \d|is not valid JSON|Unexpected end of JSON input|: line \d+ column \d+ \(char \d+\)/;

export const plainError = (message, status = 500) => {
  if (typeof message !== 'string' || !PARSER.test(message)) return message;
  logger.warn(`[plainError] kept from a visitor: ${message.slice(0, 200)}`);
  return status === 400 ? 'That request could not be read.' : 'The answer of a source could not be read. Try again in a minute.';
};
