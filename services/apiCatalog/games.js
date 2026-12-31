// The chess page and the lists of best scores.
import { entry } from './entry.js';
import { MOST } from '../games/fair.js';

const ENGINE = 'Stockfish, on this server';
const THINKS = 'thinks 5 seconds at most';
const MATCH = '/chess/m/:matchId';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const chess = [
  { at: 'POST /api/chess/play', kind: 'chess/engine', page: '/chess', service: ENGINE, limit: THINKS, body: [`fen!=${START}`, 'elo:number=1500', 'thinkMs:number=400'],
    what: 'The engine answers a position with a move of the strength that was picked, 1320 to 3190.' },
  { at: 'POST /api/chess/analyze', kind: 'chess/engine', page: '/chess', service: ENGINE, limit: `${THINKS}, five lines at most`, body: [`fen!=${START}`, 'multiPv:number=3', 'depth:number=12', 'thinkMs:number=800'],
    what: 'Rates a position and shows the best ways to go on.' },
  { at: 'POST /api/chess/best-move', kind: 'chess/engine', service: ENGINE, limit: THINKS, body: [`fen!=${START}`, 'depth:number=14', 'thinkMs:number=800'],
    what: 'Gives the best move for a position. No page calls it any more, they use the analysis.' },
  { at: 'POST /api/chess/variant/play', kind: 'chess/engine', service: ENGINE, limit: THINKS, body: ['variant!=koth', `fen!=${START}`, 'options:json'],
    what: 'The move of the engine for Chess960, King of the Hill and Three-Check. No page calls it any more.' },
  { at: 'GET /api/chess/status', kind: 'chess/engine', page: '/chess', service: ENGINE,
    what: 'Says whether the engine is there. The page asks once when it opens.' },

  { at: 'GET /api/chess/games', kind: 'chess/games', page: '/chess', limit: '200 games in one answer', query: ['limit:number=50', 'offset:number', 'result', 'variant'], example: '/api/chess/games?limit=20',
    what: 'Lists the saved games, the last changed first. There is one list for all visitors.' },
  { at: 'POST /api/chess/games', kind: 'chess/games', page: '/chess', limit: 'a name of 80 letters at most', body: ['pgn!', 'fen!', 'name', 'side', 'mode', 'result', 'moveCount:number', 'timeControl', 'variant', 'startFen', 'movesUci'],
    what: 'Saves a game into the list that everybody sees.' },
  { at: 'POST /api/chess/games/bulk', kind: 'chess/games', page: '/chess', body: ['games!:array', 'collection!'],
    what: 'Saves many games at once under one name, for a file with a whole tournament.' },
  { at: 'GET /api/chess/games/:id', kind: 'chess/games', example: '/api/chess/games/1',
    what: 'Gives one saved game. No page calls it, the list already brings the whole games.' },
  { at: 'PATCH /api/chess/games/:id', kind: 'chess/games', page: '/chess', limit: 'a name of 80 letters at most', body: ['name'], example: '/api/chess/games/1',
    what: 'Changes a saved game. The page uses it to give one another name.' },
  { at: 'DELETE /api/chess/games/:id', kind: 'chess/games', page: '/chess', who: 'vault', example: '/api/chess/games/1',
    what: 'Deletes a saved game.' },

  { at: 'GET /api/chess/openings', kind: 'chess/openings', page: '/chess', limit: '200 in one answer', query: ['page:number=1', 'limit:number=50', 'q'], example: '/api/chess/openings?q=sicilian',
    what: 'Lists and searches the named openings, page by page. They are kept on the server.' },
  { at: 'GET /api/chess/openings/:slug', kind: 'chess/openings', page: '/chess', example: '/api/chess/openings/B90',
    what: 'Gives one opening with its moves and the position after them, by its name or its code.' },
  { at: 'GET /api/chess/openings/explorer', kind: 'chess/openings', page: '/chess', service: 'Lichess', from: 'https://explorer.lichess.ovh/masters', keep: 600, query: [`fen!=${START}`, 'moves:number=5'],
    example: `/api/chess/openings/explorer?fen=${encodeURIComponent(START)}&moves=5`,
    what: 'Shows how masters went on from a position. Every answer is kept for ten minutes.' },
  { at: 'POST /api/chess/openings/identify', kind: 'chess/openings', page: '/chess', limit: 'looks at the first 60 moves', body: ['moves!:array'],
    what: 'Names the opening of the moves played so far. The page asks after a move.' },
  { at: 'GET /api/chess/openings/identify', kind: 'chess/openings', limit: 'looks at the first 60 moves', query: ['moves!=e4,c5,Nf3'], example: '/api/chess/openings/identify?moves=e4,c5,Nf3',
    what: 'The same with the moves in the address. No page calls it, it is there for trying out.' },

  { at: 'POST /api/chess/matches', kind: 'chess/live', page: '/chess', body: ['whiteName', 'timeControlId', 'baseMs:number', 'incMs:number'],
    what: 'Opens a match against another person and gives the link that is sent to them.' },
  { at: 'GET /api/chess/matches/lobby/live', kind: 'chess/live', page: '/chess', limit: 'the last 20',
    what: 'Lists the matches that wait for somebody. One is only shown while the person who opened it was there in the last two minutes.' },
  { at: 'POST /api/chess/matches/:id/join', kind: 'chess/live', page: MATCH, body: ['blackName'], example: '/api/chess/matches/abc/join',
    what: 'Takes the second seat of a match.' },
  { at: 'GET /api/chess/matches/:id', kind: 'chess/live', page: MATCH, query: ['session'], example: '/api/chess/matches/abc',
    what: 'Gives the state of a match with both clocks; the page asks again and again. A match that nobody looks at any more ends here by itself.' },
  { at: 'POST /api/chess/matches/:id/move', kind: 'chess/live', page: MATCH, body: ['session!', 'uci!=e2e4'], example: '/api/chess/matches/abc/move',
    what: 'Makes a move. The server checks the turn, the rules and the clock, and puts a finished game into the saved ones.' },
  { at: 'POST /api/chess/matches/:id/resign', kind: 'chess/live', page: MATCH, body: ['session!'], example: '/api/chess/matches/abc/resign',
    what: 'Gives a match up, the other one wins.' },
  { at: 'POST /api/chess/matches/:id/takeback/request', kind: 'chess/live', page: MATCH, body: ['session!', 'plyToRevertTo:number'], example: '/api/chess/matches/abc/takeback/request',
    what: 'Asks the other player whether the last move may be taken back.' },
  { at: 'POST /api/chess/matches/:id/takeback/accept', kind: 'chess/live', page: MATCH, body: ['session!'], example: '/api/chess/matches/abc/takeback/accept',
    what: 'Allows the other player to take the move back. Nobody can allow it to themselves.' },
  { at: 'POST /api/chess/matches/:id/takeback/decline', kind: 'chess/live', page: MATCH, body: ['session!'], example: '/api/chess/matches/abc/takeback/decline',
    what: 'Refuses it, or takes the own request back.' },

  { at: 'GET /api/chess/puzzles/users', kind: 'chess/puzzles', page: '/chess',
    what: 'Lists the players of the puzzles with their ratings, to pick one from.' },
  { at: 'POST /api/chess/puzzles/users', kind: 'chess/puzzles', page: '/chess', limit: 'a name of 2 to 24 letters, each only once', body: ['name!'],
    what: 'Makes a new player for the puzzles.' },
  { at: 'DELETE /api/chess/puzzles/users/:id', kind: 'chess/puzzles', page: '/chess', who: 'vault', example: '/api/chess/puzzles/users/1',
    what: 'Removes a player of the puzzles.' },
  { at: 'GET /api/chess/puzzles/next', kind: 'chess/puzzles', page: '/chess', query: ['userId!:number=1', 'difficulty=easy'], example: '/api/chess/puzzles/next?userId=1&difficulty=easy',
    what: 'Picks a puzzle that the player has not solved, a little above their rating. The puzzles come from Lichess and are kept on the server.' },
  { at: 'POST /api/chess/puzzles/attempt', kind: 'chess/puzzles', page: '/chess', body: ['userId!:number', 'puzzleId!', 'success!:boolean', 'attemptsUsed:number=1', 'viewedSolution:boolean', 'difficulty=easy'],
    what: 'Notes whether a puzzle was solved and changes the rating of the player.' },
  { at: 'GET /api/chess/puzzles/stats', kind: 'chess/puzzles', page: '/chess', query: ['userId!:number=1'], example: '/api/chess/puzzles/stats?userId=1',
    what: 'Gives the rating of a player, how many puzzles they solved and their last ten.' },
  { at: 'GET /api/chess/puzzles/stats/global', kind: 'chess/puzzles', page: '/chess',
    what: 'Counts puzzles, players and attempts of everybody together.' },
];

const boards = [
  { at: 'GET /api/games/board', kind: 'games/board', page: '/codex/:slug', limit: '300 in ten minutes for one visitor', query: ['game!=tetris', 'difficulty=Easy', 'level', 'span=week'], header: ['X-Client-Key'], example: '/api/games/board?game=tetris&difficulty=Easy&span=week',
    what: 'Shows the best 20 of a game, of this week or of all time, and the place of this browser.' },
  { at: 'POST /api/games/board', kind: 'games/board', page: '/codex/:slug', limit: '60 an hour for one browser, 300 for one address; 5,000 lines in one list', body: ['game!=tetris', 'difficulty=Easy', 'level', 'figure!=ines', 'value!:number', 'seconds!:number'], header: ['X-Client-Key!'],
    what: 'Puts a result on the board if it beats the own one. What the rules of the game can not give is refused. Names are a figure and a number, nobody types one.' },
  { at: 'DELETE /api/games/board', kind: 'games/board', page: '/codex/:slug', limit: '30 an hour for one address', header: ['X-Client-Key!'],
    what: 'Removes everything this browser has on the boards, in all games.' },
  { at: 'GET /api/games/scores', kind: 'games/runner', page: '/runner', limit: '200 in one answer', query: ['difficulty=hard', 'limit:number=50'], example: '/api/games/scores?difficulty=hard',
    what: 'Shows the best runs of the Hand Runner.' },
  { at: 'POST /api/games/scores', kind: 'games/runner', page: '/runner', limit: 'a name of 32 letters at most', body: ['playerName!', 'score!:number=1000', 'distance!:number=5000', 'difficulty!=hard', 'revived:boolean'],
    what: 'Saves a run of the Hand Runner under the name that was typed.' },
];

// Where a game with a heart stands. The rooms of /play count their matches themselves.
const HEARTS = ['/codex', '/codex/:slug', '/chess', '/runner', '/play/:code'];
const counted = [
  { at: 'GET /api/games/counts', kind: 'games/counts', page: HEARTS, header: ['X-Client-Key'], tags: ['games', 'likes', 'plays'],
    what: 'Says how often every game was liked and played and for how long, and which ones this browser likes.' },
  { at: 'POST /api/games/like', kind: 'games/counts', page: HEARTS, limit: `60 in ten minutes for one address, and ${MOST.newLikes} new hearts a day for each game`, body: ['game!=tetris', 'on!:boolean'], header: ['X-Client-Key!'], tags: ['games', 'likes'],
    what: 'Gives a game the heart of this browser, or takes it back. A browser counts once for each game.' },
  { at: 'POST /api/games/played', kind: 'games/counts', page: ['/codex/:slug', '/chess', '/runner'], limit: `120 an hour for one address, and ${MOST.seconds / 3600} hours of playing in an hour`, body: ['game!=tetris', 'seconds!:number', 'round!'], tags: ['games', 'plays'],
    what: 'Counts a round of a game and how long it was played. Nothing about the person is kept.' },
];

export default [...chess, ...boards, ...counted].map(entry('games'));
