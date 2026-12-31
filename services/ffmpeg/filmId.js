// The id of a joined film outside this server. Its row has a running number, and with
// that alone anybody could count through other people's films. So every answer names it
// as number and signature, "12-5f…", and only that opens it.
//
// With the vault the bare number works too: older links hold it. Inside, in the rows and
// in the film chain, it stays a number, so nothing from before needs a change.
//
// The secret is the one of the file links. Without FILE_LINK_SECRET it lies in
// data/link-secret, made on the first start, and is never empty. If that file is lost,
// films get new ids and links given out before stop working.

import crypto from 'node:crypto';
import { linkSecret } from '../auth/linkSecret.js';

const ID = /^(\d{1,15})(?:-([0-9a-f]{32}))?$/;
const FILE = /^(\/api\/combine\/file\/)([^/?#]+)$/;
const sign = (n) => crypto.createHmac('sha256', linkSecret()).update(`combine:${n}`).digest('hex').slice(0, 32);

export const filmId = (n) => `${n}-${sign(n)}`;

/** The number of the row, or null for an id that opens nothing. */
export function filmNumber(id, vault) {
  const [, n, mark] = ID.exec(String(id ?? '')) || [];
  if (!n || (mark ? !crypto.timingSafeEqual(Buffer.from(mark), Buffer.from(sign(n))) : !vault)) return null;
  return Number(n);
}

/** The address of a film as a browser sends it, for the database: null when it names a film its id doesn't open. */
export function keptAddress(href, vault) {
  const [, path, id] = FILE.exec(String(href ?? '')) || [];
  if (!id) return href;
  const n = filmNumber(id, vault);
  return n === null ? null : path + n;
}

const address = (href) => (typeof href === 'string' ? href.replace(FILE, (whole, path, n) => (/^\d+$/.test(n) ? path + filmId(n) : whole)) : href);

/** A plan or a render of the film studio, on its way out. */
export function withFilmIds(row) {
  if (!row) return row;
  const out = { ...row };
  if (out.combineJobId != null) out.combineJobId = filmId(out.combineJobId);
  for (const link of ['finalDownloadHref', 'outputUrl']) if (link in out) out[link] = address(out[link]);
  return out;
}
export const withFilmIdsIn = (list) => ({ ...list, items: list.items.map(withFilmIds) });
