// /player/* — one account for all games. Nobody needs one: a guest asks nothing here.
//
// Every request goes with credentials: 'include', from https://www.siddharthfulia.com (or
// http://localhost:<any port> outside production), as a fetch: a link sends no Origin and
// gets 403. Whatever is not GET also needs the headers Content-Type: application/json and X-Player: 1, a logout too; else 403.
// Who is logged in stands in the cookie sid_player, which no script can read.
//
//   Player { id, name, figure, createdAt }      figure: one of FIGURES in services/games/boards.js, or ''
//   Result { game, difficulty, level, kind, best, seconds, plays, firstAt, bestAt }
//
//   POST   /player/join      { id, name, password, figure? }  -> 201 { player, code }   the restore code is shown this once
//   POST   /player/login     { id, password }                 -> { player }
//   POST   /player/recover   { id, code, password }           -> { player, code }       a new password, a new code, all others are logged out
//   POST   /player/logout                                     -> {}
//   GET    /player/me                                         -> { player: Player | null }
//   PATCH  /player/me        { name?, figure? }               -> { player }
//   POST   /player/password  { old, password }                -> { player }             all others are logged out
//   POST   /player/code      { password }                     -> { code }               a new restore code, the old one is no longer valid
//   DELETE /player/me        { password }                     -> {}
//   GET    /player/export    -> the file itself: { madeAt, player, loggedIn, saves: { [key]: { value, rev, changedAt } }, results, likes: [game] }
//   GET    /player/saves     -> { saves: { [key]: { value, rev } } }
//   PUT    /player/saves     { changes: [{ key, value, rev }] } -> { saved: { [key]: rev }, conflicts: { [key]: { value, rev } }, refused: { [key]: why } }
//          value is a text, or null to delete the key. rev is the one last seen, 0 for a key the account doesn't have.
//          A conflict is not an error: somebody else has changed the key since. Merge the two, send again with the new rev
//          (value null and rev 0: it was deleted). saved 0 means: deleted. Which keys there are: services/player/keys.json.
//          refused: KEY (not something an account keeps), SIZE (over 64 KB), FULL (no room; message says it for the player, and
//          whether there is some tomorrow). The rest is saved.
//   GET    /player/results   -> { results: [Result] }, the last changed first
//   PUT    /player/results   { results: [{ game, difficulty, level, kind, value, seconds }] } -> { results: [Result], refused: { [index]: why } }
//          the lines as they are now; refused by the place in what was sent: GAME (no such game), FULL. kind points, time (ms), moves, strokes, stars, streak; each one sent counts as one play.
//
//   GET    /player/counts    -> { games: { [game]: { likes, plays, seconds } }, mine: [game] }, as GET /games/counts
//          mine: what the account likes, or what this browser likes when nobody is logged in
//   POST   /player/like      { game, on: true | false } -> { likes, mine }              400 GAME, ON   429 RATE_LIMIT, MANY_LIKES   409 FULL
//
//   Likes: an account likes a game once, on every device. A guest's likes stand under the key of the browser. Send that key as
//   X-Client-Key with join, login, recover, password, like and counts, the same as at /games: what the browser liked goes to the
//   account then, and a game that both like counts once. After logging out the browser likes nothing. Without the header all is the same,
//   only the likes of the browser stay with it. Whoever isn't logged in likes at /games/like; here they get 401 LOGGED_OUT.
//
//   Bodies: 2 KB, for saves 1500 KB (services/limits/bodies.js) and for results 200 KB. Whoever isn't logged in gets 401 for those two before anything is read.
//
//   When the answer to a join gets lost, the account may be there all the same. Joining again with the same ID says 409 TAKEN then;
//   a login with the same password goes through, and POST /player/code gives a restore code somebody has seen.
//
//   An answer that says no: { status: false, message, code, error: { code, field? }, … }. message is a sentence for the player.
//   400 VALIDATION with field (id, name, password, figure, key, …); for saves also key, for results index: which one it was
//   401 WRONG (password or code; field), LOGGED_OUT   403 FORBIDDEN   409 TAKEN, CHANGED   413 TOO_LARGE
//   429 RATE_LIMIT with retryAfterMs, BUSY when too many large requests arrive at once   503 BUSY with retryAfterMs, NOT_AVAILABLE, NO_PLACE   507 DISK_FULL, ALL_FULL
//   NOT_AVAILABLE comes from every address here while there is no good copy of the database yet and so no tables
//   (services/player/store.js). Everybody is a guest then, and /games/counts and /games/like do what they always do.

import { Router } from 'express';
import { largeBody } from '../../services/limits/bodies.js';
import {
  deleteMe, getCounts, getExport, getMe, getResults, getSaves, patchMe, postCode, postJoin, postLike, postLogin, postLogout, postPassword, postRecover, putResults, putSaves, requirePlayer,
} from '../../controllers/player/index.js';

const router = Router();

router.post(  '/player/join',     postJoin);
router.post(  '/player/login',    postLogin);
router.post(  '/player/recover',  postRecover);
router.post(  '/player/logout',   postLogout);
router.get(   '/player/me',       getMe);
router.patch( '/player/me',       patchMe);
router.delete('/player/me',       deleteMe);
router.post(  '/player/password', postPassword);
router.post(  '/player/code',     postCode);
router.get(   '/player/export',   getExport);
router.get(   '/player/saves',    getSaves);
router.put(   '/player/saves',    requirePlayer, ...largeBody('PUT /player/saves'), putSaves);
router.get(   '/player/results',  getResults);
router.put(   '/player/results',  putResults);
router.get(   '/player/counts',   getCounts);
router.post(  '/player/like',     postLike);

export default router;
