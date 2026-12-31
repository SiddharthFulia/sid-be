// The scoreboards of the games. What a visitor may ask is at the top of
// routes/games/index.js; which games have one, services/games/boards.js.

import logger from '../../helpers/logger.js';
import { success } from '../../helpers/res_helper.js';
import { refuse } from '../../helpers/refuse.js';
import { jsonBody } from '../../helpers/jsonBody.js';
import { NoRoom } from '../../services/diskRoom.js';
import { take } from '../../services/swarm/rateLimit.js';
import { KEY_RE, ipHash } from '../../services/swarm/workspace.js';
import { checkEntry, listOf } from '../../services/games/boards.js';
import { BoardError, keyHash, knows, readBoard, removeMine, saveScore } from '../../services/games/boardStore.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const readBody = jsonBody('2kb', 'That is too much for a score.');

export const keyOf = (req) => { const key = req.get('x-client-key'); return typeof key === 'string' && KEY_RE.test(key) ? key : null; };
const needKey = (req) => {
  const key = keyOf(req);
  if (!key) throw new BoardError(400, 'CLIENT_KEY', 'This browser sent no key. Reload the page to get one.');
  return key;
};

export const waitWords = (ms) => { const n = Math.ceil(ms / MINUTE); return n < 2 ? 'in a minute' : n < 90 ? `in ${n} minutes` : `in ${Math.ceil(n / 60)} hours`; };
function count(rules) {
  const { ok, retryAfterMs, rule } = take(rules.map(([name, limit, ms, say]) => ({ name: `scoreboard:${name}`, limit, ms, say })));
  if (!ok) throw new BoardError(429, 'RATE_LIMIT', `${rule.say} Try again ${waitWords(retryAfterMs)}.`, { retryAfterMs });
}

const answer = (what) => (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    return success(res, what(req));
  } catch (err) {
    if (err instanceof BoardError) return refuse(res, err.status, err.code, err.message, err.more);
    if (err instanceof NoRoom) return refuse(res, err.status, err.code, err.message);
    logger.error('scoreboard', err.message);
    return refuse(res, 500, 'FAILED', 'The scoreboard did not answer. Try again in a minute.');
  }
};

export const getBoard = answer((req) => {
  count([[`read:ip:${ipHash(req)}`, 300, 10 * MINUTE, 'The scoreboard was opened very often from here.']]);
  const span = req.query.span === 'all' ? 'all' : 'week';
  const list = listOf(req.query);
  return { ...list, ...readBoard(list, span, keyOf(req)) };
});

export const postScore = answer((req) => {
  const key = needKey(req);
  const { list, entry } = checkEntry(req.body);
  const from = ipHash(req);
  count([
    [`send:key:${keyHash(key).toString('hex').slice(0, 24)}`, 60, HOUR, 'At most 60 scores can be sent in an hour.'],
    [`send:ip:${from}`, 300, HOUR, 'Many scores have come from here in the last hour.'],
    ...(knows(key) ? [] : [[`new:ip:${from}`, 40, 24 * HOUR, 'Many new players have come from here today.']]),
  ]);
  return { ...list, ...saveScore(list, { key, ...entry }) };
});

export const deleteMine = answer((req) => {
  const key = needKey(req);
  count([[`remove:ip:${ipHash(req)}`, 30, HOUR, 'That was asked very often from here.']]);
  return { removed: removeMine(key) };
});
