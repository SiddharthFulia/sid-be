// Settings, APIs: what the server can do, and how much of it is used. Behind the vault.
//
//   GET /admin/api-guide -> { sections: [{ id, title, about, order }], entries: [Entry], flow: [{ id, title, text, number, unit }] }
//          Entry { endpoint, method, section, what, page, who, limit, service, ...the older fields }: services/apiCatalog/entry.js
//          flow: the way of one match, for the section 'people'
//   GET /admin/api-live  -> { since, now, minutes: [{ at, calls, errors }], sections: [{ id, calls1, calls5, calls60, errors60 }], endpoints: [Live], rooms }
//          since    the server counts from here on, its last start
//          minutes  60, the oldest first, the last one still runs. Without /api/admin/*: the owner is no visitor
//          Live     { endpoint, method, calls1, calls5, calls60, errors60, avgMs, maxMs, minutes: [60] }, only those with calls, the busiest first.
//                   calls1, calls5, calls60: in the last minute, five, sixty. avgMs, maxMs: null for lines and streams.
//                   minutes is left out of the least used ones when the answer would get too long. '/api/*' with the method 'ANY': addresses that don't exist
//          rooms    { rooms, players, live, connections, rate, load, late99, ticks }, or null while their process is not there. At most two seconds old

import { success } from '../../helpers/res_helper.js';
import { guide, sectionOf } from '../../services/apiCatalog/index.js';
import { live } from '../../services/metrics/live.js';
import { roomsFigures } from '../../services/rooms/handover.js';
import { TPS } from '../../services/rooms/shared/protocol.js';

const { sections } = guide();
const ids = sections.map((s) => s.id);

export const getApiGuide = (_req, res) => success(res, guide());

export const getApiLive = (_req, res) => {
  const now = roomsFigures();
  const rooms = now && { rooms: now.rooms, players: now.players, live: now.live, connections: now.connections, rate: now.rate, load: now.load, late99: now.late99, ticks: TPS };
  res.set('Cache-Control', 'no-store');
  return success(res, { ...live({ sections: ids, sectionOf, owner: 'owner' }), rooms });
};
