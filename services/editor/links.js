// Signed links for tags that can't send the workspace key. A link opens one file.

import { signSteadyLink } from '../auth/vault.js';

// What a token is made for: "editor:<m|o|r>:<id>:<which>".
export const fileKey = (kind, id, which) => `editor:${kind}:${id}:${which}`;
export const fileLink = (kind, id, which) => `/api/editor/files/${kind}/${id}/${which}?t=${signSteadyLink(fileKey(kind, id, which))}`;

const TURN_MS = 5;
/** rows.map(shape), for shapes with links. Each link is a signature, and a full workspace needs a thousand: after 5 ms the others have their turn. */
export async function inTurns(rows, shape) {
  const list = [];
  let from = performance.now();
  for (const row of rows) {
    if (performance.now() - from > TURN_MS) { await new Promise(setImmediate); from = performance.now(); }
    list.push(shape(row));
  }
  return list;
}
