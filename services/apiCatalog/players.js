// The accounts of the players: joining, logging in, what an account keeps, and what the
// owner sees of them. What each address takes and answers: routes/player/index.js.
import { entry } from './entry.js';
import { MOST } from '../games/fair.js';
import { LIMITS } from '../player/rules.js';

const PAGE = '/player', CALLS = '300 a minute for one address';
const WRITES = '60 changes a minute for one account', OWN = '10 wrong passwords in 15 minutes';
const DAY_ONE = `on its first day ${LIMITS.firstBytes / 1024} KB and ${LIMITS.firstResults} results`;

const login = [
  { at: 'POST /api/player/join', kind: 'player/login', page: PAGE, limit: '20 an hour and 60 a day for one address, more for a whole network; 300 an hour for everybody, then slower', body: ['id!=ada', 'name!=Ada', 'password!', 'figure'], header: ['X-Client-Key'],
    what: 'Makes an account for a player with an ID, a name and a password, and shows the restore code this one time.' },
  { at: 'POST /api/player/login', kind: 'player/login', page: PAGE, limit: '10 wrong ones for one address and 20 for one ID in 15 minutes', body: ['id!=ada', 'password!'], header: ['X-Client-Key'],
    what: 'Logs a player in with ID and password. What the browser liked as a guest goes to the account.' },
  { at: 'POST /api/player/recover', kind: 'player/login', page: PAGE, limit: '10 wrong codes for one address in 15 minutes, a right one always goes through', body: ['id!=ada', 'code!', 'password!'], header: ['X-Client-Key'],
    what: 'Sets a new password for a player with the restore code. Every other browser is logged out, and there is a new code.' },
  { at: 'POST /api/player/logout', kind: 'player/login', page: PAGE, limit: CALLS,
    what: 'Logs a player out in this browser.' },
  { at: 'GET /api/player/me', kind: 'player/account', page: PAGE, limit: CALLS,
    what: 'Says which player is logged in at this browser, or that nobody is.' },
];

const account = [
  { at: 'PATCH /api/player/me', kind: 'player/account', limit: WRITES, body: ['name', 'figure'],
    what: 'Changes the name or the figure of a player.' },
  { at: 'DELETE /api/player/me', kind: 'player/account', limit: OWN, body: ['password!'],
    what: 'Deletes the account of a player with everything in it, after asking for the password.' },
  { at: 'POST /api/player/password', kind: 'player/account', limit: OWN, body: ['old!', 'password!'], header: ['X-Client-Key'],
    what: 'Changes the password of a player. Every other browser is logged out.' },
  { at: 'POST /api/player/code', kind: 'player/account', limit: OWN, body: ['password!'],
    what: 'Makes a new restore code for a player. The old one no longer works.' },
  { at: 'GET /api/player/export', kind: 'player/account', limit: CALLS,
    what: 'Gives a player everything that is kept about them, as a file.' },
  { at: 'GET /api/player/saves', kind: 'player/progress', limit: CALLS,
    what: 'Gives the progress of a player in all games, so that another device can go on with it.' },
  { at: 'PUT /api/player/saves', kind: 'player/progress', limit: `${WRITES}; ${LIMITS.ownBytes / 1024} KB for one account, ${DAY_ONE}`, body: ['changes!:array'],
    what: 'Keeps new progress of a player. If another device has changed the same thing meanwhile, its value comes back instead of being lost.' },
  { at: 'GET /api/player/results', kind: 'player/progress', limit: CALLS,
    what: 'Gives the best results of a player in every game.' },
  { at: 'PUT /api/player/results', kind: 'player/progress', limit: `${WRITES}; ${LIMITS.results.toLocaleString('en')} lines for one account, ${DAY_ONE}`, body: ['results!:array'],
    what: 'Keeps the finished rounds of a player. The better result stays, and each round is counted.' },
].map((e) => ({ page: PAGE, who: 'player', ...e }));

// Where a game with a heart stands, as for the same two at /api/games.
const HEARTS = ['/codex', '/codex/:slug', '/chess', '/runner', '/play/:code'];
const likes = [
  { at: 'GET /api/player/counts', kind: 'player/likes', page: HEARTS, limit: CALLS, header: ['X-Client-Key'],
    what: 'Says how often every game was liked and played and for how long, and which ones the account of a player likes.' },
  { at: 'POST /api/player/like', kind: 'player/likes', who: 'player', page: HEARTS, limit: `60 in ten minutes for one address, and ${MOST.newLikes} new likes a day for each game`, body: ['game!=tetris', 'on!:boolean'], header: ['X-Client-Key'],
    what: 'Likes a game for the account of a player, or takes the like back. An account counts once for each game, on all its devices.' },
];

const owner = [
  { at: 'GET /api/admin/players', limit: '50 in one answer', query: ['sort=seen', 'after'],
    what: 'Lists the accounts of players in three orders: the newest, the last seen, the most time played.' },
  { at: 'POST /api/admin/players/search', limit: '50 in one answer', body: ['q=anna', 'sort=seen', 'after'],
    what: 'Finds accounts of players by the beginning of a name or an ID, in the same three orders.' },
  { at: 'GET /api/admin/players/summary',
    what: 'Counts the accounts of players and who joined on each of the last 90 days, and says how full the room for their progress is.' },
  { at: 'GET /api/admin/players/:no', example: '/api/admin/players/17',
    what: 'Shows the account of one player with their results, and what is saved for them only by name and size.' },
  { at: 'DELETE /api/admin/players/:no', example: '/api/admin/players/17',
    what: 'Deletes the account of a player with everything in it.' },
].map((e) => ({ kind: 'admin/players', page: '/settings', who: 'vault', ...e }));

export default [...[...login, ...account, ...likes].map(entry('games')), ...owner.map(entry('owner'))];
