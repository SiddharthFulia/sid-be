// The chess page and the lists of best scores.
import { laneLimit } from '../limits/lanes.js';
import { entry } from './entry.js';
import { MOST } from '../games/fair.js';
import { LIMITS, OFTEN } from '../chess/gameInput.js';
import { MOST as ALL_GAMES } from '../chess/gameSpace.js';
import { FLOOR } from '../diskRoom.js';

const ENGINE = 'Stockfish, on this server';
const THINKS = 'thinks 5 seconds at most';
const MATCH = '/chess/m/:matchId';
// Whose it is, the server knows by the key of the browser: services/chess/owners.js.
const KEY = ['X-Client-Key!'], MAY_KEY = ['X-Client-Key'];
const NAME = `a name of ${LIMITS.name} letters at most`, PGN = `${LIMITS.pgn.toLocaleString('en-US')} letters of moves`;
const TIME = `in ${OFTEN.minutes} minutes`, ROOM = `none once all saved games take ${ALL_GAMES / 1024 ** 2} MB, or while less than ${FLOOR / 1024 ** 3} GB of the disk is free`;
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const chess = [
  { at: 'POST /api/chess/play', kind: 'chess/engine', page: '/chess', service: ENGINE, limit: THINKS, body: [`fen!=${START}`, 'elo:number=1500', 'thinkMs:number=400'],
    what: 'The chess engine answers a position with a move of the strength that was picked, 1320 to 3190.' },
  { at: 'POST /api/chess/analyze', kind: 'chess/engine', page: '/chess', service: ENGINE, limit: `${THINKS}, five lines at most`, body: [`fen!=${START}`, 'multiPv:number=3', 'depth:number=12', 'thinkMs:number=800'],
    what: 'Rates a chess position and shows the best ways to go on.' },
  { at: 'POST /api/chess/best-move', kind: 'chess/engine', service: ENGINE, limit: THINKS, body: [`fen!=${START}`, 'depth:number=14', 'thinkMs:number=800'],
    what: 'Gives the best move for a chess position. No page calls it any more, because /chess uses the analysis.' },
  { at: 'POST /api/chess/variant/play', kind: 'chess/engine', service: ENGINE, limit: THINKS, body: ['variant!=koth', `fen!=${START}`, 'options:json'],
    what: 'The chess engine answers with a move in Chess960, King of the Hill or Three-Check. No page calls it any more.' },
  { at: 'GET /api/chess/status', kind: 'chess/engine', page: '/chess', service: ENGINE,
    what: 'Says whether the chess engine is there. The chess page asks once when it opens.' },

  { at: 'GET /api/chess/games', kind: 'chess/games', page: '/chess', header: KEY, limit: '200 games in one answer', query: ['limit:number=50', 'offset:number', 'result', 'variant'], example: '/api/chess/games?limit=20',
    what: 'Lists the chess games that this browser has saved, the last changed first. The owner sees those of everybody. It also says whether games can be saved right now.' },
  { at: 'POST /api/chess/games', kind: 'chess/games', page: '/chess', header: MAY_KEY, limit: `${OFTEN.games} games ${TIME} for one address; ${NAME}, ${PGN}; ${ROOM}`, body: ['pgn!', 'fen!', 'name', 'side', 'mode', 'result', 'moveCount:number', 'timeControl', 'variant', 'startFen', 'movesUci'],
    what: 'Saves a chess game for this browser. Without the key of a browser the game is saved too, but only the owner can open it.' },
  { at: 'POST /api/chess/games/bulk', kind: 'chess/games', page: '/chess', header: MAY_KEY, limit: `${OFTEN.files} files ${TIME} for one address, ${OFTEN.allFiles} for everybody together; ${LIMITS.games} games in one file, ${LIMITS.upload.toLocaleString('en-US')} letters of moves; ${ROOM}`, body: ['games!:array', 'collection!'],
    what: 'Saves many chess games at once under one name, for a file with a whole tournament. They belong to the browser that sends them.' },
  { at: 'GET /api/chess/games/:id', kind: 'chess/games', header: KEY, example: '/api/chess/games/1',
    what: 'Gives one saved chess game to the browser that saved it, or to the owner. No page calls it, because the list already brings the whole games.' },
  { at: 'PATCH /api/chess/games/:id', kind: 'chess/games', page: '/chess', header: KEY, limit: `${OFTEN.changes} changes ${TIME} for one address; ${NAME}, ${PGN}`, body: ['name'], example: '/api/chess/games/1',
    what: 'Changes a saved chess game. Only the browser that saved it can do that, or the owner. The page uses it to give a game another name.' },
  { at: 'DELETE /api/chess/games/:id', kind: 'chess/games', page: '/chess', header: KEY, example: '/api/chess/games/1',
    what: 'Deletes a saved chess game. Only the browser that saved it can do that, or the owner.' },

  { at: 'GET /api/chess/openings', kind: 'chess/openings', page: '/chess', limit: '200 in one answer', query: ['page:number=1', 'limit:number=50', 'q'], example: '/api/chess/openings?q=sicilian',
    what: 'Lists and searches the chess openings that have a name, page by page. The server keeps them itself.' },
  { at: 'GET /api/chess/openings/:slug', kind: 'chess/openings', page: '/chess', example: '/api/chess/openings/B90',
    what: 'Gives one chess opening with its moves and the position after them, by its name or its code.' },
  { at: 'GET /api/chess/openings/explorer', kind: 'chess/openings', page: '/chess', service: 'Lichess', from: 'https://explorer.lichess.ovh/masters', keep: 600, query: [`fen!=${START}`, 'moves:number=5'],
    example: `/api/chess/openings/explorer?fen=${encodeURIComponent(START)}&moves=5`,
    what: 'Shows how masters went on from a chess position. Every answer is kept for ten minutes.' },
  { at: 'POST /api/chess/openings/identify', kind: 'chess/openings', page: '/chess', limit: 'looks at the first 60 moves', body: ['moves!:array'],
    what: 'Names the opening of the chess moves played so far. The page asks after a move.' },
  { at: 'GET /api/chess/openings/identify', kind: 'chess/openings', limit: 'looks at the first 60 moves', query: ['moves!=e4,c5,Nf3'], example: '/api/chess/openings/identify?moves=e4,c5,Nf3',
    what: 'Names the opening of chess moves that are written into the address itself. No page calls it, it is there for trying out.' },

  { at: 'POST /api/chess/matches', kind: 'chess/live', page: '/chess', header: MAY_KEY, limit: `${OFTEN.matches} ${TIME} for one address`, body: ['whiteName', 'timeControlId', 'baseMs:number', 'incMs:number'],
    what: 'Opens a chess match against another person and gives the link to send to them. The finished game is saved for the browser that opened it.' },
  { at: 'GET /api/chess/matches/lobby/live', kind: 'chess/live', page: '/chess', limit: 'the last 20',
    what: 'Lists the chess matches that wait for a second player. A match is only shown while the person who opened it was there in the last two minutes.' },
  { at: 'POST /api/chess/matches/:id/join', kind: 'chess/live', page: MATCH, header: MAY_KEY, body: ['blackName'], example: '/api/chess/matches/abc/join',
    what: 'Takes the second seat of a chess match. The finished game is saved for this browser too.' },
  { at: 'GET /api/chess/matches/:id', kind: 'chess/live', page: MATCH, query: ['session'], example: '/api/chess/matches/abc',
    what: 'Gives the state of a chess match with both clocks, and the page asks again and again. A match that nobody looks at any more ends here by itself. Once it is over, the player with this session also reads whether it is among their saved games.' },
  { at: 'POST /api/chess/matches/:id/move', kind: 'chess/live', page: MATCH, body: ['session!', 'uci!=e2e4'], example: '/api/chess/matches/abc/move',
    what: 'Makes a move in a chess match. The server checks the turn, the rules and the clock. When the match is over, each player gets the game among their saved ones.' },
  { at: 'POST /api/chess/matches/:id/resign', kind: 'chess/live', page: MATCH, body: ['session!'], example: '/api/chess/matches/abc/resign',
    what: 'Gives up a chess match, and the other player wins.' },
  { at: 'POST /api/chess/matches/:id/takeback/request', kind: 'chess/live', page: MATCH, body: ['session!', 'plyToRevertTo:number'], example: '/api/chess/matches/abc/takeback/request',
    what: 'Asks the other player of a chess match whether the last move may be taken back.' },
  { at: 'POST /api/chess/matches/:id/takeback/accept', kind: 'chess/live', page: MATCH, body: ['session!'], example: '/api/chess/matches/abc/takeback/accept',
    what: 'Allows the other player of a chess match to take a move back. Nobody can allow it to themselves.' },
  { at: 'POST /api/chess/matches/:id/takeback/decline', kind: 'chess/live', page: MATCH, body: ['session!'], example: '/api/chess/matches/abc/takeback/decline',
    what: 'Turns down a request to take back a move in a chess match. Whoever asked can also withdraw the request with it.' },

  { at: 'GET /api/chess/puzzles/users', kind: 'chess/puzzles', page: '/chess', header: MAY_KEY,
    what: 'Lists all players of the chess puzzles with their ratings, to pick one from, and says which ones this browser has made.' },
  { at: 'POST /api/chess/puzzles/users', kind: 'chess/puzzles', page: '/chess', header: KEY, limit: `${OFTEN.players} tries ${TIME} for one address; a name of 2 to 24 letters, each only once`, body: ['name!'],
    what: 'Makes a new player for the chess puzzles. The player belongs to the browser that made it.' },
  { at: 'DELETE /api/chess/puzzles/users/:id', kind: 'chess/puzzles', page: '/chess', who: 'vault', example: '/api/chess/puzzles/users/1',
    what: 'Removes a player of the chess puzzles.' },
  { at: 'GET /api/chess/puzzles/next', kind: 'chess/puzzles', page: '/chess', query: ['userId!:number=1', 'difficulty=easy'], example: '/api/chess/puzzles/next?userId=1&difficulty=easy',
    what: 'Picks a chess puzzle that the player has not solved, a little above their rating. The puzzles come from Lichess and are kept on the server.' },
  { at: 'POST /api/chess/puzzles/attempt', kind: 'chess/puzzles', page: '/chess', header: MAY_KEY, limit: `${OFTEN.attempts} ${TIME} for one address; no limit for the owner`, body: ['userId!:number', 'puzzleId!', 'success!:boolean', 'attemptsUsed:number=1', 'viewedSolution:boolean', 'difficulty=easy'],
    what: 'Says how a chess puzzle went and changes the rating of the player. It only counts for a player that this browser has made, or for the owner; with the player of somebody else the puzzle can be solved, but nothing is written down.' },
  { at: 'GET /api/chess/puzzles/stats', kind: 'chess/puzzles', page: '/chess', header: MAY_KEY, query: ['userId!:number=1'], example: '/api/chess/puzzles/stats?userId=1',
    what: 'Gives the rating of a puzzle player, how many chess puzzles they solved and their last ten.' },
  { at: 'GET /api/chess/puzzles/stats/global', kind: 'chess/puzzles', page: '/chess',
    what: 'Counts the chess puzzles, their players and all attempts together.' },
];

const boards = [
  { at: 'GET /api/games/board', kind: 'games/board', page: '/codex/:slug', limit: '300 in ten minutes for one visitor', query: ['game!=tetris', 'difficulty=Easy', 'level', 'span=week'], header: ['X-Client-Key'], example: '/api/games/board?game=tetris&difficulty=Easy&span=week',
    what: 'Shows the best 20 results of a game, of this week or of all time, and the place of this browser.' },
  { at: 'POST /api/games/board', kind: 'games/board', page: '/codex/:slug', limit: '60 an hour for one browser, 300 for one address; 5,000 lines in one list', body: ['game!=tetris', 'difficulty=Easy', 'level', 'figure!=ines', 'value!:number', 'seconds!:number'], header: ['X-Client-Key!'],
    what: "Puts a result on the scoreboard of a game if it beats this browser's own best. A result that is not possible in that game is refused. Names are a figure and a number, so nobody types one." },
  { at: 'DELETE /api/games/board', kind: 'games/board', page: '/codex/:slug', limit: '30 an hour for one address', header: ['X-Client-Key!'],
    what: 'Removes everything this browser has on the scoreboards, in all games.' },
  { at: 'GET /api/games/scores', kind: 'games/runner', page: '/runner', limit: '200 in one answer', query: ['difficulty=hard', 'limit:number=50'], example: '/api/games/scores?difficulty=hard',
    what: 'Shows the best runs of Hand Runner.' },
  { at: 'POST /api/games/scores', kind: 'games/runner', page: '/runner', limit: `${laneLimit('score')}; a name of 32 letters at most`, body: ['playerName!', 'score!:number=1000', 'distance!:number=5000', 'difficulty!=hard', 'revived:boolean'],
    what: 'Saves a run of Hand Runner under the name that was typed.' },
];

// Where a game with a heart stands. The rooms of /play count their matches themselves.
const HEARTS = ['/codex', '/codex/:slug', '/chess', '/runner', '/play/:code'];
const counted = [
  { at: 'GET /api/games/counts', kind: 'games/counts', page: HEARTS, header: ['X-Client-Key'], tags: ['games', 'likes', 'plays'],
    what: 'Says how often every game was liked and played and for how long, and which ones this browser likes.' },
  { at: 'POST /api/games/like', kind: 'games/counts', page: HEARTS, limit: `60 in ten minutes for one address, and ${MOST.newLikes} new likes a day for each game`, body: ['game!=tetris', 'on!:boolean'], header: ['X-Client-Key!'], tags: ['games', 'likes'],
    what: 'Likes a game for this browser, or takes the like back. A browser counts once for each game.' },
  { at: 'POST /api/games/played', kind: 'games/counts', page: ['/codex/:slug', '/chess', '/runner'], limit: `120 an hour for one address, and ${MOST.seconds / 3600} hours of playing in an hour`, body: ['game!=tetris', 'seconds!:number', 'round!'], tags: ['games', 'plays'],
    what: 'Counts a round of a game and how long it was played. Nothing about the person is kept.' },
];

export default [...chess, ...boards, ...counted].map(entry('games'));
