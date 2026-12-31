// The way of one match of /play, for somebody who doesn't program. Every number is
// the constant that is in force, so it can't become untrue on its own.

import { MOST } from '../rooms/doors.js';
import { RATES } from '../rooms/loop.js';
import { LIMITS, TPS } from '../rooms/shared/protocol.js';
import { GOOD_FOR } from '../rooms/tickets.js';

const [most, busy, busiest] = RATES;

export const FLOW = [
  {
    id: 'ticket', title: 'A ticket', number: GOOD_FOR / 1000, unit: 'seconds it is good for',
    text: 'Before a page connects, it asks the server for a ticket. The ticket says which visitor the connection counts for, without naming the address.',
  },
  {
    id: 'line', title: 'An open line', number: MOST.all, unit: 'lines at once, at most',
    text: 'With the ticket the page opens one line to the server (a WebSocket). It stays open as long as somebody is there, and the whole match goes through it, both ways.',
  },
  {
    id: 'input', title: 'What the player does', number: LIMITS.inputs, unit: 'times a second, at most',
    text: 'The page sends only what the player does, where they steer and which button they press. It sends when that changes, and now and then as a sign of life. It never says what happened in the match.',
  },
  {
    id: 'steps', title: 'The server plays the match', number: TPS, unit: 'steps a second',
    text: `The server counts ${TPS} steps a second for every room and works out the match by itself: who is where, what was hit, who scored. Games with turns, like chess, need no steps; there it checks every move.`,
  },
  {
    id: 'pictures', title: 'Pictures back to each player', number: most, unit: 'pictures a second, at most',
    text: `Each player gets the state of the match and draws it, and only what has changed since the last time is sent. Some games need no more than ${busy} a second. When the server is busy, everybody gets ${busy} or ${busiest} a second, but the steps never become fewer.`,
  },
  {
    id: 'saved', title: 'The end is saved', number: 1, unit: 'entry for a finished match',
    text: 'When a match is over, the result is written into the database, once: the game, the names, the places and how long it took. While it runs the match is only in memory. If the server restarts, it writes the running matches to a file and goes on with them.',
  },
];
