// What of other people's things leaves this server without the vault.

import { db } from '../aiVideo/db.js';
import { isMine } from './madeBy.js';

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

/** The lines of a job. Those of a picture hold its words, and its id stands in the open list: they are for the browser that ordered it. */
export const linesAreOpen = (req, lane, id) => !!req.vault
  || (lane !== 'deepfake' && !liesInVault(lane, id) && (lane !== 'image' || isMine(req, lane, id)));
