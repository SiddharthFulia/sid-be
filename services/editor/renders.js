// Exports: asking for one, following it, stopping and deleting it. The work is
// done by the worker (render.js).

import path from 'path';
import { db } from './schema.js';
import { renderDir } from './storage.js';
export const outPath = (r) => path.join(renderDir(r.renderId), `out.${r.format}`);

export function mediaFacts(workspaceId, ids) {
  const facts = {};
  const get = db.prepare('SELECT * FROM editor_media WHERE mediaId = ? AND workspaceId = ?');
  for (const id of ids) { const m = get.get(id, workspaceId); if (m) facts[id] = { ...m, hasAudio: !!m.hasAudio, alpha: !!m.alpha, info: JSON.parse(m.info || '{}') }; }
  return facts;
}
