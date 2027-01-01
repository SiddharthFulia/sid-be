// What Overpass sends, tens of megabytes for a large city, becomes a road graph or a list of places and is written down.
// All of that in a thread (threads.js): reading such an answer alone takes a second.

import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';
import Database from 'better-sqlite3';

let db = null;
const open = () => {
  if (db) return db;
  db = new Database(path.join(process.cwd(), 'data', 'sid.db'), { fileMustExist: true });
  db.pragma('synchronous = NORMAL');
  db.pragma('wal_autocheckpoint = 0');       // services/database/write.js does that
  return db;
};
export const end = () => db?.close();

/** Throws when it was cut off on the way: then another mirror is asked. */
function read(bytes) {
  const text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString();
  let json;
  try { json = JSON.parse(text); } catch (e) { throw new Error(`truncated JSON at ${text.length} bytes (${e.message.slice(0, 80)})`); }
  if (!json || !Array.isArray(json.elements)) throw new Error('unexpected shape (no elements[])');
  return json;
}

// Parse Overpass response into a compact {nodes, edges} shape suitable
// for storing as JSON. Nodes: [id, lat, lng] triplets. Edges: [from,
// to, weightMeters] triplets — oneway=yes ways emit a single directed
// edge; everything else emits both directions.
//
// We use haversine on the server so the FE doesn't need to recompute
// edge weights on load. Rounding to 1 m keeps the JSON smaller.
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const la1 = toRad(lat1), la2 = toRad(lat2);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function parseOverpass(json) {
  const nodePos = new Map();       // id -> {lat, lng}
  const nodes = [];
  const edges = [];

  for (const el of json.elements || []) {
    if (el.type === 'node') {
      nodePos.set(el.id, { lat: el.lat, lng: el.lon });
    }
  }
  for (const [id, n] of nodePos) {
    nodes.push([id, n.lat, n.lng]);
  }
  for (const el of json.elements || []) {
    if (el.type !== 'way' || !Array.isArray(el.nodes)) continue;
    const t = el.tags || {};
    const oneway = t.oneway === 'yes' || t.oneway === 'true' || t.oneway === '1';
    for (let i = 0; i < el.nodes.length - 1; i++) {
      const a = el.nodes[i], b = el.nodes[i + 1];
      const na = nodePos.get(a), nb = nodePos.get(b);
      if (!na || !nb) continue;
      const w = Math.round(haversine(na.lat, na.lng, nb.lat, nb.lng));
      edges.push([a, b, w]);
      if (!oneway) edges.push([b, a, w]);
    }
  }
  return { nodes, edges };
}

// Map an OSM tag bag to our normalised `kind` enum. The order matters —
// a hospital that's also tagged `building=hospital` should surface as
// `hospital` (the more specific label), not `building`. Callers of this
// helper only get a kind back if the row actually deserves one; nameless
// or featureless elements return null and are skipped upstream.
//
// Enum values the FE knows about (Pathfinding.jsx KIND_ICON):
//   suburb, neighbourhood, quarter, square, town, village   (place=*)
//   landmark                                                 (tourism=attraction)
//   hospital, school, university, mall, office, library,
//   theatre, cinema, building                                (widened Sep 2026)
function kindForTags(t) {
  if (!t) return null;
  // 1) `place=*` — highest-level administrative label wins over any
  //    building tag if both are present (rare but happens with landmark
  //    suburb centroids).
  if (t.place && /^(suburb|neighbourhood|quarter|square|town|village)$/.test(t.place)) {
    return t.place;
  }
  // 2) Tourist attractions — well-known landmarks that aren't buildings.
  if (t.tourism === 'attraction') return 'landmark';
  // 3) Function-tagged specific buildings — hospitals, schools, malls…
  //    Grouped: college → school (same emoji), clinic → hospital.
  if (t.amenity) {
    switch (t.amenity) {
      case 'hospital':
      case 'clinic':
      case 'doctors':
      case 'dentist':       return 'hospital';
      case 'pharmacy':      return 'pharmacy';
      case 'veterinary':    return 'veterinary';
      case 'school':
      case 'college':       return 'school';
      case 'university':    return 'university';
      case 'kindergarten':  return 'kindergarten';
      case 'library':       return 'library';
      case 'theatre':
      case 'cinema':        return t.amenity;
      case 'arts_centre':
      case 'studio':        return 'arts_centre';
      case 'police':
      case 'fire_station':
      case 'marketplace':
      case 'post_office':
      case 'courthouse':
      case 'townhall':
      case 'embassy':
      case 'community_centre': return t.amenity;
      // Fuel + transport
      case 'fuel':          return 'fuel';
      case 'charging_station': return 'charging_station';
      case 'bus_station':   return 'bus_station';
      case 'taxi':          return 'taxi';
      case 'parking':       return 'parking';
      case 'ferry_terminal': return 'ferry_terminal';
      case 'car_rental':
      case 'car_wash':
      case 'motorcycle_rental':
      case 'bicycle_rental': return 'transport_service';
      // Food & drink
      case 'restaurant':    return 'restaurant';
      case 'cafe':          return 'cafe';
      case 'fast_food':     return 'fast_food';
      case 'bar':
      case 'pub':
      case 'biergarten':    return 'bar';
      case 'food_court':    return 'food_court';
      case 'ice_cream':     return 'ice_cream';
      // Finance
      case 'bank':          return 'bank';
      case 'atm':           return 'atm';
      case 'bureau_de_change': return 'bank';
      // Hospitality + leisure
      case 'hotel':         return 'hotel';
      case 'nightclub':     return 'nightclub';
      case 'casino':        return 'casino';
      case 'place_of_worship': return 'place_of_worship';
      case 'gym':
      case 'fitness_centre': return 'gym';
      case 'spa':           return 'spa';
      // Working spaces
      case 'coworking_space':
      case 'internet_cafe': return 'coworking';
      case 'conference_centre':
      case 'events_venue':  return 'venue';
      default:              break;
    }
  }
  if (t.tourism) {
    switch (t.tourism) {
      case 'attraction':    return 'landmark';
      case 'museum':        return 'museum';
      case 'gallery':       return 'gallery';
      case 'hotel':
      case 'hostel':
      case 'guest_house':
      case 'motel':
      case 'apartment':     return 'hotel';
      case 'camp_site':     return 'camp_site';
      case 'viewpoint':     return 'viewpoint';
      case 'zoo':           return 'zoo';
      case 'theme_park':    return 'theme_park';
      case 'aquarium':      return 'aquarium';
      case 'artwork':       return 'artwork';
      case 'information':   return 'information';
      case 'picnic_site':   return 'park';
      default:              break;
    }
  }
  if (t.shop) {
    switch (t.shop) {
      case 'mall':          return 'mall';
      case 'supermarket':
      case 'convenience':
      case 'department_store': return 'supermarket';
      case 'clothes':
      case 'shoes':
      case 'jewelry':
      case 'watches':       return 'clothing';
      case 'electronics':
      case 'mobile_phone':
      case 'computer':      return 'electronics';
      case 'bakery':
      case 'butcher':
      case 'greengrocer':
      case 'deli':          return 'grocery';
      case 'alcohol':
      case 'wine':          return 'alcohol';
      case 'bookshop':
      case 'books':         return 'bookshop';
      case 'sports':        return 'sports_shop';
      case 'furniture':
      case 'hardware':      return 'hardware';
      case 'car':
      case 'car_parts':
      case 'bicycle':       return 'auto_shop';
      case 'beauty':
      case 'hairdresser':
      case 'optician':      return 'beauty';
      default:              return 'shop';
    }
  }
  if (t.office)          return 'office';
  if (t.leisure) {
    switch (t.leisure) {
      case 'park':
      case 'garden':
      case 'nature_reserve': return 'park';
      case 'playground':    return 'playground';
      case 'stadium':       return 'stadium';
      case 'sports_centre':
      case 'fitness_centre': return 'sports_centre';
      case 'swimming_pool':
      case 'water_park':    return 'pool';
      case 'marina':        return 'marina';
      case 'golf_course':   return 'golf';
      case 'ice_rink':      return 'ice_rink';
      case 'beach_resort':  return 'beach';
      case 'amusement_arcade':
      case 'bowling_alley':
      case 'escape_game':
      case 'dance':         return 'entertainment';
      default:              return 'leisure';
    }
  }
  if (t.historic) {
    switch (t.historic) {
      case 'castle':
      case 'fort':
      case 'city_gate':     return 'castle';
      case 'monument':
      case 'memorial':
      case 'tomb':          return 'monument';
      case 'ruins':
      case 'archaeological_site': return 'ruins';
      case 'church':
      case 'cathedral':
      case 'temple':
      case 'mosque':
      case 'wayside_shrine':
      case 'wayside_cross': return 'place_of_worship';
      case 'manor':         return 'manor';
      default:              return 'historic';
    }
  }
  if (t.aeroway) {
    switch (t.aeroway) {
      case 'aerodrome':
      case 'terminal':      return 'airport';
      case 'heliport':      return 'heliport';
      default:              break;
    }
  }
  if (t.railway) {
    switch (t.railway) {
      case 'station':
      case 'halt':          return 'train_station';
      case 'tram_stop':     return 'tram_stop';
      case 'subway_entrance': return 'metro';
      default:              break;
    }
  }
  if (t.man_made) {
    switch (t.man_made) {
      case 'lighthouse':    return 'lighthouse';
      case 'tower':
      case 'water_tower':   return 'tower';
      case 'bridge':        return 'bridge';
      case 'windmill':      return 'windmill';
      case 'observatory':
      case 'telescope':     return 'observatory';
      default:              break;
    }
  }
  // 4) Generic named buildings — apartments, offices, tech parks that
  //    have a name but no more-specific function tag.
  if (t.building) return 'building';
  return null;
}

// Extract [{name, kind, lat, lng}] from Overpass places JSON. Handles
// both nodes (single point) and ways (polygon → centroid from member
// nodes in the same payload). Ways emitted by Overpass include a
// `nodes` array of node IDs; the corresponding node elements are in
// the same response thanks to the `(._;>;)` recurse-down in the QL.
//
// De-dupe key is (name_lc, coarse_lat, coarse_lng) — 3 decimal places
// ≈ 110 m grid. Prevents a hospital tagged as both a node (entrance
// pin) and a way (footprint polygon) from inserting twice, and also
// prevents suburb boundaries tagged under two admin levels from
// double-inserting.
function parsePlaces(json) {
  const elements = json.elements || [];

  // Pass 1: index every node's coords so we can centroid ways later.
  // Not all nodes here are named place candidates — many are just
  // structural nodes of a building polygon (no tags of their own).
  const nodePos = new Map(); // id -> {lat, lng}
  for (const el of elements) {
    if (el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number') {
      nodePos.set(el.id, { lat: el.lat, lng: el.lon });
    }
  }

  const out = [];
  const seen = new Set();

  const push = (name, kind, lat, lng) => {
    if (!name || !kind) return;
    if (typeof lat !== 'number' || typeof lng !== 'number') return;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const key = `${name.toLowerCase()}|${lat.toFixed(3)}|${lng.toFixed(3)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ name, kind, lat, lng });
  };

  // Pass 2: named nodes.
  for (const el of elements) {
    if (el.type !== 'node') continue;
    const t = el.tags || {};
    const name = t.name || t['name:en'];
    if (!name) continue;
    const kind = kindForTags(t);
    if (!kind) continue;
    push(name, kind, el.lat, el.lon);
  }

  // Pass 3: named ways — centroid = arithmetic mean of member node
  // coords. Fine for search / marker placement at this zoom level
  // (a mall footprint is at most ~300 m across; the centre-of-mass
  // approximation is well within the 110 m de-dupe grid). We skip
  // ways whose member nodes weren't included in the payload — that
  // shouldn't happen with the `(._;>;)` recurse but is defensive.
  for (const el of elements) {
    if (el.type !== 'way' || !Array.isArray(el.nodes) || el.nodes.length === 0) continue;
    const t = el.tags || {};
    const name = t.name || t['name:en'];
    if (!name) continue;
    const kind = kindForTags(t);
    if (!kind) continue;

    let sumLat = 0, sumLng = 0, count = 0;
    for (const nid of el.nodes) {
      const p = nodePos.get(nid);
      if (!p) continue;
      sumLat += p.lat;
      sumLng += p.lng;
      count++;
    }
    if (count === 0) continue;
    push(name, kind, sumLat / count, sumLng / count);
  }

  return out;
}

// ── Writing it down ────────────────────────────────────────────────
// UPSERT keyed on slug. `created_at` is preserved on conflict — only
// the first write for a slug sets it. `updated_at` is set every write.
// `state` also updates every write so a catalog rename lands in the DB.
const GRAPH = `
  INSERT INTO city_graphs (slug, name, state, bbox, center_lat, center_lng, graph,
                           node_count, edge_count, fetched_at, bytes,
                           created_at, updated_at)
  VALUES (@slug, @name, @state, @bbox, @center_lat, @center_lng, @graph,
          @node_count, @edge_count, @now, @bytes, @now, @now)
  ON CONFLICT(slug) DO UPDATE SET
    name       = excluded.name,
    state      = excluded.state,
    bbox       = excluded.bbox,
    center_lat = excluded.center_lat,
    center_lng = excluded.center_lng,
    graph      = excluded.graph,
    node_count = excluded.node_count,
    edge_count = excluded.edge_count,
    fetched_at = excluded.fetched_at,
    bytes      = excluded.bytes,
    updated_at = excluded.updated_at,
    created_at = COALESCE(NULLIF(created_at, 0), excluded.created_at)
`;
export function keepGraph(spec, answer) {
  const graph = parseOverpass(read(answer)), blob = gzipSync(JSON.stringify(graph)), about = { node_count: graph.nodes.length, edge_count: graph.edges.length, bytes: blob.length };
  open().prepare(GRAPH).run({ slug: spec.slug, name: spec.name, state: spec.state || null, bbox: spec.bbox, center_lat: spec.center.lat, center_lng: spec.center.lng, graph: blob, now: Date.now(), ...about });
  return about;
}

export const readPlaces = (answer) => parsePlaces(read(answer));

const AT_ONCE = 250;          // rows. While these are written nobody else can write, so they are few, with a pause after them
const GAP = 5;                // ms
/** `force`: the old ones go. The new ones come first, so that there is no moment without places. */
export async function keepPlaces(slug, answer, force) {
  const places = readPlaces(answer), d = open(), now = Date.now();
  const last = d.prepare('SELECT COALESCE(MAX(id), 0) FROM city_places').pluck().get();
  const add = d.prepare('INSERT INTO city_places (city_slug, name, name_lc, kind, lat, lng, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const some = d.transaction((rows) => { for (const p of rows) add.run(slug, p.name, p.name.toLowerCase(), p.kind, p.lat, p.lng, now, now); });
  for (let i = 0; i < places.length; i += AT_ONCE) { some.immediate(places.slice(i, i + AT_ONCE)); await pause(GAP); }
  const drop = d.prepare(`DELETE FROM city_places WHERE id IN (SELECT id FROM city_places WHERE city_slug = ? AND id <= ? LIMIT ${AT_ONCE})`);
  while (force && drop.run(slug, last).changes) await pause(GAP);
  return places.length;
}
