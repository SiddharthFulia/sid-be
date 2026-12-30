// Loaded into the API and the rooms process of tables-match.test.mjs: a clock of three
// seconds for the table games, so that a test can wait until it has run out.
import { GAMES } from '../../services/rooms/shared/games/list.js';

for (const game of Object.values(GAMES)) if (game.kind === 'turns' && !game.options.clock.includes('0.05+0')) game.options.clock.push('0.05+0');
