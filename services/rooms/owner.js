// What the owner's page asks the rooms process, through the API.

import { lateStats } from './loop.js';
import { MOST_LIVE, close, lobbyCard, rooms, tellRoom } from './room.js';
import { saveRooms } from './restart.js';
import { bare } from './shared/names.js';

const ANSWERS = {
  rooms: () => ({ tick: lateStats(), limits: { live: MOST_LIVE.rooms, people: MOST_LIVE.people }, rooms: [...rooms.values()].map((r) => ({ ...lobbyCard(r), isOpen: r.isOpen, round: r.round, people: r.members.filter((m) => m.conn).length, startedAt: r.startedAt })) }),
  // Before a restart by force, in which nobody has time to write anything down any more.
  save: () => ({ kept: saveRooms() }),
  end({ id }) {
    const room = rooms.get(id);
    if (room) close(room, 'owner');
    return { ended: !!room };
  },
  name({ name }) {
    const wanted = bare(name), has = (p) => p && !p.bot && bare(p.name) === wanted;
    let removed = 0;
    for (const room of rooms.values()) {
      const theirs = room.members.filter(has), { players, result } = room;
      // The match that runs and the result that still stands have it written down as well, and the host sees who is at the door.
      const written = [...players, ...(result?.places || []), ...room.asks.map((a) => a.conn)].filter(has);
      const said = [...theirs, ...written].find((p) => result?.note.startsWith(`${p.name} `));
      if (said) result.note = `Player${result.note.slice(said.name.length)}`;
      for (const m of theirs) { m.name = 'Player'; if (m.conn) m.conn.name = 'Player'; removed++; }
      for (const p of written) p.name = 'Player';
      if (theirs.length || written.length) tellRoom(room);
    }
    return { removed };
  },
};
export const answerOwner = (m) => (Object.hasOwn(ANSWERS, m.what) ? ANSWERS[m.what](m) : {});
