// Upcoming rocket launches from Launch Library, which allows 15 calls an hour
// without a key and shares them with the crew list in spaceFeeds.js.
//
// Visitors never ask the source. crons/launchesRefresh.js does: the next 100
// launches once an hour, the whole list (about five calls) every six hours. What
// it got is on disk, so a restart goes on with it. Only a server that has nothing
// at all asks when a visitor comes, and not again before the source allows it.

import { PROXY_UA, upstreamError } from './spaceFeeds.js';
import { keep, read } from './keptAnswers.js';
import { copiesOf, reachable, refreshPictures } from './launchPictures.js';
import logger from '../helpers/logger.js';

const SOURCE = 'https://ll.thespacedevs.com/2.2.0/launch/upcoming/';
const MIN = 60_000;
const NEXT = 60 * MIN;        // the soonest 100 again
const WHOLE = 6 * 60 * MIN;   // all of them again
const PAGE = 100;             // most the source gives at once
const MOST_PAGES = 7;         // calls for one round, whatever the source says there is
const PAST = 24 * 60 * MIN;   // an old list may hold launches that are long over

let kept;                     // { ts, wholeTs, list }
let quietUntil = 0;           // the source refused: nobody asks before then
let refusal = null;
let running = null;

const have = () => (kept ??= read('launches')?.value ?? { ts: 0, wholeTs: 0, list: [] });

async function page(offset) {
  const url = `${SOURCE}?limit=${PAGE}&ordering=net${offset ? `&offset=${offset}` : ''}`;
  const res = await fetch(url, { headers: { 'User-Agent': PROXY_UA, Accept: 'application/json' }, signal: AbortSignal.timeout(40_000) });
  if (!res.ok) throw Object.assign(upstreamError(res.status, res.statusText), { after: Number(res.headers.get('retry-after')) });
  const data = await res.json();
  if (!Array.isArray(data?.results)) throw new Error('No launches in the answer');
  return data;
}

// The rows that just came in, then the older ones after the last of them.
function join(fresh, old) {
  const ids = new Set(fresh.map((l) => l.id));
  const last = Date.parse(fresh[fresh.length - 1].net);
  return [...fresh, ...old.filter((l) => !ids.has(l.id) && Date.parse(l.net) >= last)];
}

async function round() {
  const before = have();
  const whole = Date.now() - before.wholeTs >= WHOLE;
  const fresh = [];
  const save = (all) => {
    const now = Date.now();
    kept = { ts: now, wholeTs: all ? now : before.wholeTs, list: all ? [...fresh] : join(fresh, before.list) };
  };
  try {
    for (let n = 0; n < MOST_PAGES; n++) {
      const { results, next } = await page(n * PAGE);
      const known = new Set(fresh.map((l) => l.id));
      fresh.push(...results.filter((l) => !known.has(l.id)));
      if (!fresh.length) throw new Error('The list of launches came back empty');
      save(!next);
      if (!whole || !next) break;
    }
    refusal = null;
  } catch (err) {
    const wait = err.status === 429 ? Math.min(Math.max(err.after || 15 * 60, 60), 3600) * 1000 : 5 * MIN;
    quietUntil = Date.now() + wait;
    refusal = err;
    logger.warn(`launches: ${err.message}, next try in ${Math.round(wait / MIN)} min`);
  }
  if (fresh.length) keep('launches', kept, kept.ts);
}

/** Asks the source when it is time to. Resolves when that is done, never rejects. */
export function refreshLaunches() {
  const { ts, wholeTs, list } = have();
  const now = Date.now();
  // A round that broke off is finished as soon as the source allows it again.
  const due = now - ts >= NEXT || (refusal && now - wholeTs >= WHOLE) || !list.length;
  if (!running && due && now >= quietUntil) running = round().finally(() => { running = null; });
  return running || Promise.resolve();
}

/** For the schedule: the list when it is due, then the pictures that are missing. */
export async function keepLaunches() {
  await refreshLaunches();
  await refreshPictures(have().list.map((l) => l.image));
}

const whole = (v, least, most, otherwise) => (/^\d{1,5}$/.test(String(v ?? '')) && +v >= least ? Math.min(+v, most) : otherwise);

/**
 * A part of the list in the shape of the source, with `as_of` (when it was asked)
 * and in each launch `pictures`: { small, large } on this server, or null.
 */
export async function fetchLaunches(query = {}) {
  // Nothing yet, or the very first round still brings the rest.
  if (!have().list.length || (running && !have().wholeTs)) await refreshLaunches();
  const { ts, list } = have();
  if (!list.length) throw refusal || upstreamError(429, 'the source of the launches is busy');
  const rows = list.filter((l) => !(Date.parse(l.net) < Date.now() - PAST));
  const limit = whole(query.limit, 1, PAGE, 10);
  const offset = whole(query.offset, 1, 99_999, 0);
  const at = (n) => `/api/proxy/launches?limit=${limit}&offset=${n}`;
  return {
    count: rows.length,
    next: offset + limit < rows.length ? at(offset + limit) : null,
    previous: offset > 0 ? at(Math.max(0, offset - limit)) : null,
    as_of: new Date(ts).toISOString(),
    results: rows.slice(offset, offset + limit).map((l) => ({ ...l, image: reachable(l.image), pictures: copiesOf(l.image) })),
  };
}
