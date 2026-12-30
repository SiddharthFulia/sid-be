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
    let removed = 0;
    for (const room of rooms.values()) {
      const theirs = room.members.filter((m) => !m.bot && m.name.toLowerCase() === name.toLowerCase());
      for (const m of theirs) { m.name = 'Player'; if (m.conn) m.conn.name = 'Player'; removed++; }
      if (theirs.length) tellRoom(room);
    }
    return { removed };
  },
};
export const answerOwner = (m) => (Object.hasOwn(ANSWERS, m.what) ? ANSWERS[m.what](m) : {});
