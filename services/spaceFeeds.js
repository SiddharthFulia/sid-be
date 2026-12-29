// Feeds that need more than a plain pass-through, shared by /proxy, /nasa and
// /osint. Each one replaces an upstream that was retired or went stale, and
// returns the SAME shape the frontend already consumed:
//
//   fetchIss()        open-notify (plain HTTP, times out)  → wheretheiss.at
//   fetchCrew()       open-notify (crew frozen in 2024)    → The Space Devs
//   fetchFlares()     api.nasa.gov/DONKI/FLR (404)         → NOAA SWPC events
//   fetchApod()       api.nasa.gov/planetary/apod (503)    → science.nasa.gov/apod
//   fetchCountries()  restcountries v3.1 (retired)         → mledoze + World Bank
//   fetchLandsat()    api.nasa.gov/planetary/earth (dead)  → CMR lookup + GIBS WMS

import { NASA_API_KEY } from '../helpers/constants.js';
import { keep, read } from './keptAnswers.js';

const UA = 'Mozilla/5.0 (compatible; api-proxy/1.0)';
// For the proxied and OSINT sources: says what we are, not whose site this is.
// Keep it plain, ipapi.co blocks anything that claims to be Mozilla.
export const PROXY_UA = 'api-proxy/1.0';
const MIN = 60 * 1000;

async function get(url, { timeout = 15_000 } = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw upstreamError(res.status, res.statusText);
  return res;
}
const getJson = async (url, opts) => (await get(url, opts)).json();

const withStatus = (status, message) => Object.assign(new Error(message), { status });
export const upstreamError = (status, text = '') => withStatus(status, `Upstream ${status}: ${text}`);

// One value per key, shared between concurrent callers. If a refresh fails the
// last good value is served instead of an error. A source that failed is left
// alone for five minutes while there is an old value, and after a 429 always.
// `disk` keeps the value over a restart.
const memo = new Map();
async function cached(key, ttlMs, loader, { disk = false } = {}) {
  if (disk && !memo.has(key)) memo.set(key, read(key));
  const hit = memo.get(key);
  if (hit?.value !== undefined && Date.now() - hit.ts < ttlMs) return hit.value;
  if (hit?.pending) return hit.pending;
  if (hit?.quietUntil > Date.now()) {
    if (hit.value !== undefined) return hit.value;
    throw hit.refusal;
  }
  const pending = loader()
    .then((value) => {
      memo.set(key, { value, ts: Date.now() });
      if (disk) keep(key, value);
      return value;
    })
    .catch((err) => {
      const old = hit?.value !== undefined;
      const quiet = old || err.status === 429 ? Math.min(ttlMs, 5 * MIN) : 0;
      memo.set(key, { ...hit, pending: undefined, quietUntil: Date.now() + quiet, refusal: err });
      if (old) return hit.value;
      throw err;
    });
  memo.set(key, { ...hit, pending });
  if (memo.size > 200) memo.delete(memo.keys().next().value);
  return pending;
}

// NASA echoes the caller's key inside `links` of its own responses. Strip it so
// the key never reaches a browser.
export const stripApiKey = (json) => JSON.parse(
  JSON.stringify(json).replace(/([?&])api_key=[^"&\\]*(&?)/g, (_, sep, more) => (more ? sep : '')));

// ─── ISS position ──────────────────────────────────────────────
export const fetchIss = () => cached('iss', 4000, async () => {
  const d = await getJson('https://api.wheretheiss.at/v1/satellites/25544', { timeout: 8000 });
  return {
    message: 'success',
    timestamp: d.timestamp,
    iss_position: { latitude: String(d.latitude), longitude: String(d.longitude) },
    altitude: d.altitude,
    velocity: d.velocity,
  };
});

// ─── People in space ───────────────────────────────────────────
// The Space Devs allows 15 anonymous calls an hour, shared with the launches in
// launches.js, and crews change every few months: refresh every 6 h.
const STATION_NAMES = { 'International Space Station': 'ISS', 'Tiangong space station': 'Tiangong' };
export const fetchCrew = () => cached('crew', 6 * 60 * MIN, async () => {
  const d = await getJson('https://ll.thespacedevs.com/2.3.0/expeditions/?is_active=true&mode=detailed');
  const people = new Map();
  for (const exp of d.results || []) {
    const station = exp.spacestation?.name || 'Orbit';
    for (const c of exp.crew || []) {
      if (c.astronaut?.name) people.set(c.astronaut.name, { name: c.astronaut.name, craft: STATION_NAMES[station] || station });
    }
  }
  if (!people.size) throw new Error('No crew data returned');
  return { message: 'success', number: people.size, people: [...people.values()], as_of: new Date(Date.now()).toISOString() };
}, { disk: true });

// ─── Solar flares (last 30 days, DONKI field names) ────────────
export async function fetchFlares({ startDate, endDate } = {}) {
  const events = await cached('swpc:events', 10 * MIN, () =>
    getJson('https://services.swpc.noaa.gov/json/edited_events.json'));
  // The X-ray record has no position; the optical record in the same bin does.
  const located = new Map(events.filter((e) => e.location).map((e) => [e.bin, e.location]));
  const from = startDate ? `${startDate}T00:00:00` : '';
  const to = endDate ? `${endDate}T23:59:59` : '9999';
  return events
    .filter((e) => e.type === 'XRA' && e.begin_datetime >= from && e.begin_datetime <= to)
    .sort((a, b) => a.begin_datetime.localeCompare(b.begin_datetime))
    .map((e) => ({
      flrID: `${e.begin_datetime}-FLR`,
      beginTime: `${e.begin_datetime}Z`,
      peakTime: e.max_datetime ? `${e.max_datetime}Z` : null,
      endTime: e.end_datetime ? `${e.end_datetime}Z` : null,
      classType: e.particulars1,
      sourceLocation: located.get(e.bin) || (e.region ? `AR ${e.region}` : ''),
      activeRegionNum: e.region || null,
    }));
}

// ─── Astronomy Picture of the Day ──────────────────────────────
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&(\w+);/g, (m, n) => ENTITIES[n] ?? m);
const text = (html = '') => decode(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
const cell = (html, label) => text(html.match(new RegExp(`>${label}:?</th>\\s*<td[^>]*>([\\s\\S]*?)</td>`))?.[1]);

function parseApod(html, date) {
  const at = html.indexOf('class="media-detail-hero__media');
  if (at < 0) return null;
  const hero = html.slice(at);
  const title = text(hero.match(/<h[12] class="display-48[^>]*>([\s\S]*?)<\/h[12]>/)?.[1]);
  const explanation = text(hero.match(/media-detail-hero__description">([\s\S]*?)<\/p>/)?.[1]).replace(/^Explanation:\s*/i, '');
  const media = hero.slice(0, hero.search(/<h[12] class="display-48/));
  const img = decode(media.match(/<img[^>]+src="([^"]+)"/)?.[1] || '');
  const full = decode(media.match(/<a href="([^"]+\.(?:jpe?g|png|gif|webp)[^"]*)"/i)?.[1] || '');
  const embed = decode(media.match(/<(?:iframe|video|source)[^>]+src="([^"]+)"/)?.[1] || '');
  if (!title || !explanation || !(img || embed)) return null;
  const shown = cell(hero, 'Date');
  const iso = date || (shown && new Date(`${shown} UTC`).toISOString().slice(0, 10));
  return {
    date: iso, title, explanation,
    copyright: cell(hero, 'Credit') || undefined,
    media_type: embed ? 'video' : 'image',
    url: embed || img,
    ...(embed ? {} : { hdurl: full || img }),
  };
}

export async function fetchApod(query = {}) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(query.date || '') ? query.date : '';
  return cached(`apod:${date}`, 30 * MIN, async () => {
    const page = date
      ? `https://science.nasa.gov/apod/?date=ap${date.slice(2).replace(/-/g, '')}.html`
      : 'https://science.nasa.gov/apod/';
    const res = await get(page).catch(() => null);
    // A published date redirects to its own article; anything else stays on
    // the landing page, which shows today's picture.
    if (res && date && !res.url.includes('/image-article/')) {
      throw withStatus(404, 'No picture was published on this date');
    }
    const parsed = res && parseApod(await res.text(), date);
    if (parsed) return parsed;
    const p = new URLSearchParams({ ...(date && { date }), api_key: NASA_API_KEY });
    return getJson(`https://api.nasa.gov/planetary/apod?${p}`);
  });
}

// ─── Countries (restcountries v3 shape) ────────────────────────
export const fetchCountries = () => cached('countries', 24 * 60 * MIN, async () => {
  const [base, extra, wb] = await Promise.allSettled([
    getJson('https://cdn.jsdelivr.net/gh/mledoze/countries@master/countries.json'),
    getJson('https://countries.dev/countries'),
    getJson('https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&per_page=400&mrnev=1'),
  ]);
  if (base.status === 'rejected') throw base.reason;
  const byCode = new Map((extra.value || []).map((c) => [c.alpha3Code, c]));
  const population = new Map((wb.value?.[1] || []).map((r) => [r.countryiso3code, r.value]));
  return base.value.map((c) => {
    const more = byCode.get(c.cca3) || {};
    const iso2 = c.cca2.toLowerCase();
    return {
      name: { common: c.name.common, official: c.name.official },
      cca2: c.cca2, cca3: c.cca3, flag: c.flag,
      flags: { png: `https://flagcdn.com/w320/${iso2}.png`, svg: `https://flagcdn.com/${iso2}.svg` },
      capital: c.capital, region: c.region, subregion: c.subregion, latlng: c.latlng,
      languages: c.languages, currencies: c.currencies, area: c.area, borders: c.borders,
      population: population.get(c.cca3) ?? more.population ?? null,
      timezones: more.timezones || [],
    };
  });
}, { disk: true });

export async function fetchCountry({ name = '' } = {}) {
  const q = String(name).trim().toLowerCase();
  const found = (await fetchCountries()).filter((c) =>
    q && (c.name.common.toLowerCase().includes(q) || c.name.official.toLowerCase().includes(q)));
  if (!found.length) throw withStatus(404, 'No country matches that name');
  return found;
}

// ─── Landsat crop of a point ───────────────────────────────────
// Landsat passes a point about once a week, but cloudy places (the Amazon, a
// Paris winter) go months without a clear one: look back a year from the
// requested date and take the newest clear pass that has pixels.
// Returns { image: Buffer, type, date } — `date` is the real capture date.
export async function fetchLandsat({ lat, lon, date, dim } = {}) {
  const la = Number(lat), lo = Number(lon);
  if (lat === '' || lon === '' || !(Math.abs(la) <= 90) || !(Math.abs(lo) <= 180)) {
    throw withStatus(400, 'Latitude must be -90 to 90 and longitude -180 to 180');
  }
  const size = Math.min(0.5, Math.max(0.02, Number(dim) || 0.15));
  const end = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : new Date().toISOString().slice(0, 10);
  return cached(`landsat:${la}:${lo}:${end}:${size}`, 60 * MIN, async () => {
    const start = new Date(Date.parse(end) - 365 * 24 * 60 * MIN).toISOString().slice(0, 10);
    const q = new URLSearchParams({
      short_name: 'HLSL30', version: '2.0', point: `${lo},${la}`,
      temporal: `${start}T00:00:00Z,${end}T23:59:59Z`,
      sort_key: '-start_date', page_size: '20', cloud_cover: '0,40',
    });
    const found = await getJson(`https://cmr.earthdata.nasa.gov/search/granules.json?${q}`);
    const days = [...new Set((found.feed?.entry || []).map((e) => e.time_start.slice(0, 10)))];
    const h = size / 2;
    for (const day of days.slice(0, 5)) {
      const wms = new URLSearchParams({
        SERVICE: 'WMS', REQUEST: 'GetMap', VERSION: '1.1.1', STYLES: '',
        LAYERS: 'HLS_L30_Nadir_BRDF_Adjusted_Reflectance', FORMAT: 'image/jpeg', SRS: 'EPSG:4326',
        BBOX: [lo - h, la - h, lo + h, la + h].join(','), WIDTH: '1024', HEIGHT: '1024', TIME: day,
      });
      const res = await get(`https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${wms}`, { timeout: 20_000 });
      const image = Buffer.from(await res.arrayBuffer());
      // An all-black (no data) 1024² JPEG is ~6 KB.
      if (image.length > 12_000) return { image, type: 'image/jpeg', date: day };
    }
    throw withStatus(404, 'No clear Landsat pass in the year before this date');
  });
}
