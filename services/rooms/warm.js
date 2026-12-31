// A process that has just begun runs code nobody has run yet: the first match of a game and
// its first steps take many times as long as later ones, and every room waits for them. So
// before anybody is let in, each live game plays by itself for a moment, computer against
// computer. Its room is made here, stands in no list and is thrown away: nobody can come in,
// nothing is saved, and the clock and its figures don't know of it.

import logger from '../../helpers/logger.js';
import { GAMES, rulesOf } from './games.js';
import { sendPictures, startLive, stepLive } from './live.js';
import { cleanOptions } from './shared/games/list.js';

const LONG = 400;                // ms for all games together: after a restart people wait for their rooms
const BEGINNING = 256;           // steps of one match, then the next: the beginning is what costs
const turn = () => new Promise((go) => { setImmediate(go); });

/** As many beginnings of a match as fit into so many ms, with every seat taken. */
function play(id, ms) {
  const { play: rules } = rulesOf(id), info = GAMES[id], seats = Math.max(...info.seats), options = cleanOptions(id, {});
  const until = performance.now() + ms;
  for (let seed = 1; performance.now() < until; seed++) {
    const room = { info, play: rules, options, at: 0, phase: 0, members: [], seats: Array.from({ length: seats }, (_, i) => ({ bot: 1 + (i % 3) })) };
    startLive(room, seats, rules.create({ options, seats, seed }));
    for (let tick = 1; tick <= BEGINNING && performance.now() < until && !stepLive(room, tick); tick++) if (tick % 2 === 0) sendPictures(room, tick);
  }
}

/** stop(): the process is to end, so nothing more is begun. A game that fails here still opens. */
export async function warmUp(ids, stop = () => false, ms = LONG) {
  const live = ids.filter((id) => GAMES[id].kind === 'live');
  for (const id of live) {
    if (stop()) return;
    try { play(id, ms / live.length); } catch (err) { logger.warn(`[rooms] ${id} does not warm up: ${err.message}`); }
    await turn();
  }
}
