// What the owner's page asks the rooms process, through the API.

import { lateStats } from './loop.js';
import { MOST_LIVE, close, lobbyCard, rooms, tellRoom } from './room.js';

const ANSWERS = {
  rooms: () => ({ tick: lateStats(), limits: { live: MOST_LIVE.rooms, people: MOST_LIVE.people }, rooms: [...rooms.values()].map((r) => ({ ...lobbyCard(r), isOpen: r.isOpen, round: r.round, people: r.members.filter((m) => m.conn).length, startedAt: r.startedAt })) }),
  end({ id }) {
    const room = rooms.get(id);
    if (room) close(room, 'owner');
    return { ended: !!room };
  },
  name({ name }) {
    const has = (p) => p && !p.bot && p.name.toLowerCase() === name.toLowerCase();
    let removed = 0;
    for (const room of rooms.values()) {
      const theirs = room.members.filter(has), { players, result } = room;
      for (const m of theirs) { m.name = 'Player'; if (m.conn) m.conn.name = 'Player'; removed++; }
      // The match that runs and the result that still stands have it written down as well.
      const written = [...players, ...(result?.places || [])].filter(has);
      for (const p of written) p.name = 'Player';
      if (written.length && result?.note.toLowerCase().startsWith(`${name.toLowerCase()} `)) result.note = `Player${result.note.slice(name.length)}`;
      if (theirs.length || written.length) tellRoom(room);
    }
    return { removed };
  },
};
export const answerOwner = (m) => (Object.hasOwn(ANSWERS, m.what) ? ANSWERS[m.what](m) : {});
