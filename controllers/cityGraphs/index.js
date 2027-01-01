// City road-graph cache. Shared SQLite store so a graph is fetched from
// Overpass exactly once per city and then served to every visitor from
// local disk (gzipped, ~1-3 MB compressed for ~10-20k node metro cores).
//
// Why server-side SQLite (and not FE IndexedDB / server RAM):
//   • IndexedDB is per-browser — cold start on every new device
//   • Server RAM is per-restart — PM2 reload = re-fetch = Overpass abuse
//   • SQLite BLOB is O(1) lookup, gzip'd row, survives restarts, one file
//     backup covers every city, and one process owns the rate limit
//
// Endpoints:
//   GET  /api/city-graphs                — public, metadata only (no payload)
//   GET  /api/city-graphs/:slug          — public, returns {nodes, edges}
//                                          (fetches from Overpass if missing;
//                                          also silently refreshes if the row
//                                          is > 30 days old — see AUTO_REFRESH_MS)
//   GET  /api/city-graphs/:slug/places   — public, fuzzy search for area names
//                                          (prefix + trigram + substring, lazy
//                                          per city). Returns {name, kind,
//                                          lat, lng, score, matchType}.
//   GET  /api/city-graphs/places         — public, cross-city fuzzy search
//                                          (fallback for the "search all"
//                                          mode). Adds city_slug/city_name.
//   POST /api/city-graphs/:slug/refresh  — vault-gated, forces re-fetch
//
// A road graph is megabytes, and a city has up to 40,000 places. So nothing
// here reads, searches or unpacks them: two threads do (services/cityGraphs).
//
// Overpass rate-limit is polite:
//   • one hit per city per 30 days from the public GET path (auto-refresh)
//   • the refresh endpoint bypasses this check but requires vault

import { createHash } from 'node:crypto';
import { success, error } from '../../helpers/res_helper.js';
import { sendBytes } from '../../helpers/asBytes.js';
import { atMost } from '../../helpers/atMost.js';
import { gone } from '../../helpers/side.js';
import { once, shared } from '../../helpers/together.js';
import logger from '../../helpers/logger.js';
import { db } from '../../services/aiVideo/db.js';
import { cities, keeping } from '../../services/cityGraphs/threads.js';

// ── Schema ─────────────────────────────────────────────────────────
// Kept next to the controller — every domain in this codebase declares
// its own CREATE TABLE IF NOT EXISTS at module load, matching the
// aiVideo/db.js house style. Slug is the PK.
db.exec(`
  CREATE TABLE IF NOT EXISTS city_graphs (
    slug        TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    bbox        TEXT NOT NULL,        -- 'south,west,north,east'
    center_lat  REAL NOT NULL,
    center_lng  REAL NOT NULL,
    graph       BLOB NOT NULL,        -- gzipped JSON {nodes, edges}
    node_count  INTEGER NOT NULL,
    edge_count  INTEGER NOT NULL,
    fetched_at  INTEGER NOT NULL,     -- unix ms
    bytes       INTEGER NOT NULL      -- gzipped size
  );
`);

// ── Migrations — additive columns for created_at / updated_at ────
// Idempotent — SQLite doesn't have IF NOT EXISTS on ALTER TABLE, so we
// probe the pragma first. `bytes` was in the original create; the two
// timestamps are new.
function ensureColumn(table, column, ddl) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.find((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  }
}
ensureColumn('city_graphs', 'created_at', 'INTEGER');
ensureColumn('city_graphs', 'updated_at', 'INTEGER');
// `state` is the FE picker's grouping key ("Karnataka", "Maharashtra"…).
// Sourced from CITY_CATALOG at write time so `WHERE state = ?` filters
// hit an index instead of scanning every row and JOIN'ing to the catalog.
ensureColumn('city_graphs', 'state', 'TEXT');

// Backfill so rows written before the migration land in a valid state. On a full disk it
// waits for the next start: the site has to come up all the same.
try {
  db.exec(`
    UPDATE city_graphs SET created_at = fetched_at WHERE created_at IS NULL;
    UPDATE city_graphs SET updated_at = fetched_at WHERE updated_at IS NULL;
  `);
} catch (err) { logger.warn(`[city-graphs] the times of old rows stay empty for now: ${err.message}`); }

// ── Places table + index ───────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS city_places (
    id          INTEGER PRIMARY KEY,
    city_slug   TEXT NOT NULL,
    name        TEXT NOT NULL,
    name_lc     TEXT NOT NULL,
    kind        TEXT,
    lat         REAL NOT NULL,
    lng         REAL NOT NULL,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_city_places_slug_name ON city_places(city_slug, name_lc);
`);

// ── Auxiliary indexes ──────────────────────────────────────────────
// Idempotent (IF NOT EXISTS). Added to support the monthly re-fetch cron
// and admin dashboards:
//   • updated_at / fetched_at on city_graphs — "which cities are stalest?"
//     range scans for the admin table + the cron's freshness report.
//   • kind on city_places — cheap filter for the FE map overlay when we
//     want to show only landmarks vs suburbs.
//   • (lat, lng) on city_places — enables spatial bbox queries without a
//     full table scan when we later render clusters.
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_city_graphs_updated_at ON city_graphs(updated_at);
  CREATE INDEX IF NOT EXISTS idx_city_graphs_fetched_at ON city_graphs(fetched_at);
  CREATE INDEX IF NOT EXISTS idx_city_places_kind      ON city_places(kind);
  CREATE INDEX IF NOT EXISTS idx_city_places_lat_lng   ON city_places(lat, lng);
  -- Bare column index — complements the composite (city_slug, name_lc)
  -- above and speeds the cross-city fuzzy search (no city_slug filter,
  -- but we still need name_lc lookups to short-circuit the scan).
  CREATE INDEX IF NOT EXISTS idx_city_places_name_lc   ON city_places(name_lc);
  -- Composite for map-overlay filters like WHERE city_slug=? AND kind=?
  -- (or kind IN (?,?,…)). Direct index seek per row family.
  CREATE INDEX IF NOT EXISTS idx_city_places_slug_kind      ON city_places(city_slug, kind);
  -- Covering index for filtered fuzzy prefix search — city_slug + kind +
  -- name_lc together lets SQLite range-scan just the "restaurants in
  -- Mumbai starting with 'ta'" band without touching the heap.
  CREATE INDEX IF NOT EXISTS idx_city_places_slug_kind_name ON city_places(city_slug, kind, name_lc);
  -- Enables /api/city-graphs?state=Karnataka in O(log n) — otherwise
  -- SQLite full-scans city_graphs on every metadata list request.
  CREATE INDEX IF NOT EXISTS idx_city_graphs_state ON city_graphs(state);
`);

// Backfill state from the catalog for pre-migration rows so the new
// idx_city_graphs_state index has real values to seek on. Idempotent —
// only touches rows where state is NULL. Runs once on first boot after
// the migration; a no-op every subsequent boot.
{
  const stmtBackfillState = db.prepare(`UPDATE city_graphs SET state = ? WHERE slug = ? AND state IS NULL`);
  const stmtNeedsBackfill = db.prepare(`SELECT 1 FROM city_graphs WHERE state IS NULL LIMIT 1`);
  if (stmtNeedsBackfill.get()) {
    // Deferred to after CITY_CATALOG is defined — see bottom of module init.
    // We stash a marker and finalise below once CATALOG_BY_SLUG exists.
    globalThis.__cityGraphsBackfillState = { stmtBackfillState };
  }
}

// ── Seed catalogue ─────────────────────────────────────────────────
// The all-India catalogue — 160+ cities across every state + all UTs.
// Each entry surfaces from the metadata list endpoint even before the
// row is populated, so the FE can render the picker with disabled
// states for "not fetched yet" cities.
//
// bbox width heuristic:
//   • ~0.25° - 0.30° for tier-1 metros (Mumbai, Delhi, Bangalore …)
//   • ~0.15° - 0.20° for tier-2 state capitals (Bhopal, Jaipur …)
//   • ~0.10° - 0.15° for tier-3 cities (Gaya, Purnia, Kota, Jamshedpur …)
//   • ~0.08° - 0.10° for small towns / hill stations (Manali, Nainital,
//     Mount Abu, Rishikesh, Puri, Panaji, Kohima, Kavaratti …)
// Smaller bboxes keep Overpass responses light for cities that don't
// need a big canvas footprint anyway. Small island / hill towns
// (Kavaratti, Port Blair, Leh) use ~0.08° square boxes — the road
// network is sparse and a big bbox would just harvest empty ocean /
// mountain squares.
//
// `state` field groups entries in the FE picker. Union Territories that
// have their own capital-scale city are called out under `Chandigarh`,
// `Puducherry`, `J&K`, `Ladakh`, `Andaman & Nicobar`, `Lakshadweep`,
// `Dadra & Nagar Haveli & Daman & Diu`. Delhi is its own UT-state entry.
export const CITY_CATALOG = [
  // ── Andhra Pradesh ──
  { slug: 'anantapur',     name: 'Anantapur',            state: 'Andhra Pradesh',    bbox: '14.62,77.55,14.75,77.70', center: { lat: 14.6819, lng: 77.6006 } },
  { slug: 'guntur',        name: 'Guntur',               state: 'Andhra Pradesh',    bbox: '16.25,80.35,16.40,80.55', center: { lat: 16.3067, lng: 80.4365 } },
  { slug: 'kakinada',      name: 'Kakinada',             state: 'Andhra Pradesh',    bbox: '16.90,82.15,17.05,82.30', center: { lat: 16.9891, lng: 82.2475 } },
  { slug: 'kurnool',       name: 'Kurnool',              state: 'Andhra Pradesh',    bbox: '15.75,77.95,15.90,78.10', center: { lat: 15.8281, lng: 78.0373 } },
  { slug: 'nellore',       name: 'Nellore',              state: 'Andhra Pradesh',    bbox: '14.40,79.90,14.55,80.05', center: { lat: 14.4426, lng: 79.9865 } },
  { slug: 'rajahmundry',   name: 'Rajahmundry',          state: 'Andhra Pradesh',    bbox: '16.95,81.70,17.10,81.85', center: { lat: 17.0005, lng: 81.8040 } },
  { slug: 'tirupati',      name: 'Tirupati',             state: 'Andhra Pradesh',    bbox: '13.55,79.35,13.70,79.50', center: { lat: 13.6288, lng: 79.4192 } },
  { slug: 'vijayawada',    name: 'Vijayawada',           state: 'Andhra Pradesh',    bbox: '16.45,80.55,16.60,80.75', center: { lat: 16.5062, lng: 80.6480 } },
  { slug: 'visakhapatnam', name: 'Visakhapatnam',        state: 'Andhra Pradesh',    bbox: '17.65,83.15,17.80,83.35', center: { lat: 17.6868, lng: 83.2185 } },
  // ── Arunachal Pradesh ──
  { slug: 'itanagar',      name: 'Itanagar',             state: 'Arunachal Pradesh', bbox: '27.05,93.55,27.15,93.70', center: { lat: 27.1000, lng: 93.6167 } },
  // ── Assam ──
  { slug: 'dibrugarh',     name: 'Dibrugarh',            state: 'Assam',             bbox: '27.40,94.85,27.55,95.05', center: { lat: 27.4728, lng: 94.9120 } },
  { slug: 'guwahati',      name: 'Guwahati',             state: 'Assam',             bbox: '26.10,91.65,26.25,91.85', center: { lat: 26.1445, lng: 91.7362 } },
  { slug: 'jorhat',        name: 'Jorhat',               state: 'Assam',             bbox: '26.70,94.15,26.85,94.30', center: { lat: 26.7509, lng: 94.2037 } },
  { slug: 'silchar',       name: 'Silchar',              state: 'Assam',             bbox: '24.75,92.75,24.90,92.90', center: { lat: 24.8333, lng: 92.7789 } },
  { slug: 'tezpur',        name: 'Tezpur',               state: 'Assam',             bbox: '26.55,92.70,26.70,92.85', center: { lat: 26.6335, lng: 92.7935 } },
  // ── Bihar ──
  { slug: 'bhagalpur',     name: 'Bhagalpur',            state: 'Bihar',             bbox: '25.20,86.90,25.35,87.05', center: { lat: 25.2425, lng: 86.9842 } },
  { slug: 'darbhanga',     name: 'Darbhanga',            state: 'Bihar',             bbox: '26.10,85.85,26.25,86.00', center: { lat: 26.1542, lng: 85.8918 } },
  { slug: 'gaya',          name: 'Gaya',                 state: 'Bihar',             bbox: '24.75,84.95,24.85,85.10', center: { lat: 24.7955, lng: 85.0002 } },
  { slug: 'muzaffarpur',   name: 'Muzaffarpur',          state: 'Bihar',             bbox: '26.05,85.30,26.20,85.45', center: { lat: 26.1197, lng: 85.3910 } },
  { slug: 'patna',         name: 'Patna',                state: 'Bihar',             bbox: '25.55,85.05,25.70,85.25', center: { lat: 25.5941, lng: 85.1376 } },
  { slug: 'purnia',        name: 'Purnia',               state: 'Bihar',             bbox: '25.72,87.40,25.82,87.55', center: { lat: 25.7771, lng: 87.4753 } },
  // ── Chhattisgarh ──
  { slug: 'bhilai',        name: 'Bhilai',               state: 'Chhattisgarh',      bbox: '21.15,81.30,21.30,81.45', center: { lat: 21.2094, lng: 81.4285 } },
  { slug: 'bilaspur',      name: 'Bilaspur',             state: 'Chhattisgarh',      bbox: '22.02,82.05,22.15,82.20', center: { lat: 22.0797, lng: 82.1409 } },
  { slug: 'korba',         name: 'Korba',                state: 'Chhattisgarh',      bbox: '22.30,82.65,22.40,82.80', center: { lat: 22.3595, lng: 82.7501 } },
  { slug: 'raipur',        name: 'Raipur',               state: 'Chhattisgarh',      bbox: '21.15,81.55,21.30,81.75', center: { lat: 21.2514, lng: 81.6296 } },
  // ── Goa ──
  { slug: 'margao',        name: 'Margao',               state: 'Goa',               bbox: '15.22,73.90,15.32,74.00', center: { lat: 15.2832, lng: 73.9862 } },
  { slug: 'panaji',        name: 'Panaji',               state: 'Goa',               bbox: '15.45,73.75,15.55,73.90', center: { lat: 15.4909, lng: 73.8278 } },
  { slug: 'vasco-da-gama', name: 'Vasco da Gama',        state: 'Goa',               bbox: '15.35,73.75,15.45,73.85', center: { lat: 15.3981, lng: 73.8113 } },
  // ── Gujarat ──
  { slug: 'ahmedabad',     name: 'Ahmedabad',            state: 'Gujarat',           bbox: '22.95,72.45,23.15,72.70', center: { lat: 23.0225, lng: 72.5714 } },
  { slug: 'bhavnagar',     name: 'Bhavnagar',            state: 'Gujarat',           bbox: '21.72,72.05,21.85,72.25', center: { lat: 21.7645, lng: 72.1519 } },
  { slug: 'gandhinagar',   name: 'Gandhinagar',          state: 'Gujarat',           bbox: '23.15,72.55,23.30,72.75', center: { lat: 23.2156, lng: 72.6369 } },
  { slug: 'jamnagar',      name: 'Jamnagar',             state: 'Gujarat',           bbox: '22.40,70.00,22.55,70.20', center: { lat: 22.4707, lng: 70.0577 } },
  { slug: 'junagadh',      name: 'Junagadh',             state: 'Gujarat',           bbox: '21.45,70.40,21.60,70.55', center: { lat: 21.5222, lng: 70.4579 } },
  { slug: 'rajkot',        name: 'Rajkot',               state: 'Gujarat',           bbox: '22.20,70.70,22.35,70.90', center: { lat: 22.3039, lng: 70.8022 } },
  { slug: 'surat',         name: 'Surat',                state: 'Gujarat',           bbox: '21.10,72.75,21.25,72.90', center: { lat: 21.1702, lng: 72.8311 } },
  { slug: 'vadodara',      name: 'Vadodara',             state: 'Gujarat',           bbox: '22.25,73.10,22.40,73.30', center: { lat: 22.3072, lng: 73.1812 } },
  // ── Haryana ──
  { slug: 'faridabad',     name: 'Faridabad',            state: 'Haryana',           bbox: '28.35,77.20,28.50,77.40', center: { lat: 28.4089, lng: 77.3178 } },
  { slug: 'gurugram',      name: 'Gurugram',             state: 'Haryana',           bbox: '28.40,76.95,28.55,77.15', center: { lat: 28.4595, lng: 77.0266 } },
  { slug: 'hisar',         name: 'Hisar',                state: 'Haryana',           bbox: '29.10,75.65,29.25,75.85', center: { lat: 29.1492, lng: 75.7217 } },
  { slug: 'karnal',        name: 'Karnal',               state: 'Haryana',           bbox: '29.60,76.90,29.75,77.10', center: { lat: 29.6857, lng: 76.9905 } },
  { slug: 'panipat',       name: 'Panipat',              state: 'Haryana',           bbox: '29.30,76.85,29.45,77.05', center: { lat: 29.3909, lng: 76.9635 } },
  { slug: 'rohtak',        name: 'Rohtak',               state: 'Haryana',           bbox: '28.80,76.50,28.95,76.70', center: { lat: 28.8955, lng: 76.6066 } },
  { slug: 'sonipat',       name: 'Sonipat',              state: 'Haryana',           bbox: '28.90,77.00,29.05,77.20', center: { lat: 28.9931, lng: 77.0151 } },
  // ── Himachal Pradesh ──
  { slug: 'dharamshala',   name: 'Dharamshala',          state: 'Himachal Pradesh',  bbox: '32.18,76.30,32.26,76.40', center: { lat: 32.2190, lng: 76.3234 } },
  { slug: 'manali',        name: 'Manali',               state: 'Himachal Pradesh',  bbox: '32.20,77.15,32.28,77.25', center: { lat: 32.2432, lng: 77.1892 } },
  { slug: 'mandi',         name: 'Mandi',                state: 'Himachal Pradesh',  bbox: '31.65,76.85,31.75,76.99', center: { lat: 31.7080, lng: 76.9319 } },
  { slug: 'shimla',        name: 'Shimla',               state: 'Himachal Pradesh',  bbox: '31.05,77.10,31.15,77.25', center: { lat: 31.1048, lng: 77.1734 } },
  // ── Jharkhand ──
  { slug: 'bokaro',        name: 'Bokaro',               state: 'Jharkhand',         bbox: '23.60,86.05,23.75,86.25', center: { lat: 23.6693, lng: 86.1511 } },
  { slug: 'dhanbad',       name: 'Dhanbad',              state: 'Jharkhand',         bbox: '23.72,86.35,23.85,86.55', center: { lat: 23.7957, lng: 86.4304 } },
  { slug: 'jamshedpur',    name: 'Jamshedpur',           state: 'Jharkhand',         bbox: '22.72,86.10,22.85,86.30', center: { lat: 22.8046, lng: 86.2029 } },
  { slug: 'ranchi',        name: 'Ranchi',               state: 'Jharkhand',         bbox: '23.30,85.25,23.45,85.40', center: { lat: 23.3441, lng: 85.3096 } },
  // ── Karnataka ──
  { slug: 'bangalore',     name: 'Bangalore',            state: 'Karnataka',         bbox: '12.85,77.45,13.10,77.75', center: { lat: 12.9716, lng: 77.5946 } },
  { slug: 'belgaum',       name: 'Belgaum',              state: 'Karnataka',         bbox: '15.80,74.45,15.95,74.60', center: { lat: 15.8497, lng: 74.4977 } },
  { slug: 'davanagere',    name: 'Davanagere',           state: 'Karnataka',         bbox: '14.40,75.85,14.55,76.00', center: { lat: 14.4644, lng: 75.9218 } },
  { slug: 'hubli',         name: 'Hubli',                state: 'Karnataka',         bbox: '15.30,75.05,15.45,75.25', center: { lat: 15.3647, lng: 75.1240 } },
  { slug: 'mangalore',     name: 'Mangalore',            state: 'Karnataka',         bbox: '12.80,74.75,12.95,74.95', center: { lat: 12.9141, lng: 74.8560 } },
  { slug: 'mysore',        name: 'Mysore',               state: 'Karnataka',         bbox: '12.22,76.55,12.40,76.75', center: { lat: 12.2958, lng: 76.6394 } },
  { slug: 'udupi',         name: 'Udupi',                state: 'Karnataka',         bbox: '13.30,74.70,13.40,74.80', center: { lat: 13.3409, lng: 74.7421 } },
  // ── Kerala ──
  { slug: 'alappuzha',     name: 'Alappuzha',            state: 'Kerala',            bbox: '9.45,76.25,9.55,76.40',   center: { lat: 9.4981,  lng: 76.3388 } },
  { slug: 'kannur',        name: 'Kannur',               state: 'Kerala',            bbox: '11.80,75.30,11.95,75.45', center: { lat: 11.8745, lng: 75.3704 } },
  { slug: 'kochi',         name: 'Kochi',                state: 'Kerala',            bbox: '9.90,76.20,10.05,76.35',  center: { lat: 9.9312,  lng: 76.2673 } },
  { slug: 'kollam',        name: 'Kollam',               state: 'Kerala',            bbox: '8.85,76.55,9.00,76.70',   center: { lat: 8.8932,  lng: 76.6141 } },
  { slug: 'kozhikode',     name: 'Kozhikode',            state: 'Kerala',            bbox: '11.20,75.70,11.35,75.85', center: { lat: 11.2588, lng: 75.7804 } },
  { slug: 'thiruvananthapuram', name: 'Thiruvananthapuram', state: 'Kerala',         bbox: '8.45,76.85,8.60,77.05',   center: { lat: 8.5241,  lng: 76.9366 } },
  { slug: 'thrissur',      name: 'Thrissur',             state: 'Kerala',            bbox: '10.45,76.15,10.60,76.30', center: { lat: 10.5276, lng: 76.2144 } },
  // ── Madhya Pradesh ──
  { slug: 'bhopal',        name: 'Bhopal',               state: 'Madhya Pradesh',    bbox: '23.15,77.30,23.35,77.50', center: { lat: 23.2599, lng: 77.4126 } },
  { slug: 'gwalior',       name: 'Gwalior',              state: 'Madhya Pradesh',    bbox: '26.15,78.10,26.30,78.30', center: { lat: 26.2183, lng: 78.1828 } },
  { slug: 'indore',        name: 'Indore',               state: 'Madhya Pradesh',    bbox: '22.65,75.75,22.80,75.95', center: { lat: 22.7196, lng: 75.8577 } },
  { slug: 'jabalpur',      name: 'Jabalpur',             state: 'Madhya Pradesh',    bbox: '23.10,79.85,23.25,80.05', center: { lat: 23.1815, lng: 79.9864 } },
  { slug: 'sagar',         name: 'Sagar',                state: 'Madhya Pradesh',    bbox: '23.78,78.65,23.90,78.80', center: { lat: 23.8388, lng: 78.7378 } },
  { slug: 'ujjain',        name: 'Ujjain',               state: 'Madhya Pradesh',    bbox: '23.10,75.70,23.25,75.85', center: { lat: 23.1793, lng: 75.7849 } },
  // ── Maharashtra ──
  { slug: 'amravati',      name: 'Amravati',             state: 'Maharashtra',       bbox: '20.88,77.70,21.00,77.85', center: { lat: 20.9374, lng: 77.7796 } },
  { slug: 'aurangabad',    name: 'Aurangabad',           state: 'Maharashtra',       bbox: '19.80,75.25,19.95,75.45', center: { lat: 19.8762, lng: 75.3433 } },
  { slug: 'kolhapur',      name: 'Kolhapur',             state: 'Maharashtra',       bbox: '16.62,74.15,16.77,74.30', center: { lat: 16.7050, lng: 74.2433 } },
  { slug: 'mumbai',        name: 'Mumbai',               state: 'Maharashtra',       bbox: '18.90,72.75,19.30,73.05', center: { lat: 19.0760, lng: 72.8777 } },
  { slug: 'nagpur',        name: 'Nagpur',               state: 'Maharashtra',       bbox: '21.05,78.95,21.20,79.15', center: { lat: 21.1458, lng: 79.0882 } },
  { slug: 'nashik',        name: 'Nashik',               state: 'Maharashtra',       bbox: '19.95,73.70,20.10,73.90', center: { lat: 19.9975, lng: 73.7898 } },
  { slug: 'pune',          name: 'Pune',                 state: 'Maharashtra',       bbox: '18.45,73.75,18.65,73.95', center: { lat: 18.5204, lng: 73.8567 } },
  { slug: 'solapur',       name: 'Solapur',              state: 'Maharashtra',       bbox: '17.60,75.85,17.75,76.05', center: { lat: 17.6599, lng: 75.9064 } },
  // ── Manipur ──
  { slug: 'imphal',        name: 'Imphal',               state: 'Manipur',           bbox: '24.75,93.85,24.85,94.00', center: { lat: 24.8170, lng: 93.9368 } },
  // ── Meghalaya ──
  { slug: 'shillong',      name: 'Shillong',             state: 'Meghalaya',         bbox: '25.55,91.85,25.65,92.00', center: { lat: 25.5788, lng: 91.8933 } },
  { slug: 'tura',          name: 'Tura',                 state: 'Meghalaya',         bbox: '25.47,90.17,25.55,90.27', center: { lat: 25.5138, lng: 90.2201 } },
  // ── Mizoram ──
  { slug: 'aizawl',        name: 'Aizawl',               state: 'Mizoram',           bbox: '23.70,92.65,23.80,92.80', center: { lat: 23.7307, lng: 92.7173 } },
  // ── Nagaland ──
  { slug: 'dimapur',       name: 'Dimapur',              state: 'Nagaland',          bbox: '25.87,93.68,25.95,93.78', center: { lat: 25.9091, lng: 93.7266 } },
  { slug: 'kohima',        name: 'Kohima',               state: 'Nagaland',          bbox: '25.65,94.05,25.75,94.20', center: { lat: 25.6751, lng: 94.1086 } },
  // ── Odisha ──
  { slug: 'bhubaneswar',   name: 'Bhubaneswar',          state: 'Odisha',            bbox: '20.20,85.75,20.35,85.90', center: { lat: 20.2961, lng: 85.8245 } },
  { slug: 'cuttack',       name: 'Cuttack',              state: 'Odisha',            bbox: '20.40,85.80,20.55,85.95', center: { lat: 20.4625, lng: 85.8828 } },
  { slug: 'puri',          name: 'Puri',                 state: 'Odisha',            bbox: '19.77,85.80,19.85,85.88', center: { lat: 19.8135, lng: 85.8312 } },
  { slug: 'rourkela',      name: 'Rourkela',             state: 'Odisha',            bbox: '22.15,84.75,22.30,84.95', center: { lat: 22.2604, lng: 84.8536 } },
  { slug: 'sambalpur',     name: 'Sambalpur',            state: 'Odisha',            bbox: '21.40,83.90,21.55,84.05', center: { lat: 21.4669, lng: 83.9812 } },
  // ── Punjab ──
  { slug: 'amritsar',      name: 'Amritsar',             state: 'Punjab',            bbox: '31.55,74.80,31.70,74.95', center: { lat: 31.6340, lng: 74.8723 } },
  { slug: 'bathinda',      name: 'Bathinda',             state: 'Punjab',            bbox: '30.15,74.90,30.30,75.05', center: { lat: 30.2110, lng: 74.9455 } },
  { slug: 'jalandhar',     name: 'Jalandhar',            state: 'Punjab',            bbox: '31.25,75.50,31.40,75.70', center: { lat: 31.3260, lng: 75.5762 } },
  { slug: 'ludhiana',      name: 'Ludhiana',             state: 'Punjab',            bbox: '30.85,75.75,31.00,75.95', center: { lat: 30.9010, lng: 75.8573 } },
  { slug: 'patiala',       name: 'Patiala',              state: 'Punjab',            bbox: '30.25,76.30,30.40,76.50', center: { lat: 30.3398, lng: 76.3869 } },
  // ── Rajasthan ──
  { slug: 'ajmer',         name: 'Ajmer',                state: 'Rajasthan',         bbox: '26.40,74.55,26.55,74.75', center: { lat: 26.4499, lng: 74.6399 } },
  { slug: 'alwar',         name: 'Alwar',                state: 'Rajasthan',         bbox: '27.50,76.55,27.65,76.70', center: { lat: 27.5530, lng: 76.6346 } },
  { slug: 'bikaner',       name: 'Bikaner',              state: 'Rajasthan',         bbox: '28.00,73.20,28.15,73.40', center: { lat: 28.0229, lng: 73.3119 } },
  { slug: 'jaipur',        name: 'Jaipur',               state: 'Rajasthan',         bbox: '26.80,75.70,27.00,75.90', center: { lat: 26.9124, lng: 75.7873 } },
  { slug: 'jodhpur',       name: 'Jodhpur',              state: 'Rajasthan',         bbox: '26.20,72.95,26.35,73.10', center: { lat: 26.2389, lng: 73.0243 } },
  { slug: 'kota',          name: 'Kota',                 state: 'Rajasthan',         bbox: '25.10,75.75,25.25,75.95', center: { lat: 25.2138, lng: 75.8648 } },
  { slug: 'mount-abu',     name: 'Mount Abu',            state: 'Rajasthan',         bbox: '24.55,72.65,24.63,72.75', center: { lat: 24.5926, lng: 72.7156 } },
  { slug: 'udaipur',       name: 'Udaipur',              state: 'Rajasthan',         bbox: '24.55,73.65,24.65,73.75', center: { lat: 24.5854, lng: 73.7125 } },
  // ── Sikkim ──
  { slug: 'gangtok',       name: 'Gangtok',              state: 'Sikkim',            bbox: '27.30,88.55,27.40,88.70', center: { lat: 27.3389, lng: 88.6065 } },
  // ── Tamil Nadu ──
  { slug: 'chennai',       name: 'Chennai',              state: 'Tamil Nadu',        bbox: '12.90,80.15,13.20,80.30', center: { lat: 13.0827, lng: 80.2707 } },
  { slug: 'coimbatore',    name: 'Coimbatore',           state: 'Tamil Nadu',        bbox: '10.95,76.90,11.10,77.05', center: { lat: 11.0168, lng: 76.9558 } },
  { slug: 'erode',         name: 'Erode',                state: 'Tamil Nadu',        bbox: '11.30,77.65,11.45,77.80', center: { lat: 11.3410, lng: 77.7172 } },
  { slug: 'kanchipuram',   name: 'Kanchipuram',          state: 'Tamil Nadu',        bbox: '12.75,79.65,12.90,79.80', center: { lat: 12.8342, lng: 79.7036 } },
  { slug: 'madurai',       name: 'Madurai',              state: 'Tamil Nadu',        bbox: '9.85,78.05,9.99,78.20',   center: { lat: 9.9252,  lng: 78.1198 } },
  { slug: 'salem',         name: 'Salem',                state: 'Tamil Nadu',        bbox: '11.60,78.05,11.75,78.25', center: { lat: 11.6643, lng: 78.1460 } },
  { slug: 'thoothukudi',   name: 'Thoothukudi',          state: 'Tamil Nadu',        bbox: '8.72,78.10,8.85,78.25',   center: { lat: 8.7642,  lng: 78.1348 } },
  { slug: 'tiruchirappalli', name: 'Tiruchirappalli',    state: 'Tamil Nadu',        bbox: '10.75,78.60,10.90,78.80', center: { lat: 10.7905, lng: 78.7047 } },
  { slug: 'tirunelveli',   name: 'Tirunelveli',          state: 'Tamil Nadu',        bbox: '8.65,77.65,8.80,77.80',   center: { lat: 8.7139,  lng: 77.7567 } },
  { slug: 'vellore',       name: 'Vellore',              state: 'Tamil Nadu',        bbox: '12.85,79.05,13.00,79.25', center: { lat: 12.9165, lng: 79.1325 } },
  // ── Telangana ──
  { slug: 'hyderabad',     name: 'Hyderabad',            state: 'Telangana',         bbox: '17.30,78.30,17.55,78.60', center: { lat: 17.3850, lng: 78.4867 } },
  { slug: 'karimnagar',    name: 'Karimnagar',           state: 'Telangana',         bbox: '18.38,79.05,18.50,79.20', center: { lat: 18.4386, lng: 79.1288 } },
  { slug: 'nizamabad',     name: 'Nizamabad',            state: 'Telangana',         bbox: '18.62,78.02,18.75,78.17', center: { lat: 18.6725, lng: 78.0941 } },
  { slug: 'warangal',      name: 'Warangal',             state: 'Telangana',         bbox: '17.95,79.50,18.05,79.65', center: { lat: 17.9689, lng: 79.5941 } },
  // ── Tripura ──
  { slug: 'agartala',      name: 'Agartala',             state: 'Tripura',           bbox: '23.80,91.25,23.90,91.35', center: { lat: 23.8315, lng: 91.2868 } },
  // ── Uttar Pradesh ──
  { slug: 'agra',          name: 'Agra',                 state: 'Uttar Pradesh',     bbox: '27.10,77.95,27.25,78.10', center: { lat: 27.1767, lng: 78.0081 } },
  { slug: 'aligarh',       name: 'Aligarh',              state: 'Uttar Pradesh',     bbox: '27.82,78.00,27.97,78.15', center: { lat: 27.8974, lng: 78.0880 } },
  { slug: 'bareilly',      name: 'Bareilly',             state: 'Uttar Pradesh',     bbox: '28.28,79.30,28.43,79.50', center: { lat: 28.3670, lng: 79.4304 } },
  { slug: 'ghaziabad',     name: 'Ghaziabad',            state: 'Uttar Pradesh',     bbox: '28.60,77.35,28.75,77.55', center: { lat: 28.6692, lng: 77.4538 } },
  { slug: 'gorakhpur',     name: 'Gorakhpur',            state: 'Uttar Pradesh',     bbox: '26.68,83.30,26.83,83.50', center: { lat: 26.7606, lng: 83.3732 } },
  { slug: 'jhansi',        name: 'Jhansi',               state: 'Uttar Pradesh',     bbox: '25.40,78.50,25.55,78.65', center: { lat: 25.4484, lng: 78.5685 } },
  { slug: 'kanpur',        name: 'Kanpur',               state: 'Uttar Pradesh',     bbox: '26.40,80.25,26.55,80.40', center: { lat: 26.4499, lng: 80.3319 } },
  { slug: 'lucknow',       name: 'Lucknow',              state: 'Uttar Pradesh',     bbox: '26.75,80.85,26.95,81.05', center: { lat: 26.8467, lng: 80.9462 } },
  { slug: 'mathura',       name: 'Mathura',              state: 'Uttar Pradesh',     bbox: '27.42,77.60,27.55,77.75', center: { lat: 27.4924, lng: 77.6737 } },
  { slug: 'meerut',        name: 'Meerut',               state: 'Uttar Pradesh',     bbox: '28.90,77.60,29.05,77.80', center: { lat: 28.9845, lng: 77.7064 } },
  { slug: 'moradabad',     name: 'Moradabad',            state: 'Uttar Pradesh',     bbox: '28.75,78.65,28.90,78.85', center: { lat: 28.8386, lng: 78.7733 } },
  { slug: 'noida',         name: 'Noida',                state: 'Uttar Pradesh',     bbox: '28.50,77.30,28.65,77.45', center: { lat: 28.5355, lng: 77.3910 } },
  { slug: 'prayagraj',     name: 'Prayagraj',            state: 'Uttar Pradesh',     bbox: '25.35,81.75,25.50,81.95', center: { lat: 25.4358, lng: 81.8463 } },
  { slug: 'saharanpur',    name: 'Saharanpur',           state: 'Uttar Pradesh',     bbox: '29.90,77.45,30.05,77.65', center: { lat: 29.9680, lng: 77.5552 } },
  { slug: 'varanasi',      name: 'Varanasi',             state: 'Uttar Pradesh',     bbox: '25.25,82.90,25.40,83.05', center: { lat: 25.3176, lng: 82.9739 } },
  // ── Uttarakhand ──
  { slug: 'dehradun',      name: 'Dehradun',             state: 'Uttarakhand',       bbox: '30.25,77.95,30.40,78.10', center: { lat: 30.3165, lng: 78.0322 } },
  { slug: 'haridwar',      name: 'Haridwar',             state: 'Uttarakhand',       bbox: '29.90,78.10,30.03,78.25', center: { lat: 29.9457, lng: 78.1642 } },
  { slug: 'nainital',      name: 'Nainital',             state: 'Uttarakhand',       bbox: '29.35,79.42,29.43,79.52', center: { lat: 29.3803, lng: 79.4636 } },
  { slug: 'rishikesh',     name: 'Rishikesh',            state: 'Uttarakhand',       bbox: '30.06,78.22,30.14,78.32', center: { lat: 30.0869, lng: 78.2676 } },
  { slug: 'roorkee',       name: 'Roorkee',              state: 'Uttarakhand',       bbox: '29.82,77.83,29.92,77.95', center: { lat: 29.8543, lng: 77.8880 } },
  // ── West Bengal ──
  { slug: 'asansol',       name: 'Asansol',              state: 'West Bengal',       bbox: '23.63,86.85,23.78,87.05', center: { lat: 23.6739, lng: 86.9524 } },
  { slug: 'durgapur',      name: 'Durgapur',             state: 'West Bengal',       bbox: '23.45,87.20,23.60,87.40', center: { lat: 23.5204, lng: 87.3119 } },
  { slug: 'howrah',        name: 'Howrah',               state: 'West Bengal',       bbox: '22.50,88.20,22.65,88.40', center: { lat: 22.5958, lng: 88.2636 } },
  { slug: 'kharagpur',     name: 'Kharagpur',            state: 'West Bengal',       bbox: '22.27,87.15,22.42,87.35', center: { lat: 22.3460, lng: 87.2320 } },
  { slug: 'kolkata',       name: 'Kolkata',              state: 'West Bengal',       bbox: '22.45,88.25,22.65,88.45', center: { lat: 22.5726, lng: 88.3639 } },
  { slug: 'siliguri',      name: 'Siliguri',             state: 'West Bengal',       bbox: '26.65,88.35,26.80,88.50', center: { lat: 26.7271, lng: 88.3953 } },
  // ── Delhi (UT) ──
  { slug: 'delhi',         name: 'Delhi',                state: 'Delhi',             bbox: '28.45,76.90,28.85,77.35', center: { lat: 28.6139, lng: 77.2090 } },
  // ── Chandigarh (UT, shared capital of Punjab + Haryana) ──
  { slug: 'chandigarh',    name: 'Chandigarh',           state: 'Chandigarh',        bbox: '30.65,76.70,30.80,76.85', center: { lat: 30.7333, lng: 76.7794 } },
  // ── Puducherry (UT) ──
  { slug: 'puducherry',    name: 'Puducherry',           state: 'Puducherry',        bbox: '11.85,79.75,11.99,79.90', center: { lat: 11.9416, lng: 79.8083 } },
  // ── Jammu & Kashmir (UT) ──
  { slug: 'jammu',         name: 'Jammu',                state: 'Jammu & Kashmir',   bbox: '32.65,74.80,32.80,74.95', center: { lat: 32.7266, lng: 74.8570 } },
  { slug: 'srinagar',      name: 'Srinagar',             state: 'Jammu & Kashmir',   bbox: '34.05,74.75,34.15,74.90', center: { lat: 34.0837, lng: 74.7973 } },
  // ── Ladakh (UT) — sparse road network, small bbox on purpose ──
  { slug: 'leh',           name: 'Leh',                  state: 'Ladakh',            bbox: '34.10,77.55,34.20,77.65', center: { lat: 34.1526, lng: 77.5771 } },
  // ── Andaman & Nicobar (UT) — small port town, tight bbox ──
  { slug: 'port-blair',    name: 'Port Blair',           state: 'Andaman & Nicobar', bbox: '11.60,92.70,11.70,92.80', center: { lat: 11.6234, lng: 92.7265 } },
  // ── Lakshadweep (UT) — tiny atoll, tightest bbox in the catalogue ──
  { slug: 'kavaratti',     name: 'Kavaratti',            state: 'Lakshadweep',       bbox: '10.53,72.60,10.60,72.67', center: { lat: 10.5626, lng: 72.6363 } },
  // ── Dadra & Nagar Haveli and Daman & Diu (UT) ──
  { slug: 'silvassa',      name: 'Silvassa',             state: 'Dadra & Nagar Haveli', bbox: '20.20,72.95,20.30,73.05', center: { lat: 20.2666, lng: 72.9866 } },
];

const CATALOG_BY_SLUG = new Map(CITY_CATALOG.map((c) => [c.slug, c]));

// One-shot state backfill — runs at module load if the migration flagged
// rows without a state value. Wrapped in a transaction so it either
// completes fully or leaves the DB untouched on error.
if (globalThis.__cityGraphsBackfillState) {
  const { stmtBackfillState } = globalThis.__cityGraphsBackfillState;
  const tx = db.transaction(() => {
    for (const spec of CITY_CATALOG) {
      if (spec.state) stmtBackfillState.run(spec.state, spec.slug);
    }
  });
  try {
    tx();
    logger.info('city-graphs: backfilled state column from catalog');
  } catch (err) {
    logger.warn(`city-graphs: state backfill failed (non-fatal): ${err.message}`);
  }
  delete globalThis.__cityGraphsBackfillState;
}

// ── Overpass ───────────────────────────────────────────────────────
// Multiple mirrors — try each in order on 5xx / timeout / truncation.
// Main instance overloads fastest; kumi + private.coffee are the community
// mirrors and are usually quieter. `z.overpass-api.de` is a shard of the
// main pool that occasionally has spare capacity when the primary is red.
const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://z.overpass-api.de/api/interpreter',
];

// Auto-refresh cadence for /:slug GETs — anything older than 30 days
// triggers a background re-fetch on the next request. First responder
// gets the stale row; the refresh writes in the background.
const AUTO_REFRESH_MS = 30 * 24 * 60 * 60 * 1000;

// Build the QL query for a given bbox string 'south,west,north,east'.
// We ask for the standard highway hierarchy plus residential /
// living_street so smaller streets are drawable inside a metro core.
function buildOverpassQL(bbox) {
  return `[out:json][timeout:60];
way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)$"](${bbox});
(._;>;);
out body;`;
}

// Places query — suburbs, neighbourhoods, quarters, squares, small
// towns/villages within the metro bbox, plus tourist attractions so
// well-known landmarks are searchable ("Cubbon Park", "Vidhana Soudha").
//
// Widened Sep 2026 to also include named buildings — apartments,
// hospitals, malls, tech parks, universities, schools, offices — so
// users can type a building name in the Pathfinding composer and find
// it. Buildings can be tagged either as a single node (rare, usually
// just an entrance) or as a way (the polygon footprint) — we ask for
// both. Way-buildings get their centroid computed from member nodes,
// so we still hand back a single {lat, lng} per row.
//
// Amenity / shop / office filters are a redundant safety net: many
// large public buildings (hospitals, universities, malls) aren't tagged
// building=* at all in OSM but ARE tagged by function. Querying both
// tag families roughly doubles coverage without much overlap because
// we de-dupe on (name_lc, coarse_lat, coarse_lng) downstream.
//
// `(._;>;)` — recurse-down after the way selectors so Overpass includes
// each way's member nodes in the same payload; parsePlaces walks those
// to compute a centroid per way.
function buildPlacesQL(bbox) {
  // Amenity coverage — food, transport, finance, health, education,
  // culture, public services, leisure, worship. Only rows with `name`.
  const AMENITY = 'hospital|clinic|doctors|dentist|pharmacy|veterinary|school|college|university|kindergarten|library|police|fire_station|post_office|courthouse|townhall|embassy|community_centre|marketplace|theatre|cinema|arts_centre|studio|fuel|charging_station|restaurant|cafe|fast_food|bar|pub|biergarten|food_court|ice_cream|bank|atm|bureau_de_change|hotel|nightclub|casino|place_of_worship|bus_station|taxi|parking|ferry_terminal|car_rental|car_wash|motorcycle_rental|bicycle_rental|gym|spa|fountain|clock|social_facility|shelter|childcare|conference_centre|events_venue|internet_cafe|coworking_space';
  const TOURISM = 'attraction|museum|hostel|guest_house|motel|apartment|camp_site|viewpoint|gallery|zoo|theme_park|aquarium|information|artwork|picnic_site';
  const SHOP    = 'mall|supermarket|department_store|convenience|clothes|shoes|electronics|mobile_phone|computer|bakery|butcher|jewelry|hardware|bookshop|books|gift|sports|furniture|car|car_parts|bicycle|toys|florist|pet|beauty|hairdresser|optician|chemist|greengrocer|deli|alcohol|wine|cheese|coffee|tea|photo|music|watches|art|stationery';
  const LEISURE = 'park|garden|playground|sports_centre|fitness_centre|stadium|swimming_pool|water_park|marina|golf_course|ice_rink|nature_reserve|beach_resort|bowling_alley|dance|escape_game|amusement_arcade';
  const HISTORIC = 'monument|memorial|castle|ruins|archaeological_site|fort|city_gate|tomb|wayside_shrine|wayside_cross|manor|church|cathedral|temple|mosque';
  const AEROWAY  = 'aerodrome|terminal|heliport';
  const RAILWAY  = 'station|halt|tram_stop|subway_entrance';
  const MAN_MADE = 'lighthouse|tower|water_tower|silo|windmill|bridge|pier|observatory|telescope';
  return `[out:json][timeout:90];
(
  node["place"~"^(suburb|neighbourhood|quarter|square|town|village|hamlet|city_block|locality)$"](${bbox});
  node["building"]["name"](${bbox});
  way["building"]["name"](${bbox});
  node["amenity"~"^(${AMENITY})$"]["name"](${bbox});
  way["amenity"~"^(${AMENITY})$"]["name"](${bbox});
  node["tourism"~"^(${TOURISM})$"]["name"](${bbox});
  way["tourism"~"^(${TOURISM})$"]["name"](${bbox});
  node["shop"~"^(${SHOP})$"]["name"](${bbox});
  way["shop"~"^(${SHOP})$"]["name"](${bbox});
  node["office"]["name"](${bbox});
  way["office"]["name"](${bbox});
  node["leisure"~"^(${LEISURE})$"]["name"](${bbox});
  way["leisure"~"^(${LEISURE})$"]["name"](${bbox});
  node["historic"~"^(${HISTORIC})$"]["name"](${bbox});
  way["historic"~"^(${HISTORIC})$"]["name"](${bbox});
  node["aeroway"~"^(${AEROWAY})$"]["name"](${bbox});
  way["aeroway"~"^(${AEROWAY})$"]["name"](${bbox});
  node["railway"~"^(${RAILWAY})$"]["name"](${bbox});
  way["railway"~"^(${RAILWAY})$"]["name"](${bbox});
  node["man_made"~"^(${MAN_MADE})$"]["name"](${bbox});
  way["man_made"~"^(${MAN_MADE})$"]["name"](${bbox});
);
(._;>;);
out body;`;
}

// Hit Overpass with mirror-fallback + retry. We POST the QL body
// form-urlencoded — same shape the FE used before we moved this call
// server-side. Node 18+ has native fetch.
//
// Failure modes we've seen in prod:
//   • 504 / 429 — mirror is overloaded. Retry a different mirror.
//   • JSON parse error — response stream got truncated mid-payload
//     (upstream closed the socket early). Also worth retrying on a
//     different mirror because the successful one might have full
//     capacity while the flaky one is streaming corrupted bytes.
//   • 400 with "runtime error: Query timed out" body — the query
//     itself is too big for the mirror's per-slot budget. Retry.

// A large city is some tens of megabytes. An answer that doesn't end is given up, and the next mirror asked.
const MOST_BYTES = 256 * 1024 * 1024;

// `keep` reads the answer, in a thread (services/cityGraphs/overpass.js),
// and fails when it was cut off on the way.
async function overpassPost(qlBody, keep) {
  const body = new URLSearchParams({ data: qlBody }).toString();
  const errors = [];

  for (let attempt = 0; attempt < OVERPASS_MIRRORS.length; attempt++) {
    const url = OVERPASS_MIRRORS[attempt];
    try {
      const controller = new AbortController();
      // Match the QL's own `timeout:60` + a bit of slack for the stream.
      const timer = setTimeout(() => controller.abort(), 120_000);
      let res;
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'sid-be city-graphs cache (+https://siddharthfulia.com)',
            Accept: 'application/json',
          },
          body,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      if (!res.ok) {
        const text = new TextDecoder().decode(await atMost(res, 1024 * 1024).catch(() => new Uint8Array()));
        throw new Error(`HTTP ${res.status}${text ? `: ${text.slice(0, 120)}` : ''}`);
      }
      const kept = await keep(await atMost(res, MOST_BYTES));
      if (attempt > 0) {
        // Note which mirror actually served us so we can spot rotation trends.
        logger.warn(`overpass: succeeded on mirror #${attempt + 1} after ${attempt} failure(s)`);
      }
      return kept;
    } catch (err) {
      errors.push(`${url.split('/')[2]}: ${err.message}`);
      // Small back-off between mirrors so we don't hammer the pool.
      if (attempt < OVERPASS_MIRRORS.length - 1) {
        await new Promise((r) => setTimeout(r, 3000 + attempt * 2000));
      }
    }
  }
  throw new Error(`Overpass — all mirrors failed. ${errors.join(' | ')}`);
}

const handed = (what, before, after = []) => (bytes) => keeping.run(what, [...before, bytes, ...after], { give: [bytes.buffer] });

/** For scripts/seedCityPlaces.js --dry-run. */
export const fetchPlacesFromOverpass = (bbox) => overpassPost(buildPlacesQL(bbox), handed('readPlaces', []));

// ── Prepared statements (module-scoped, reused per request) ────────
// SQLite parses SQL every time db.prepare() is called. On a warm process
// those parse cycles are pure overhead — the plan doesn't change between
// requests, so we prepare each hot-path statement exactly once at module
// load and reuse the compiled statement handle. This is the standard
// better-sqlite3 pattern for sub-millisecond queries.
//
// Every statement below carries the EXPLAIN QUERY PLAN row it hits (run
// against the live sid.db on 2026-09-11) so a future reader can verify
// index usage without re-running EXPLAIN. If you edit a query, RE-RUN
// EXPLAIN QUERY PLAN and update the comment — a query that suddenly says
// "SCAN city_places" is a red flag.

// EXPLAIN: SEARCH city_places USING COVERING INDEX idx_city_places_slug_kind_name (city_slug=?)
// SQLite prefers the wider composite index because it covers this query
// without heap fetches — the count aggregate doesn't need any other columns.
const countPlacesStmt = db.prepare(`SELECT COUNT(*) AS n FROM city_places WHERE city_slug = ?`);

// EXPLAIN: SEARCH city_graphs USING COVERING INDEX idx_city_graphs_updated_at
// Two looks at an index: the same answer means that no row has changed.
const markStmt = db.prepare(`SELECT COUNT(*) || ' ' || COALESCE(MAX(updated_at), 0) FROM city_graphs`).pluck();

// Everything about every stored city except its graph. To get at it SQLite
// has to walk through the graphs, so a thread reads it, once after a change.
let cards = { mark: null, bySlug: new Map(), reading: null };
async function cardsNow() {
  const mark = markStmt.get();
  if (cards.mark === mark) return cards.bySlug;
  if (cards.reading?.mark !== mark) {
    const reading = { mark, done: cities.run('cards').then((rows) => { cards = { mark, bySlug: new Map(rows.map((r) => [r.slug, r])), reading: null }; }, (err) => { if (cards.reading === reading) cards.reading = null; throw err; }) };
    cards.reading = reading;
  }
  await cards.reading.done;
  return cards.bySlug;
}
const selectMeta = async (slug) => (await cardsNow()).get(slug);

// Fetch, compress, write. Returns the freshly-stored row. Who asks for a city that is on its way waits for the same one.
export const fetchAndStoreCity = (slug) => once(`city ${slug}`, () => fetchCity(slug));
async function fetchCity(slug) {
  const spec = CATALOG_BY_SLUG.get(slug);
  if (!spec) throw new Error(`Unknown city slug: ${slug}`);
  logger.info(`city-graphs: fetching Overpass for ${slug} (${spec.bbox})`);
  const t0 = Date.now();
  const stored = await overpassPost(buildOverpassQL(spec.bbox), handed('keepGraph', [spec]));
  logger.info(
    `city-graphs: stored ${slug} — nodes=${stored.node_count} edges=${stored.edge_count} ` +
    `gz=${(stored.bytes / 1024).toFixed(1)} KB in ${Date.now() - t0} ms`,
  );
  // Also warm the place list on first fetch (idempotent — skips if the
  // city already has ≥ MIN_PLACES rows). Non-fatal on failure — the road
  // graph still lands even if places time out.
  try {
    await ensurePlacesForCity(slug);
  } catch (err) {
    logger.warn(`city-graphs: places seed for ${slug} failed (non-fatal): ${err.message}`);
  }
  return selectMeta(slug);
}

// ── Places ─────────────────────────────────────────────────────────
// Minimum number of places we consider "seeded". Below this we assume
// the last seed failed / was partial and re-hit Overpass.
const MIN_PLACES = 10;

export async function ensurePlacesForCity(slug, { force = false } = {}) {
  const spec = CATALOG_BY_SLUG.get(slug);
  if (!spec) throw new Error(`Unknown city slug: ${slug}`);
  if (!force) {
    const { n } = countPlacesStmt.get(slug);
    if (n >= MIN_PLACES) return { seeded: false, count: n };
  }
  const count = await once(`places ${slug} ${force}`, () => overpassPost(buildPlacesQL(spec.bbox), handed('keepPlaces', [slug], [force])));
  logger.info(`city-graphs: seeded ${count} places for ${slug}`);
  return { seeded: true, count };
}

// ── Handlers ───────────────────────────────────────────────────────

// Weak ETag helper — hashes into 8 hex chars. Weak because the payload
// shape (JSON keys) isn't byte-stable across Node versions, but our
// content is stable enough. Prefix with W/" so a strict proxy doesn't
// treat it as strong. Weak validators are fine for our If-None-Match
// check because we compare exact strings, not byte-hash any body.
function weakEtag(...parts) {
  const h = createHash('sha1');
  for (const p of parts) h.update(String(p));
  return `W/"${h.digest('hex').slice(0, 16)}"`;
}

// GET /api/city-graphs
// Metadata list for the FE picker. Merges the catalog (154 known cities)
// with whatever's actually in the DB — so unfetched cities show up too
// with fetched_at=null and node_count=0.
//
// Query params:
//   ?state=Karnataka   — filter to one state (matches CITY_CATALOG.state
//                        exactly).
//
// Response caching:
//   • Cache-Control: public, max-age=60 — content changes hourly at most
//     (only on refresh + monthly cron), so a minute of edge caching is
//     safe. FE hub page hits this once per page load; CDN can absorb it.
//   • ETag derived from (max updated_at, row count, state filter) — a
//     matching If-None-Match short-circuits to 304 with no body.
export const listCities = async (req, res) => {
  try {
    const stateFilter = req.query.state ? String(req.query.state).trim() : '';
    const catalogRows = stateFilter
      ? CITY_CATALOG.filter((c) => c.state === stateFilter)
      : CITY_CATALOG;

    const all = [...(await cardsNow()).values()];
    const dbRows = stateFilter ? all.filter((r) => r.state === stateFilter) : all;
    const stored = new Map();
    let maxUpdatedAt = 0;
    for (const r of dbRows) {
      stored.set(r.slug, r);
      if (r.updated_at && r.updated_at > maxUpdatedAt) maxUpdatedAt = r.updated_at;
    }

    // ETag = f(stored row count, max updated_at, state filter, catalog size).
    // Any real change to the response bumps at least one of these.
    const etag = weakEtag(dbRows.length, maxUpdatedAt, stateFilter, catalogRows.length);
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }

    const items = catalogRows
      .map((c) => {
        const r = stored.get(c.slug);
        return {
          slug: c.slug,
          name: c.name,
          state: c.state || null,    // grouping key for the FE picker
          bbox: c.bbox,
          center: c.center,
          node_count: r?.node_count ?? 0,
          edge_count: r?.edge_count ?? 0,
          fetched_at: r?.fetched_at ?? null,
          kb:         r?.bytes ? Math.round(r.bytes / 1024) : 0,
          cached:     !!r,
        };
      })
      // Deterministic name-ASC order. Matches the SQL ORDER BY so cached
      // FE views don't reshuffle on refresh. NOCASE for locale-friendly sort.
      .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
    return success(res, { items, total: items.length, state: stateFilter || null });
  } catch (err) {
    logger.error('city-graphs list failed', err.message);
    return error(res, err.message);
  }
};

// GET /api/city-graphs/stats
// Public aggregates for the FE hub page.
export const getStats = async (_req, res) => {
  try {
    const [stored, counts] = await Promise.all([cardsNow(), cities.run('placeCounts')]);
    const rows = [...stored.values()], sum = (field) => rows.reduce((n, r) => n + (r[field] || 0), 0);
    // Median = middle element of the sorted node_count list. For an even
    // count we pick the lower-middle.
    const nodeCounts = rows.map((r) => r.node_count).filter((n) => n > 0).sort((a, b) => a - b);
    const median_nodes_per_city = nodeCounts.length
      ? nodeCounts[Math.floor((nodeCounts.length - 1) / 2)]
      : 0;

    // Top 5 by places — join to catalog via the in-memory map (avoids a
    // full JOIN against city_graphs since not every place-carrying city
    // has a graph row yet).
    const top_5_by_places = counts.slice(0, 5).map((row) => {
      const spec = CATALOG_BY_SLUG.get(row.city_slug);
      return {
        slug: row.city_slug,
        name: spec?.name || row.city_slug,
        state: spec?.state || null,
        places: row.places,
      };
    });

    const payload = {
      total_cities: rows.length,
      total_states: new Set(rows.map((r) => r.state).filter((state) => state !== null)).size,
      total_places: counts.reduce((n, c) => n + c.places, 0),
      total_graph_bytes: sum('bytes'),
      total_nodes: sum('node_count'),
      total_edges: sum('edge_count'),
      median_nodes_per_city,
      catalog_size: CITY_CATALOG.length,
      top_5_by_places,
    };

    // Stats are cheap and update ~monthly. Two minutes of edge caching
    // is fine and takes the FE hub page off the hot path entirely.
    res.setHeader('Cache-Control', 'public, max-age=120');
    return success(res, payload);
  } catch (err) {
    logger.error(`city-graphs stats failed: ${err.message}`);
    return error(res, err.message);
  }
};

// Track in-flight background refreshes so we don't spawn two for the
// same slug if two requests hit within the refresh window.
const backgroundRefreshes = new Set();

// GET /api/city-graphs/:slug
// Returns { name, slug, bbox, center, node_count, edge_count, fetched_at,
//           kb, graph: { nodes, edges } }.
// If the row is missing we fetch synchronously; if it's older than
// AUTO_REFRESH_MS we return the stale copy immediately and kick off a
// background re-fetch (fire-and-forget). No blocking on stale reads.
export const getCity = async (req, res) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase();
    if (!CATALOG_BY_SLUG.has(slug)) {
      return error(res, `Unknown city: ${slug}`, 404);
    }
    let row = await selectMeta(slug);
    if (!row) {
      // First-ever request for this city — do the Overpass hit inline.
      // ~5-15 s worst case; caller sees a single slow request then it's
      // cached forever.
      await fetchAndStoreCity(slug);
      row = await selectMeta(slug);
      if (!row) return error(res, 'Failed to populate city graph', 500);
    } else {
      // Auto-refresh if the row is > 30 days old. Non-blocking — the
      // request that arrived while stale still gets the stale copy.
      const age = Date.now() - (row.updated_at || row.fetched_at);
      if (age > AUTO_REFRESH_MS && !backgroundRefreshes.has(slug)) {
        backgroundRefreshes.add(slug);
        fetchAndStoreCity(slug)
          .catch((e) => logger.warn(`city-graphs: bg refresh ${slug} failed: ${e.message}`))
          .finally(() => backgroundRefreshes.delete(slug));
      }
    }
    const about = {
      slug: row.slug,
      name: row.name,
      bbox: row.bbox,
      center: { lat: row.center_lat, lng: row.center_lng },
      node_count: row.node_count,
      edge_count: row.edge_count,
      fetched_at: row.fetched_at,
      kb: Math.round(row.bytes / 1024),
      stale: (Date.now() - (row.updated_at || row.fetched_at)) > AUTO_REFRESH_MS,
    };
    const body = await shared(res, `${JSON.stringify(about)} ${row.updated_at}`, (signal) => cities.run('graphAnswer', [slug, about], { signal }));
    return body ? sendBytes(res, body) : error(res, 'Failed to populate city graph', 500);
  } catch (err) {
    if (err.code === 'GONE') return res.end();
    logger.error(`city-graphs get failed: ${err.message}`);
    return error(res, err.message);
  }
};

// GET /api/city-graphs/:slug/meta
// Metadata-only sibling of getCity — same shape minus the `graph` payload.
// Split so the FE can fire two parallel requests (meta + gzipped blob) and
// the heavy blob rides the browser's own gzip decoder instead of our
// gunzip-then-re-serialize-to-JSON round-trip. Cuts /api/city-graphs/:slug
// wire time by roughly 3-5× on a ~6 MB city.
//
// Keeps the auto-refresh cadence intact: hitting this endpoint on a >30d
// row still kicks off a background re-fetch. Callers that want the graph
// itself should hit /:slug/graph.json.gz in parallel.
export const getCityMeta = async (req, res) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase();
    if (!CATALOG_BY_SLUG.has(slug)) {
      return error(res, `Unknown city: ${slug}`, 404);
    }
    let meta = await selectMeta(slug);
    if (!meta) {
      // First-ever request for this city — do the Overpass hit inline
      // just like getCity() does. ~5-15 s worst case, cached forever after.
      await fetchAndStoreCity(slug);
      meta = await selectMeta(slug);
      if (!meta) return error(res, 'Failed to populate city graph', 500);
    } else {
      // Auto-refresh > 30 days old rows in the background — same policy
      // as the combined /:slug endpoint so callers using the split API
      // still benefit from freshness maintenance.
      const age = Date.now() - (meta.updated_at || meta.fetched_at);
      if (age > AUTO_REFRESH_MS && !backgroundRefreshes.has(slug)) {
        backgroundRefreshes.add(slug);
        fetchAndStoreCity(slug)
          .catch((e) => logger.warn(`city-graphs: bg refresh ${slug} failed: ${e.message}`))
          .finally(() => backgroundRefreshes.delete(slug));
      }
    }
    return success(res, {
      slug: meta.slug,
      name: meta.name,
      bbox: meta.bbox,
      center: { lat: meta.center_lat, lng: meta.center_lng },
      node_count: meta.node_count,
      edge_count: meta.edge_count,
      fetched_at: meta.fetched_at,
      kb: Math.round(meta.bytes / 1024),
      stale: (Date.now() - (meta.updated_at || meta.fetched_at)) > AUTO_REFRESH_MS,
    });
  } catch (err) {
    logger.error(`city-graphs meta failed: ${err.message}`);
    return error(res, err.message);
  }
};

// GET /api/city-graphs/:slug/graph.json.gz
// Streams the raw gzipped SQLite BLOB straight to the client with
// Content-Encoding: gzip. Browsers transparently decode it, so the FE
// just does `fetch(url).then(r => r.json())` — no manual gunzip, no
// re-serialize on the server. ~6 MB JSON → ~1.2 MB on the wire.
//
// The global compression middleware is opted out for this path (see
// NO_COMPRESSION_PATHS in app.js) so we don't double-encode. If the row
// is missing we populate it synchronously first — same slow-path shape
// as the combined /:slug endpoint.
export const getCityGraphBlob = async (req, res) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase();
    if (!CATALOG_BY_SLUG.has(slug)) {
      return error(res, `Unknown city: ${slug}`, 404);
    }
    let row = await selectMeta(slug);
    if (!row) {
      await fetchAndStoreCity(slug);
      row = await selectMeta(slug);
      if (!row) return error(res, 'Failed to populate city graph', 500);
    }

    // ETag = f(slug, updated_at, byte length). Any real change to the
    // stored blob bumps updated_at, and re-encoding at the same timestamp
    // would still shift bytes. Cold-cache clients that already hold the
    // matching version get a 304 with no body — saves ~1.2 MB per hit.
    const updatedAt = row.updated_at || row.fetched_at || 0;
    const etag = weakEtag(slug, updatedAt, row.bytes);

    // Set headers BEFORE writing the body. Content-Encoding: gzip tells
    // the browser to run the response through its native inflater — same
    // path any gzip'd asset from CDN takes. Cache for a day; the row's
    // 30-day auto-refresh keeps it fresh enough.
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('ETag', etag);
    res.setHeader('X-City-Slug', row.slug);
    res.setHeader('X-Node-Count', String(row.node_count));
    res.setHeader('X-Edge-Count', String(row.edge_count));

    // Conditional-GET short-circuit — must come after headers are set so
    // the client still sees the ETag on the 304 response.
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }

    const graph = await shared(res, etag, (signal) => cities.run('graph', [slug], { signal }));
    res.setHeader('Content-Length', graph.length);
    return res.end(graph);
  } catch (err) {
    if (err.code === 'GONE') return res.end();
    logger.error(`city-graphs blob failed: ${err.message}`);
    return error(res, err.message);
  }
};

// GET /api/city-graphs/:slug/places?q=&limit=20&kind=hospital,school
// Fuzzy search in the names of the given city: services/cityGraphs/places.js.
// First request per city puts its rows in order, in memory of the thread.
//
// Query params:
//   q     — free-text query. Empty = "popular labels" mode.
//   limit — 1..50 (default 20).
//   kind  — comma-separated whitelist of place kinds (hospital, school…).
//           Applied AFTER the fuzzy ranker so kind_weight still shapes
//           the score. Also drives the LIMIT-only SQL path when q is
//           empty (uses idx_city_places_slug_kind).
//
// Response:
//   { items: [...], total_count: <int> }
//   `total_count` = number of matches BEFORE limit truncation, so the FE
//   can show "showing 8 of 4135" without a second round-trip.
export const searchPlaces = async (req, res) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase();
    if (!CATALOG_BY_SLUG.has(slug)) {
      return error(res, `Unknown city: ${slug}`, 404);
    }
    const q = String(req.query.q || '').trim();
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

    // Parse kind filter — comma-separated, whitespace-tolerant. Empty →
    // no filter. Set for O(1) membership test in the post-rank pass.
    const kindsRaw = String(req.query.kind || '').trim();
    const kindSet = kindsRaw
      ? new Set(kindsRaw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))
      : null;

    // Warm places table for this city if it's empty (lazy seed on first
    // search, so cities that only get graph traffic don't hit Overpass
    // twice pre-emptively).
    const { n: totalRowsForCity } = countPlacesStmt.get(slug);
    if (totalRowsForCity < MIN_PLACES) {
      try {
        await ensurePlacesForCity(slug);
      } catch (err) {
        logger.warn(`city-graphs: on-demand places seed failed for ${slug}: ${err.message}`);
      }
    }

    return sendBytes(res, await cities.run('search', [slug, { q, limit, kinds: kindSet && [...kindSet], total: totalRowsForCity }], { signal: gone(res) }));
  } catch (err) {
    if (err.code === 'GONE') return res.end();
    logger.error(`city-graphs places search failed: ${err.message}`);
    return error(res, err.message);
  }
};

// GET /api/city-graphs/places?q=…&limit=20
// Cross-city fallback — searches every city's places table when the user
// hasn't picked a city yet. Same ranking as the per-city search, but the
// per-city top-N is unioned then re-ranked globally. `city_slug` is
// stitched onto every result so the FE can auto-switch cities on select.
//
// Rows-per-city are small (<a few hundred), and we only search cities
// that have already been seeded — no on-demand Overpass hits from this
// path. If a city's places table is empty it's silently skipped.
export const searchPlacesAll = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const kindsRaw = String(req.query.kind || '').trim();
    const kindSet = kindsRaw
      ? new Set(kindsRaw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))
      : null;

    if (!q) return success(res, { items: [], total_count: 0 });

    return sendBytes(res, await cities.run('searchAll', [CITY_CATALOG.map((c) => [c.slug, c.name]), { q, limit, kinds: kindSet && [...kindSet] }], { signal: gone(res) }));
  } catch (err) {
    if (err.code === 'GONE') return res.end();
    logger.error(`city-graphs cross-city places search failed: ${err.message}`);
    return error(res, err.message);
  }
};

// ── Label bundle for the on-canvas overlay ────────────────────────
function parseBounds(raw) {
  if (!raw) return null;
  const parts = String(raw).split(',').map((s) => Number(s.trim()));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  let [lat1, lng1, lat2, lng2] = parts;
  const south = Math.min(lat1, lat2);
  const north = Math.max(lat1, lat2);
  const west  = Math.min(lng1, lng2);
  const east  = Math.max(lng1, lng2);
  return { south, north, west, east };
}

// GET /api/city-graphs/:slug/labels?bounds=lat1,lng1,lat2,lng2&zoom=N&limit=200
// Returns places within the viewport bounds, tier-filtered by zoom, and
// ranked by importance × distance-from-center. The FE feeds this to the
// canvas label layer on every pan/zoom (debounced 200 ms).
//
// Query params:
//   bounds — 'lat1,lng1,lat2,lng2' (any corner ordering — normalised).
//            Missing = fall back to the whole-city bbox from CITY_CATALOG.
//   zoom   — canvas scale (not OSM zoom). Drives the tier gate:
//              zoom < 3         → top tier only
//              3 ≤ zoom < 6     → top + mid tiers
//              zoom ≥ 6         → all tiers
//   limit  — 1..500, default 200. Enforced after the tier + rank step so
//            the FE always gets the most-important N in the viewport.
//
// Response:
//   { items: [{ name, kind, lat, lng, weight }], total_count }
//   `weight` is the kind_weight (0..1) — the FE greedy-places labels in
//   descending order so top-tier POIs anchor the layout.
//
// Cache: public, max-age=300 (5 min). The BE also serves an ETag derived
// from (slug, bounds, zoom, limit) so a stationary viewport short-circuits
// to 304 even inside the max-age window.
export const getCityLabels = async (req, res) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase();
    const spec = CATALOG_BY_SLUG.get(slug);
    if (!spec) return error(res, `Unknown city: ${slug}`, 404);

    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 200));
    const zoom  = Math.max(0, Number(req.query.zoom) || 1);

    // Bounds — parse or fall back to the city's default bbox. A missing
    // viewport (e.g. warm-up call before the projection resolves) returns
    // the whole-city label bundle so the FE has something to draw on the
    // very first paint.
    let bounds = parseBounds(req.query.bounds);
    if (!bounds) {
      const [s, w, n, e] = String(spec.bbox).split(',').map(Number);
      bounds = { south: s, west: w, north: n, east: e };
    }

    // Lazy seed if the city hasn't been populated yet. Cheap for warm
    // cities (single COUNT), rare for cold ones.
    const { n: totalRowsForCity } = countPlacesStmt.get(slug);
    if (totalRowsForCity < MIN_PLACES) {
      try { await ensurePlacesForCity(slug); }
      catch (err) {
        logger.warn(`city-graphs: on-demand places seed failed for ${slug}: ${err.message}`);
      }
    }

    // Weak ETag derived from the request signature + the city's place
    // row-count. If the viewport hasn't moved and the DB hasn't been
    // re-seeded, we short-circuit to 304 even inside the max-age window.
    const etag = weakEtag(
      slug,
      bounds.south.toFixed(4), bounds.west.toFixed(4),
      bounds.north.toFixed(4), bounds.east.toFixed(4),
      Math.round(zoom * 10), limit, totalRowsForCity,
    );
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }

    return sendBytes(res, await cities.run('labels', [slug, { bounds, zoom, limit }], { signal: gone(res) }));
  } catch (err) {
    if (err.code === 'GONE') return res.end();
    logger.error(`city-graphs labels failed: ${err.message}`);
    return error(res, err.message);
  }
};

// POST /api/city-graphs/:slug/refresh  (vault-gated at the route level)
// Forces a fresh Overpass hit. Returns the new metadata (no payload) so
// the caller can flag its client cache as invalidated and re-download
// via the plain GET.
export const refreshCity = async (req, res) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase();
    if (!CATALOG_BY_SLUG.has(slug)) {
      return error(res, `Unknown city: ${slug}`, 404);
    }
    const meta = await fetchAndStoreCity(slug);
    // Refresh places too on manual refresh — cheaper than making
    // two vault-gated calls.
    try { await ensurePlacesForCity(slug, { force: true }); } catch (_) {}
    return success(res, meta);
  } catch (err) {
    logger.error(`city-graphs refresh failed: ${err.message}`);
    return error(res, err.message);
  }
};
