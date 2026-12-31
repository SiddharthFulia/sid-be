// What of other people's things leaves this server without the vault.

import { db } from '../aiVideo/db.js';

/**
 * A list of what people made is for the vault. Everybody else gets it empty, in the
 * same shape, and not a 401: the page would ask every visitor for the password.
 */
export function listFor(req, list) {
  if (req.vault) return list;
  const none = { ...list, items: [] };
  for (const sum of ['total', 'count']) if (sum in none) none[sum] = 0;
  if ('pages' in none) none.pages = 1;
  return none;
}

const flag = (table, id) => db.prepare(`SELECT vault FROM ${table} WHERE ${id} = ?`);
const ROWS = {
  video: [flag('jobs', 'videoId'), flag('videos', 'videoId'), flag('failures', 'videoId')],
  image: [flag('enhanced_images', 'imageId')],
  combine: [flag('combined_videos', 'id')],
};
/** Its id may be known from a time before it was moved there. */
export const liesInVault = (lane, id) => !!ROWS[lane]?.some((row) => row.get(String(id))?.vault);

/** The page that waits for a picture has no key yet: for an hour its id is enough. */
export const isFresh = (row) => Date.now() - Date.parse(row?.createdAt) < 60 * 60_000;
const madeAt = db.prepare('SELECT createdAt FROM enhanced_images WHERE imageId = ?');
/** The lines of a job. Those of a picture hold its words, and its id stands in the open list. */
export const linesAreOpen = (lane, id) => lane !== 'deepfake' && !liesInVault(lane, id) && (lane !== 'image' || isFresh(madeAt.get(String(id))));
