// The rooms of /play. What goes through the line: services/rooms/README.md.
import { entry } from './entry.js';
import { MOST } from '../rooms/doors.js';

export default [
  { at: 'GET /api/rooms/ticket', kind: 'rooms/ticket', page: ['/play', '/play/:code', '/codex'], limit: '120 a minute for one address',
    what: 'Gives a page the ticket it needs to connect to the rooms: good for a minute, a new one for every connection.' },
  { at: 'SOCKET /ws/rooms', kind: 'rooms/line', who: 'player', page: ['/play', '/play/:code', '/codex'], header: ['Sec-WebSocket-Protocol!'],
    limit: `${MOST.ofAddress} lines for one address, ${MOST.all} for everybody together`,
    what: 'The open line of a player, which carries the lobby, the rooms and the whole match. The page /codex opens it for a moment to see whether somebody waits at a table.' },
].map(entry('people'));
