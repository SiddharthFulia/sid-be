// The places of a city, searched and laid out as labels, and its road graph as an answer. A thread does it (threads.js):
// putting a city of 25,000 places in order for the first time takes a quarter of a second.

import { gunzipSync } from 'node:zlib';
import { asAnswer, withJson } from '../../helpers/asBytes.js';
import { readonly } from '../database/readonly.js';
import { phraseTrigrams, tokenize } from '../search/trigram.js';

const kept = new Map();
const sql = (text) => { let s = kept.get(text); if (!s) kept.set(text, s = readonly().prepare(text)); return s; };

// ── Cities ─────────────────────────────────────────────────────────
// The graph lies in the middle of its row, and SQLite walks through all of it to get to what stands behind. For 154 cities
// that is as good as reading the file, so the API keeps the cards and asks again when one has changed.
export const cards = () => sql(`
  SELECT slug, name, state, bbox, center_lat, center_lng, node_count, edge_count, fetched_at, bytes, created_at, updated_at
    FROM city_graphs ORDER BY name COLLATE NOCASE ASC`).all();

/** The places of each city, most first. SCAN city_places USING COVERING INDEX idx_city_places_slug_kind, 5 ms for 70,000. */
export const placeCounts = () => sql('SELECT city_slug, COUNT(*) AS places FROM city_places GROUP BY city_slug ORDER BY places DESC').all();

const graphOf = (slug) => sql('SELECT graph FROM city_graphs WHERE slug = ?').get(slug)?.graph ?? null;
/** As it is in the table, packed. */
export const graph = (slug) => graphOf(slug);
/** Unpacked, as the last field of `about`. It was written by JSON.stringify, so it goes into the answer as it is. */
export const graphAnswer = (slug, about) => { const blob = graphOf(slug); return blob && withJson(about, 'graph', gunzipSync(blob)); };

// ── The index for the search ───────────────────────────────────────
// For each city its rows, and for every trigram the numbers of the rows that have it, one after the other in one array.
const MOST_ROWS = 100_000;    // in all cities together, about 40 MB. Those not asked for longest go first
const indexes = new Map();

const letter = (c) => (c === 32 ? 36 : c >= 97 ? c - 97 : c - 48 + 26);      // tokenize() leaves only a-z, 0-9 and the space that pads
const code = (g) => (letter(g.charCodeAt(0)) * 37 + letter(g.charCodeAt(1))) * 37 + letter(g.charCodeAt(2));

function build(rows) {
  const sizes = new Uint16Array(rows.length), codes = [], owners = [];
  for (let i = 0; i < rows.length; i++) {
    const bag = phraseTrigrams(rows[i].name);
    sizes[i] = bag.size;
    for (const g of bag) { codes.push(code(g)); owners.push(i); }
  }
  const starts = new Map();   // trigram → where its rows begin; they end where the next ones begin
  const counts = new Uint32Array(37 ** 3 + 1);
  for (const c of codes) counts[c] += 1;
  let at = 0;
  for (let c = 0; c < counts.length; c++) if (counts[c]) { starts.set(c, [at, at + counts[c]]); const n = counts[c]; counts[c] = at; at += n; }
  const list = new Uint32Array(codes.length);
  for (let i = 0; i < codes.length; i++) { list[counts[codes[i]]] = owners[i]; counts[codes[i]] += 1; }
  return { rows, sizes, starts, list };
}

function indexOf(slug) {
  // Different when the places were fetched anew.
  const { n, last } = sql('SELECT COUNT(*) AS n, MAX(id) AS last FROM city_places WHERE city_slug = ?').get(slug), mark = `${n} ${last}`;
  let one = indexes.get(slug);
  indexes.delete(slug);
  if (one?.mark !== mark) one = { mark, ...build(sql('SELECT id, name, name_lc, kind, lat, lng FROM city_places WHERE city_slug = ?').all(slug)) };
  let all = one.rows.length;
  for (const other of indexes.values()) all += other.rows.length;
  for (const [name, other] of indexes) { if (all <= MOST_ROWS) break; indexes.delete(name); all -= other.rows.length; }
  indexes.set(slug, one);
  return one;
}

// ── Fuzzy ranking ──────────────────────────────────────────────────
// Google-Maps style: prefix and substring hits beat pure trigram hits;
// exact match trumps everything. Scores capped so a heavy substring hit
// never outranks a genuine exact match.
//
//   exact match on the full name (case-insensitive)     → 100
//   any tokenised prefix hit (Trie)                     →  90
//   substring hit anywhere in name                      →  70
//   pure trigram overlap (Dice)                         →  60 * dice
//
// The output is a Map<idx, {score, matchType}> so caller can dedupe by
// idx and re-rank on the strongest signal per row.
const PREFIXES = 500;         // rows for one word
function score(entry, q) {
  const scored = new Map(); // idx -> { score, matchType }
  const bump = (idx, points, matchType) => {
    const prev = scored.get(idx);
    if (!prev || points > prev.score) scored.set(idx, { score: points, matchType });
  };
  const { rows } = entry;
  const qTrim = q.trim();
  if (!qTrim) return scored;
  const qLc = qTrim.toLowerCase();
  const tokens = tokenize(qTrim);

  // 1) Exact match on full lowercased name.
  for (let i = 0; i < rows.length; i++) if (rows[i].name_lc === qLc) bump(i, 100, 'exact');

  // 2) Prefix hits, word by word: a word of the name begins with it. One letter alone finds nothing.
  for (const tok of tokens) {
    if (tok.length < 2) continue;
    const begins = new RegExp(`(?:^|[\\s\\-_/,])${tok}`);
    for (let i = 0, found = 0; i < rows.length && found < PREFIXES; i++) if (begins.test(rows[i].name_lc)) { bump(i, 90, 'prefix'); found += 1; }
  }

  // 3) Substring hits. Also single words, so that "cubbon park" finds a row
  //    whose name has them in another order.
  const long = tokens.filter((tok) => tok.length >= 3);
  for (let i = 0; i < rows.length; i++) {
    const nlc = rows[i].name_lc;
    if (nlc.includes(qLc) || long.some((tok) => nlc.includes(tok))) bump(i, 70, 'substring');
  }

  // 4) Trigram overlap: all rows that share one with the query, by Dice's
  //    measure, 2 * shared / (those of the query + those of the name).
  const bag = phraseTrigrams(qTrim), shared = new Map();
  for (const g of bag) {
    const [from, to] = entry.starts.get(code(g)) ?? [0, 0];
    for (let j = from; j < to; j++) { const i = entry.list[j]; shared.set(i, (shared.get(i) ?? 0) + 1); }
  }
  for (const [i, n] of shared) bump(i, Math.round(60 * ((2 * n) / (bag.size + entry.sizes[i]))), 'trigram');
  return scored;
}

// Kind → prominence weight for the final ranker. Suburbs, hospitals,
// universities and malls are "landmark-tier" and stay at 1.0 — they're
// what a user typically means when the query matches both a suburb and
// a nearby building of the same name (e.g. "Andheri" the suburb vs
// "Andheri Apartments"). Generic buildings, small offices, schools and
// libraries are still returned but scored 25 % lower so they don't
// crowd out the tier-1 hits when both match.
//
// Any kind not in this map defaults to 1.0 (fail-open) — safer than
// silently zero-weighting an unfamiliar tag that Overpass might send.
const KIND_WEIGHT = {
  // top tier — administrative + iconic named places
  suburb: 1.0, neighbourhood: 1.0, quarter: 1.0, square: 1.0,
  town: 1.0, village: 1.0, hamlet: 1.0, city_block: 1.0, locality: 1.0,
  landmark: 1.0, museum: 1.0, gallery: 1.0,
  hospital: 1.0, university: 1.0, mall: 1.0,
  airport: 1.0, heliport: 1.0, train_station: 1.0,
  castle: 1.0, monument: 1.0, ruins: 1.0, place_of_worship: 1.0, manor: 1.0,
  stadium: 1.0, park: 1.0, zoo: 1.0, theme_park: 1.0, aquarium: 1.0,
  observatory: 1.0, lighthouse: 1.0, viewpoint: 1.0,
  // mid tier — commonly searched, still prominent
  bus_station: 0.9, tram_stop: 0.9, metro: 0.9, ferry_terminal: 0.9,
  hotel: 0.9, marina: 0.9, marketplace: 0.9,
  fuel: 0.85, charging_station: 0.85,
  townhall: 0.9, embassy: 0.9, courthouse: 0.9, community_centre: 0.85,
  arts_centre: 0.85, theatre: 0.85, cinema: 0.85,
  beach: 0.9, historic: 0.85, tower: 0.85, bridge: 0.9, windmill: 0.85,
  // background — searchable but not "loud" against a same-name suburb
  building: 0.75, office: 0.75, school: 0.75, kindergarten: 0.7,
  library: 0.75, casino: 0.75, nightclub: 0.75, venue: 0.75,
  restaurant: 0.7, cafe: 0.65, fast_food: 0.6, bar: 0.7,
  food_court: 0.7, ice_cream: 0.55,
  bank: 0.7, atm: 0.5,
  pharmacy: 0.7, veterinary: 0.65,
  supermarket: 0.7, grocery: 0.55, clothing: 0.55, electronics: 0.55,
  bookshop: 0.6, alcohol: 0.6, sports_shop: 0.55, hardware: 0.55,
  auto_shop: 0.55, beauty: 0.5, shop: 0.5,
  gym: 0.65, spa: 0.6, pool: 0.65, sports_centre: 0.7, ice_rink: 0.7,
  golf: 0.75, playground: 0.6, leisure: 0.55, entertainment: 0.6,
  police: 0.75, fire_station: 0.75, post_office: 0.7,
  parking: 0.5, taxi: 0.55, transport_service: 0.55,
  camp_site: 0.75, coworking: 0.7, artwork: 0.7,
  information: 0.55, fountain: 0.5, clock: 0.4,
  childcare: 0.6, social_facility: 0.6, shelter: 0.6,
};

function weightForKind(k) {
  return KIND_WEIGHT[k] != null ? KIND_WEIGHT[k] : 1.0;
}

const isOneOf = (kinds, row) => !kinds || kinds.has(String(row.kind || '').toLowerCase());
/** The matches, best first. The kinds are looked at last, so that they still shape the order. */
const ranked = (entry, q, kinds) => [...score(entry, q)]
  .map(([idx, meta]) => ({ p: entry.rows[idx], meta, weighted: meta.score * weightForKind(entry.rows[idx].kind) }))
  .filter(({ p }) => isOneOf(kinds, p))
  .sort((a, b) => b.weighted - a.weighted);

// ── Searching ──────────────────────────────────────────────────────
// Cities above this row count aren't put in order just to show their
// first rows: SQL gives those.
const HEAVY = 20000;

/** `total`: how many places the city has. */
export function search(slug, { q, limit, kinds, total }) {
  const kindSet = kinds && new Set(kinds);
  if (!q) {
    let rows;
    if (total < HEAVY) rows = indexOf(slug).rows.filter((r) => isOneOf(kindSet, r)).slice(0, limit);
    // SEARCH city_places USING INDEX idx_city_places_slug_kind_name (city_slug=? AND kind=?)
    else if (kinds) rows = readonly().prepare(`SELECT name, kind, lat, lng FROM city_places WHERE city_slug = ? AND kind IN (${kinds.map(() => '?').join(',')}) ORDER BY id LIMIT ?`).all(slug, ...kinds, limit);
    else rows = sql('SELECT name, kind, lat, lng FROM city_places WHERE city_slug = ? ORDER BY id LIMIT ?').all(slug, limit);
    return asAnswer({ items: rows.map((r) => ({ name: r.name, kind: r.kind, lat: r.lat, lng: r.lng })), total_count: total });
  }
  const all = ranked(indexOf(slug), q, kindSet);
  return asAnswer({
    items: all.slice(0, limit).map(({ p, meta, weighted }) => ({ name: p.name, kind: p.kind, lat: p.lat, lng: p.lng, score: Math.round(weighted), matchType: meta.matchType })),
    total_count: all.length,
  });
}

/** `cities`: [slug, name] of each, in the order of the catalog. The best of every city, then the best of those. */
export function searchAll(cities, { q, limit, kinds }) {
  const kindSet = kinds && new Set(kinds), best = [];
  let total = 0;
  for (const [slug, name] of cities) {
    const entry = indexOf(slug);
    if (!entry.rows.length) { indexes.delete(slug); continue; }
    const all = ranked(entry, q, kindSet);
    total += all.length;
    for (const { p, meta, weighted } of all.slice(0, limit)) best.push({ name: p.name, kind: p.kind, lat: p.lat, lng: p.lng, city_slug: slug, city_name: name, score: Math.round(weighted), matchType: meta.matchType });
  }
  best.sort((a, b) => b.score - a.score);
  return asAnswer({ items: best.slice(0, limit), total_count: total });
}

// ── Label bundle for the on-canvas overlay ────────────────────────
// Tiered kind allow-list per zoom bucket. Top-tier always renders,
// mid-tier turns on at zoom ≥ 3, bottom-tier at zoom ≥ 6. Matches the
// LOD ladder the FE uses to hide labels at low canvas scales.
const LABEL_KIND_TOP = new Set([
  'landmark', 'mall', 'hospital', 'university', 'airport', 'heliport',
  'train_station', 'stadium', 'museum', 'castle', 'monument',
  'place_of_worship', 'observatory', 'lighthouse',
  'suburb', 'neighbourhood', 'quarter', 'town',
]);
const LABEL_KIND_MID = new Set([
  'hotel', 'park', 'office', 'bus_station', 'theatre', 'arts_centre',
  'marketplace', 'zoo', 'theme_park', 'aquarium', 'gallery',
  'courthouse', 'townhall', 'embassy', 'ferry_terminal', 'metro',
  'tram_stop', 'community_centre', 'cinema', 'library', 'school',
]);
const LABEL_KIND_BOTTOM = new Set([
  'restaurant', 'cafe', 'bar', 'bank', 'shop', 'supermarket',
  'pharmacy', 'building', 'gym', 'spa', 'fuel', 'fast_food',
  'nightclub', 'post_office', 'clothing', 'electronics',
]);

/** The places within `bounds` that the scale has room for, the most important first. */
export function labels(slug, { bounds, zoom, limit }) {
  // SEARCH city_places USING INDEX idx_city_places_lat_lng. A tile of Mumbai has 2 to 5 thousand rows.
  const rows = sql('SELECT name, kind, lat, lng FROM city_places WHERE city_slug = ? AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?')
    .all(slug, bounds.south, bounds.north, bounds.west, bounds.east);

  // Tier gate. LABEL_KIND_TOP is always in. Mid/bottom flip on with
  // the canvas scale, matching the FE LOD ladder so the BE and FE
  // agree on "what belongs on the map right now".
  const useMid    = zoom >= 3;
  const useBottom = zoom >= 6;

  // Center of the viewport for the distance-from-center rank tie-break.
  // Cheap Euclidean over lat/lng is fine at metro-tile scale — the
  // pole distortion is negligible over ~10 km.
  const cLat = (bounds.south + bounds.north) / 2;
  const cLng = (bounds.west  + bounds.east)  / 2;

  // Score = weight − 0.15 * normDist. Weight dominates (top-tier
  // always beats mid-tier), distance only breaks ties inside a tier.
  // Normalised so the max distance-from-center is 1.0.
  const diagLat = Math.max(1e-6, (bounds.north - bounds.south) / 2);
  const diagLng = Math.max(1e-6, (bounds.east  - bounds.west)  / 2);

  const scored = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const kind = String(r.kind || '').toLowerCase();
    // Tier gate — skip anything the current zoom shouldn't show.
    if (LABEL_KIND_TOP.has(kind)) {
      // always in
    } else if (LABEL_KIND_MID.has(kind)) {
      if (!useMid) continue;
    } else if (LABEL_KIND_BOTTOM.has(kind)) {
      if (!useBottom) continue;
    } else {
      // Unknown / low-tier kind — only surface at max zoom.
      if (!useBottom) continue;
    }
    const w = weightForKind(kind);
    const dLat = (r.lat - cLat) / diagLat;
    const dLng = (r.lng - cLng) / diagLng;
    const dist = Math.min(1, Math.sqrt(dLat * dLat + dLng * dLng));
    const score = w - 0.15 * dist;
    scored.push({ name: r.name, kind, lat: r.lat, lng: r.lng, weight: w, score });
  }

  scored.sort((a, b) => b.score - a.score);
  const items = scored.slice(0, limit).map((r) => ({
    name: r.name, kind: r.kind, lat: r.lat, lng: r.lng, weight: r.weight,
  }));

  return asAnswer({ items, total_count: scored.length });
}
