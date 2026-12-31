// One match of a table game: moves, clocks, offering a draw, giving up. The computer
// player thinks in a thread of its own (thinker.js), never on the loop.

import { clock } from './loop.js';
import { STEP_MS, ticks } from './shared/protocol.js';
import { think } from './thinker.js';
import { say } from './wire.js';

const NOT_BEFORE = ticks(0.6);     // a computer that answers at once feels rude

export const clockOf = (text) => { const [minutes, plus] = String(text).split('+').map(Number); return { left: minutes * 60_000, plus: plus * 1000 }; };

export function startTurns(room, seats, saved) {
  const { left } = clockOf(room.options.clock);
  room.match = { seats, n: 0, left: Array(seats).fill(left), offer: -1, offeredAt: -1, last: null, ...saved, since: room.at, thinking: null };
}

export const turnOf = (room) => room.play.turn(room.match.state);
/** What the seat on turn has left now, in ms. */
export const leftNow = ({ left, since }, seat) => left[seat] - Math.max(0, clock.tick - since) * STEP_MS;

export function sendTable(room, member) {
  const { match, play } = room;
  say(member.conn, { t: 'table', n: match.n, view: play.view(match.state, member.seat), turn: turnOf(room), left: match.left.map(Math.round), since: match.since, offer: match.offer, last: match.last });
}
export const sendTables = (room) => { for (const member of room.members) if (member.conn) sendTable(room, member); };

const lost = (seat, note) => ({ places: [{ seat: 1 - seat, place: 1, score: 0 }, { seat, place: 2, score: 0 }], note });
/**
 * This seat plays no more. At a table of two the other one has won, that is `two`. At a
 * bigger one the others go on: null, as long as the game has not ended.
 */
function quit(room, seat, two) {
  const { match, play } = room, turn = turnOf(room);
  if (match.seats === 2) return two;
  play.out(match.state, seat);
  match.thinking = null;                                 // the board is another one now
  if (turnOf(room) !== turn) match.since = Math.max(clock.tick, room.at);
  return play.over(match.state);
}
// The name is the one in the row of the match, not a new one chosen since: only that one is found when it has to go.
export const resigned = (room, seat) => quit(room, seat, lost(seat, `${room.players[seat].name} gave up.`));
export const wentAway = (room, seat) => quit(room, seat, lost(seat, `${room.players[seat].name} left the table.`));
/** The computer has no move to offer. */
const helpless = (room, seat) => { const end = resigned(room, seat); if (!end) sendTables(room); return end; };

/** Looks at the clocks, and lets a computer think when it is its turn. Gives back the result when the time is up. */
export function watchTurns(room, failed) {
  const { match, play } = room, seat = turnOf(room);
  if (seat < 0) return null;
  if (leftNow(match, seat) <= 0) {
    match.left[seat] = 0;
    const end = quit(room, seat, match.seats === 2 && play.flag(match.state, seat));
    if (!end) sendTables(room);
    return end;
  }
  const member = room.seats[seat];
  if (!member?.bot) return null;
  if (!match.thinking) {
    const thought = match.thinking = { move: undefined, failed: false };
    think({ url: room.url, state: match.state, seat, level: member.bot }).then((m) => { thought.move = m; }, (err) => { thought.failed = true; failed(err); });
  }
  if (match.thinking.failed) return helpless(room, seat);
  if (match.thinking.move === undefined || clock.tick - match.since < NOT_BEFORE) return null;
  const why = move(room, seat, match.thinking.move);
  if (why) { failed(new Error(`the computer's move was refused: ${why}`)); return helpless(room, seat); }
  sendTables(room);
  return play.over(match.state);
}

/** null, or a sentence why not. */
export function move(room, seat, m) {
  const { match, play } = room;
  if (turnOf(room) !== seat) return 'It is not your turn.';
  const why = play.move(match.state, seat, m);
  if (why) return why;
  match.left[seat] = leftNow(match, seat) + clockOf(room.options.clock).plus;
  Object.assign(match, { n: match.n + 1, since: clock.tick, last: m, thinking: null });
  if (match.offer === 1 - seat) match.offer = -1;       // a move instead of an answer: no
  return null;
}

/** 'draw' when both want it, null when the offer is made, else a sentence why not. */
export function offer(room, seat) {
  const { match } = room;
  if (match.seats > 2) return 'Only two can agree to a draw.';
  if (match.offer === 1 - seat) return 'draw';
  if (room.seats[1 - seat]?.bot) return 'The computer wants to play on.';
  if (match.offer === seat || match.offeredAt === match.n) return 'You have offered a draw already.';
  match.offer = seat;
  match.offeredAt = match.n;
  return null;
}
export const DRAW = { places: [{ seat: 0, place: 1, score: 0 }, { seat: 1, place: 1, score: 0 }], note: 'Both agreed to a draw.' };
