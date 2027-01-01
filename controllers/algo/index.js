// HTTP side of the algorithms section: stars, solved questions and runs. The contract is services/algo/README.md. Nothing
// of what somebody wrote is ever logged here: a log line has the code of a fault and nothing else.

import logger from '../../helpers/logger.js';
import { refuse } from '../../helpers/refuse.js';
import { jsonBody } from '../../helpers/jsonBody.js';
import { NoRoom } from '../../services/diskRoom.js';
import { fewBrackets } from '../../services/limits/bodies.js';
import { LIMITS } from '../../services/algo/config.js';
import { AlgoError } from '../../services/algo/errors.js';
import * as own from '../../services/algo/mine.js';
import { counts, ready } from '../../services/algo/store.js';
import { mustBe, takeCall, takeWrite } from '../../services/algo/who.js';

const ok = (res, data, status = 200) => res.status(status).json({ status: true, message: 'ok', data });

const safely = (what) => async (req, res, next) => {
  try {
    // Without the door in front (app.js) anybody's page could ask: then nothing works.
    if (!res.locals.playerDoor) throw new Error('the door is missing');
    return await what(req, res, next);
  } catch (err) {
    if (err instanceof AlgoError || err instanceof NoRoom) return refuse(res, err.status, err.code, err.message, err.more);
    logger.error(`algorithms: ${req.method} ${req.route?.path ?? ''}`, err.code ?? err.message);
    return refuse(res, 500, 'FAILED', 'That did not work. Try again in a minute.');
  }
};

// Bodies are read after it was counted who asks. A code may have 50,000 characters, and in JSON one takes 6 bytes at most.
const TOO_MUCH = `That is too much to be kept. ${LIMITS.codeChars.toLocaleString('en-US')} characters of code are the most.`;
const isWrite = (req) => req.method !== 'GET' && req.method !== 'HEAD';
/** For app.js, before the parser for everything. */
export const readers = [safely((req, _res, next) => { takeCall(req); if (isWrite(req)) takeWrite(req); next(); }), ...jsonBody('330kb', TOO_MUCH, undefined, fewBrackets)];

const answer = (what, status) => safely(async (req, res) => ok(res, await what(await mustBe(req, res), req), status));

/** For everybody, from memory. The browser keeps it and asks whether it is still true. */
export const getCounts = safely(async (req, res) => {
  await ready();
  const { plain, zipped, etag } = counts(), zip = zipped && req.acceptsEncodings('gzip', 'identity') === 'gzip';
  res.set({ 'Cache-Control': 'no-cache', ETag: etag, 'Content-Type': 'application/json; charset=utf-8' });
  res.vary('Accept-Encoding');
  if (zip) res.set('Content-Encoding', 'gzip');
  return res.send(zip ? zipped : plain);
});

export const putStar = answer((who, req) => own.star(who, req.params.slug, true));
export const deleteStar = answer((who, req) => own.star(who, req.params.slug, false));

export const getMine = answer((who) => own.mine(who));
export const getDays = answer((who, req) => own.days(who, req.query));
export const putSolved = answer((who, req) => own.bring(who, req.body?.solved));
export const deleteMine = answer((who, req) => own.dropMine(who, req.body ?? {}));

export const postRun = answer((who, req) => { const body = req.body ?? {}; return own.keepRun(who, body.slug, own.readRun(body), { by: 'browser' }); }, 201);
export const getRuns = answer((who, req) => own.runs(who, req.query));
export const getRun = answer((who, req) => own.run(who, req.params.id));
export const deleteRun = answer((who, req) => own.dropRun(who, req.params.id));
