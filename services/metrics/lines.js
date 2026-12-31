// The lines that stay open (/ws/...) don't come through Express. Each one is counted
// when somebody asks for it, whether they get it or not: who answers them, and with
// what, is up to services/rooms/handover.js and services/sentinel/relay.js.

import { entryFor } from '../apiCatalog/names.js';
import { counted } from './live.js';

export function countLine(req) {
  const endpoint = entryFor(String(req.url).split('?', 1)[0]);
  if (endpoint) counted('SOCKET', endpoint, 0, null);
}
