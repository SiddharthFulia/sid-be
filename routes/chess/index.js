// /chess/* — Stockfish engine analysis, saved games,
// live online matches.

import { Router } from 'express';
import { maybeVault, requireVault } from '../../services/auth/vault.js';
import { perVisitor } from '../../services/limits/perVisitor.js';
import {
  postBestMove, postAnalyze, postPlay, getStatus,
  postSaveGame, getGames, getOneGame, patchGame, removeGame,
  postBulkSaveGames,
  postCreateMatch, postJoinMatch, getMatchState, postMatchMove, postResignMatch,
  postTakebackRequest, postTakebackAccept, postTakebackDecline,
  listLiveMatches,
  getOpeningsList, getOpeningDetail, getOpeningExplorer, postIdentifyOpening,
  postVariantPlay,
} from '../../controllers/chess/index.js';
import {
  getPuzzleUsersList, postPuzzleUser, removePuzzleUser,
  getNextPuzzle, postAttempt, getStats, getGlobalStats,
} from '../../controllers/chess/puzzles.js';
import { OFTEN } from '../../services/chess/gameInput.js';
import { hasOwners } from '../../services/chess/owners.js';
import { largeBody } from '../../services/limits/bodies.js';

const router = Router();

// Engine analysis lane (Stockfish via node-uci)
router.post('/chess/best-move', postBestMove);
router.post('/chess/analyze',   postAnalyze);
router.post('/chess/play',      postPlay);
router.get( '/chess/status',    getStatus);

// Variants lane — Chess960 / King-of-the-Hill / Three-Check.
// Sits ABOVE any `/chess/:id` style routes so the `variant` literal
// doesn't get swallowed by a slug matcher.
router.post('/chess/variant/play', postVariantPlay);

// Saved-games library. A browser reaches its own games with X-Client-Key, the
// vault all of them. A page that sends no key can only delete with the vault, so
// it still gets the 401 that opens the password prompt.
const keyOrVault = (req, res, next) => (req.get('x-client-key') ? maybeVault : requireVault)(req, res, next);
router.use(   '/chess/games',         (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.post(  '/chess/games',         perVisitor({ name: 'chess:save', most: OFTEN.games, minutes: OFTEN.minutes, what: `At most ${OFTEN.games} games can be saved` }), largeBody('POST /chess/games'), postSaveGame);
router.get(   '/chess/games',         maybeVault, getGames);
router.get(   '/chess/games/:id',     maybeVault, getOneGame);
// A change can make a short game as long as a new one, so it has a limit too.
router.patch( '/chess/games/:id',     perVisitor({ name: 'chess:change', most: OFTEN.changes, minutes: OFTEN.minutes, what: `At most ${OFTEN.changes} changes to saved games can be made` }), maybeVault, largeBody('PATCH /chess/games/:id'), patchGame);
router.post(  '/chess/games/bulk',    perVisitor({ name: 'chess:bulk', most: OFTEN.files, minutes: OFTEN.minutes, all: OFTEN.allFiles, what: `At most ${OFTEN.files} files of games can be saved` }), largeBody('POST /chess/games/bulk'), postBulkSaveGames);
router.delete('/chess/games/:id',     keyOrVault, removeGame);

// ECO opening database (lichess-org/chess-openings, CC0)
// List is cheap (paginated, name + eco only); detail is lazy per-click.
// /explorer MUST sit above /:slug so the slug matcher doesn't swallow it.
router.get(   '/chess/openings',           getOpeningsList);
router.get(   '/chess/openings/explorer',  getOpeningExplorer);
// Live opening identifier — POST { moves: [SAN,...] } OR GET ?moves=e4,c5,...
// Registered ABOVE /:slug so the slug matcher doesn't swallow 'identify'.
router.post(  '/chess/openings/identify',  postIdentifyOpening);
router.get(   '/chess/openings/identify',  postIdentifyOpening);
router.get(   '/chess/openings/:slug',     getOpeningDetail);

// Live online challenge matches
router.post(  '/chess/matches',             perVisitor({ name: 'chess:match', most: OFTEN.matches, minutes: OFTEN.minutes, what: `At most ${OFTEN.matches} games with a friend can be opened` }), postCreateMatch);
router.post(  '/chess/matches/:id/join',    postJoinMatch);
router.get(   '/chess/matches/:id',         getMatchState);
router.post(  '/chess/matches/:id/move',    postMatchMove);
router.post(  '/chess/matches/:id/resign',  postResignMatch);
// Takeback request/accept/decline — opponent-approval flow, unlimited per match.
router.post(  '/chess/matches/:id/takeback/request', postTakebackRequest);
router.post(  '/chess/matches/:id/takeback/accept',  postTakebackAccept);
router.post(  '/chess/matches/:id/takeback/decline', postTakebackDecline);
// Lobby — deeper path than /:id so Express won't route-match it under :id.
router.get(   '/chess/matches/lobby/live',  listLiveMatches);

// ── Puzzles lane (lichess-imported puzzle trainer) ─────────────────
// Open routes for anyone to play. A player belongs to the browser that made it
// (X-Client-Key); the rating of somebody else's stays as it is. DELETE-user sits
// behind the vault so random visitors can't nuke other people's progress.
router.get(   '/chess/puzzles/users',         getPuzzleUsersList);
router.post(  '/chess/puzzles/users',         perVisitor({ name: 'chess:player', most: OFTEN.players, minutes: OFTEN.minutes, what: `At most ${OFTEN.players} puzzle players can be made` }), postPuzzleUser);
router.delete('/chess/puzzles/users/:id',     requireVault, removePuzzleUser);
router.get(   '/chess/puzzles/next',          getNextPuzzle);
router.post(  '/chess/puzzles/attempt',       maybeVault, perVisitor({ name: 'chess:attempt', most: OFTEN.attempts, minutes: OFTEN.minutes, what: `At most ${OFTEN.attempts} puzzles can be played` }), postAttempt);
router.get(   '/chess/puzzles/stats/global',  getGlobalStats);
router.get(   '/chess/puzzles/stats',         maybeVault, getStats);

// At the start, if there is a copy of the database already. Else a request does it.
hasOwners('games');
hasOwners('puzzles');

export default router;
