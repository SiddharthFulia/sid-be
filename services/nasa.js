import { NASA_API_KEY } from '../helpers/constants.js';
import {
  fetchIss, fetchCrew, fetchCountries, fetchCountry,
  fetchApod, fetchFlares, fetchLandsat, stripApiKey, upstreamError, PROXY_UA,
} from './spaceFeeds.js';
import { fetchLaunches } from './launches.js';
import { keep, read } from './keptAnswers.js';

// Endpoints with their own caching: those whose original upstream was retired,
// served from a working source in the same shape (services/spaceFeeds.js), and
// the launches, whose source allows few calls (services/launches.js).
const FEEDS = {
  'proxy/iss': fetchIss,
  'proxy/astros': fetchCrew,
  'proxy/launches': fetchLaunches,
  'proxy/countries': fetchCountries,
  'proxy/country': fetchCountry,
  'planetary/apod': fetchApod,
  'planetary/earth/imagery': fetchLandsat,
  'DONKI/FLR': fetchFlares,
};

// In-memory cache (10 min TTL). Older answers stay for a day, for when a source fails.
const cache = new Map();
const CACHE_TTL = 10 * 60 * 1000;
const STALE_TTL = 24 * 60 * 60 * 1000;

// Sources with one answer for everybody, kept on disk as well: after a restart
// the last good one is there, however old, if the source fails.
const ON_DISK = { 'https://zenquotes.io/api/quotes': 'quotes', 'https://api.imgflip.com/get_memes': 'memes', 'https://dog.ceo/api/breeds/list/all': 'dog-breeds' };

function getCached(key) {
  const entry = cache.get(key);
  return entry && Date.now() - entry.ts <= CACHE_TTL ? entry.data : null;
}

function getStale(key) {
  const entry = cache.get(key);
  return entry && Date.now() - entry.ts <= STALE_TTL ? entry.data : null;
}

function setCache(key, data) {
  cache.delete(key); // so the newest answers are evicted last
  cache.set(key, { data, ts: Date.now() });
  // Evict old entries if cache gets too large
  if (cache.size > 200) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
}

// A page number from the address: 1 to 99999, anything else counts as none.
const wholeNumber = (v) => (/^[1-9]\d{0,4}$/.test(String(v ?? '')) ? String(v) : '');

// Third-party API mappings (CORS-blocked from frontend)
const PROXY_ROUTES = {
  'proxy/fireball': (query) => {
    let url = 'https://ssd-api.jpl.nasa.gov/fireball.api?req-loc=true';
    if (query['date-min']) url += `&date-min=${query['date-min']}`;
    if (query['date-max']) url += `&date-max=${query['date-max']}`;
    return url;
  },
  'proxy/tle': (query) => {
    const params = new URLSearchParams();
    if (query.search) params.set('search', query.search);
    params.set('page_size', query.page_size || '20');
    const page = wholeNumber(query.page);
    if (page) params.set('page', page);
    return `https://tle.ivanstanojevic.me/api/tle/?${params}`;
  },
  'proxy/eonet': (query) => {
    const params = new URLSearchParams();
    params.set('limit', query.limit || '50');
    if (query.status) params.set('status', query.status);
    return `https://eonet.gsfc.nasa.gov/api/v3/events?${params}`;
  },
  'proxy/images': (query) => {
    const params = new URLSearchParams();
    if (query.q) params.set('q', query.q);
    if (query.media_type) params.set('media_type', query.media_type);
    if (query.page) params.set('page', query.page);
    if (query.page_size) params.set('page_size', query.page_size);
    return `https://images-api.nasa.gov/search?${params}`;
  },
  // File list of one library item — search results only carry the thumbnails.
  'proxy/asset': (query) => `https://images-api.nasa.gov/asset/${encodeURIComponent(query.id)}`,
  'proxy/techtransfer': (query) => {
    const term = query.q || 'engine';
    return `https://technology.nasa.gov/api/api/patent/${encodeURIComponent(term)}`;
  },
  'proxy/pokemon': (query) => {
    const params = new URLSearchParams();
    params.set('limit', query.limit || '151');
    if (query.offset) params.set('offset', query.offset);
    return `https://pokeapi.co/api/v2/pokemon?${params}`;
  },
  'proxy/pokemon-detail': (query) => {
    return `https://pokeapi.co/api/v2/pokemon/${query.id}`;
  },
  'proxy/sunrise': (query) => {
    return `https://api.sunrise-sunset.org/json?lat=${query.lat}&lng=${query.lng}&formatted=0`;
  },
  'proxy/rickmorty': (query) => {
    const params = new URLSearchParams({ page: query.page || '1' });
    for (const key of ['name', 'status', 'species']) if (query[key]) params.set(key, query[key]);
    return `https://rickandmortyapi.com/api/character?${params}`;
  },
  'proxy/rickmorty-detail': (query) => {
    return `https://rickandmortyapi.com/api/character/${query.id}`;
  },
  'proxy/randomdog': (query) => {
    return `https://dog.ceo/api/breeds/image/random/${query.count || 6}`;
  },
  'proxy/dogbreeds': () => {
    return `https://dog.ceo/api/breeds/list/all`;
  },
  'proxy/dogbreed': (query) => {
    return `https://dog.ceo/api/breed/${query.breed}/images/random/${query.count || 6}`;
  },
  // ZenQuotes serves the same 50 quotes to everyone for hours, so later pages
  // come from DummyJSON's paged collection ({ quotes: [{ quote, author }], total }).
  'proxy/quotes': (query) => {
    const page = Math.max(1, parseInt(query.page) || 1);
    if (page > 1) return `https://dummyjson.com/quotes?limit=50&skip=${(page - 2) * 50}`;
    return 'https://zenquotes.io/api/quotes';
  },
  'proxy/memes': () => 'https://api.imgflip.com/get_memes',
  'proxy/mtg': (query) => {
    const params = new URLSearchParams();
    if (query.random === 'true') {
      // Scryfall allows 2 card requests a second, too few for a hand of single
      // /cards/random calls. One page of a random year and order gives 175.
      const pick = (list) => list[Math.floor(Math.random() * list.length)];
      params.set('q', `year=${1996 + Math.floor(Math.random() * (new Date().getFullYear() - 1996))} game:paper`);
      params.set('order', pick(['name', 'cmc', 'usd', 'edhrec', 'artist', 'set']));
      params.set('dir', pick(['asc', 'desc']));
      return `https://api.scryfall.com/cards/search?${params}`;
    }
    if (query.q) params.set('q', query.q);
    params.set('page', query.page || '1');
    return `https://api.scryfall.com/cards/search?${params}`;
  },
  // GitHub profile + repo list. Read-only public endpoints — no auth needed.
  // Frontend's GitHubHeatmap (About page) used to call api.github.com directly,
  // which leaks the upstream hostname in DevTools. Now goes through us.
  'proxy/github-user': (query) => {
    const user = encodeURIComponent(query.user || 'Sid-passion');
    return `https://api.github.com/users/${user}`;
  },
  'proxy/github-repos': (query) => {
    const user = encodeURIComponent(query.user || 'Sid-passion');
    const sort = query.sort || 'updated';
    const perPage = query.per_page || '6';
    return `https://api.github.com/users/${user}/repos?sort=${sort}&per_page=${perPage}`;
  },
  // Third-party contribution-graph aggregator (no auth, public). Used by the
  // GitHub heatmap on /about — keeps Sid-passion's contribution count visible
  // without scraping GitHub's HTML or burning an OAuth token.
  'proxy/github-contributions': (query) => {
    const user = encodeURIComponent(query.user || 'Sid-passion');
    const year = query.year || 'last';
    return `https://github-contributions-api.jogruber.de/v4/${user}?y=${year}`;
  },
};

/** Every name with an answer of its own. The catalogue has to know them all (tests/routes/catalog.test.mjs). */
export const OWN_NAMES = [...Object.keys(FEEDS), ...Object.keys(PROXY_ROUTES)];

async function fetchThirdParty(url) {
  // GitHub's REST API requires a User-Agent; setting it for everyone is
  // harmless and most public APIs prefer a real UA over Node's default.
  const res = await fetch(url, {
    headers: {
      'User-Agent': PROXY_UA,
      'Accept': 'application/json',
    },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw upstreamError(res.status, res.statusText);
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/html')) throw new Error('Upstream returned HTML — API may be down');
  return res.json();
}

export async function proxyNasa(endpoint, query = {}) {
  const feed = FEEDS[endpoint] || FEEDS[`proxy/${endpoint}`];
  if (feed) return feed(query);

  // Check if it's a third-party proxy route
  // Try with and without 'proxy/' prefix (supports both /nasa/proxy/* and /proxy/*)
  const proxyFn = PROXY_ROUTES[endpoint] || PROXY_ROUTES[`proxy/${endpoint}`];
  if (proxyFn) {
    const url = proxyFn(query);
    const cacheKey = `proxy:${url}`;

    // Skip cache for random/fresh endpoints
    const noCacheEndpoints = ['proxy/randomdog', 'proxy/dogbreed'];
    const shouldCache = !query.random && !noCacheEndpoints.includes(endpoint) && !noCacheEndpoints.includes(`proxy/${endpoint}`);

    if (shouldCache) {
      const cached = getCached(cacheKey);
      if (cached) return cached;
    }

    try {
      const data = await fetchThirdParty(url);
      if (shouldCache) setCache(cacheKey, data);
      if (ON_DISK[url]) keep(ON_DISK[url], data);
      return data;
    } catch (err) {
      const old = (shouldCache && getStale(cacheKey)) || (ON_DISK[url] && read(ON_DISK[url])?.value);
      if (old) return old;
      throw err;
    }
  }

  // NASA API proxy — append API key
  const params = new URLSearchParams(query);
  params.set('api_key', NASA_API_KEY);
  const url = `https://api.nasa.gov/${endpoint}?${params}`;
  const cacheKey = `nasa:${url}`;

  const cached = getCached(cacheKey);
  if (cached) return cached;

  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw upstreamError(res.status, res.status === 429 ? 'Rate limit reached' : res.statusText);

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new Error('NASA API returned HTML — endpoint may be down');
  }

  const data = stripApiKey(await res.json());
  setCache(cacheKey, data);
  return data;
}
