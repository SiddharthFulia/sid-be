// The lookups of /osint. Each one is a file in services/osint/, and they share one
// address. What a file doesn't say about itself stands here: a new file needs a line.
//
// `limit` is what the source itself allows, and only stands where that is known.
import { tools } from '../osint/index.js';
import { entry } from './entry.js';

const PAGE = '/osint';
const MINUTE = 60, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const NAMES = 'the source answers 10 a day for this server; after that the page asks it directly';

const OF = {
  ipwho:          { part: 'network', service: 'ipwho.is', from: 'https://ipwho.is/{ip}', keep: 5 * MINUTE, tags: ['ip', 'geolocation'], what: 'Says where an IP address is, who provides it and its time zone.' },
  'ipapi-lite':   { part: 'network', service: 'ipapi.co', from: 'https://ipapi.co/{ip}/json/', keep: 5 * MINUTE, limit: 'the source answers 1,000 a day', tags: ['ip', 'geolocation'], what: 'Asks a second source where an IP address is.' },
  ipify:          { part: 'network', service: 'ipify', from: 'https://api.ipify.org?format=json', keep: MINUTE, page: null, tags: ['ip'], what: 'Gives the address of this server as other sites see it. No page calls it: /osint asks ipify itself, to show the address of the visitor.' },
  bgpview:        { part: 'network', service: 'RIPEstat', from: 'https://stat.ripe.net/data/as-overview/data.json?resource=AS{asn}', keep: 30 * MINUTE, tags: ['asn', 'bgp'], what: 'Says who holds a network number and which addresses it announces.' },
  peeringdb:      { part: 'network', service: 'PeeringDB', from: 'https://www.peeringdb.com/api/net?asn={asn}', keep: 30 * MINUTE, tags: ['asn', 'peering'], what: 'Says where a network connects to others.' },
  dnslytics:      { part: 'network', service: 'DNSlytics', from: 'https://freeapi.dnslytics.net/v1/ip2asn/{ip}', keep: 30 * MINUTE, tags: ['ip', 'asn'], what: 'Says which network an IP address belongs to.' },
  rdap:           { part: 'domain', service: 'RDAP', from: 'https://rdap.org/domain/{domain}', keep: 30 * MINUTE, tags: ['whois', 'domain'], what: 'Says who registered a domain where, and its dates.' },
  mxrecords:      { part: 'domain', service: 'Cloudflare DNS', from: 'https://cloudflare-dns.com/dns-query?name={domain}&type=MX', keep: 30 * MINUTE, tags: ['dns', 'mail'], what: 'Names the servers that take the mail of a domain.' },
  phone:          { part: 'people', tags: ['phone'], what: 'Says whether a phone number can be right and which country it is from. The server works that out alone.' },
  genderize:      { part: 'people', service: 'Genderize.io', from: 'https://api.genderize.io/?name={name}', keep: 7 * DAY, limit: NAMES, tags: ['name'], what: 'Guesses the gender behind a first name.' },
  agify:          { part: 'people', service: 'Agify.io', from: 'https://api.agify.io/?name={name}', keep: 7 * DAY, limit: NAMES, tags: ['name'], what: 'Guesses the age behind a first name.' },
  nationalize:    { part: 'people', service: 'Nationalize.io', from: 'https://api.nationalize.io/?name={name}', keep: 7 * DAY, limit: NAMES, tags: ['name'], what: 'Guesses the nationality behind a first name.' },
  binlist:        { part: 'finance', service: 'HandyAPI', from: 'https://data.handyapi.com/bin/{bin}', keep: DAY, tags: ['card'], what: 'Says which bank and country a card is from, by its first digits.' },
  coingecko:      { part: 'finance', service: 'CoinGecko', from: 'https://api.coingecko.com/api/v3/coins/{coinId}', keep: 5 * MINUTE, tags: ['crypto', 'price'], what: 'Gives the price and market value of a cryptocurrency.' },
  exchangerate:   { part: 'finance', service: 'Frankfurter', from: 'https://api.frankfurter.app/latest?from={base}&to={target}', keep: HOUR, tags: ['currency'], what: 'Gives one currency in another. The rates change once a day.' },
  fdic:           { part: 'finance', service: 'FDIC BankFind', from: 'https://banks.data.fdic.gov/api/institutions', keep: HOUR, tags: ['bank'], what: 'Finds an insured bank of the USA by name or state.' },
  wikipedia:      { part: 'knowledge', service: 'Wikipedia', from: 'https://en.wikipedia.org/api/rest_v1/page/summary/{query}', keep: 30 * MINUTE, tags: ['article'], what: 'Gives the summary and the picture of an article.' },
  wikidata:       { part: 'knowledge', service: 'Wikidata', from: 'https://www.wikidata.org/w/api.php?action=wbsearchentities&search={query}', keep: 30 * MINUTE, tags: ['entity'], what: 'Finds people, places and things with their numbers in Wikidata.' },
  openlibrary:    { part: 'knowledge', service: 'Open Library', from: 'https://openlibrary.org/api/books?bibkeys=ISBN:{isbn}', keep: DAY, tags: ['book'], what: 'Gives title, author and cover of a book by its ISBN.' },
  urban:          { part: 'knowledge', service: 'Urban Dictionary', from: 'https://api.urbandictionary.com/v0/define?term={term}', keep: HOUR, tags: ['slang'], what: 'Says what a word means in slang.' },
  'nasa-neo':     { part: 'space', service: 'NASA', from: 'https://api.nasa.gov/neo/rest/v1/feed?start_date={date}&end_date={date}', keep: HOUR, tags: ['nasa', 'asteroids'], what: 'Lists the asteroids that fly past the Earth on one day.' },
  waqi:           { part: 'environment', service: 'Open-Meteo, or WAQI if its key is set', from: 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude={lat}&longitude={lng}', keep: 5 * MINUTE, tags: ['air'], what: 'Says how clean the air of a city is right now.' },
  randomuser:     { part: 'random', service: 'randomuser.me', from: 'https://randomuser.me/api/', tags: ['person'], what: 'Makes up a person for tests: name, face and address.' },
  picsum:         { part: 'random', service: 'Lorem Picsum', from: 'https://picsum.photos/v2/list', keep: HOUR, tags: ['photos'], what: 'Lists free photos to fill a layout with.' },
  joke:           { part: 'random', service: 'icanhazdadjoke', from: 'https://icanhazdadjoke.com/', tags: ['joke'], what: 'Tells one joke, taken at random.' },
  'github-user':  { part: 'developer', service: 'GitHub', from: 'https://api.github.com/users/{user}', keep: 10 * MINUTE, tags: ['github'], what: 'Shows the public GitHub profile of anybody whose user name is typed in on /osint.' },
  'github-repo':  { part: 'developer', service: 'GitHub', from: 'https://api.github.com/repos/{owner}/{repo}', keep: 10 * MINUTE, tags: ['github'], what: 'Shows the stars, copies and topics of a public project on GitHub.' },
  nominatim:      { part: 'geo', service: 'OpenStreetMap', from: 'https://nominatim.openstreetmap.org/search?q={query}', keep: HOUR, tags: ['places'], what: 'Finds the coordinates of a place.' },
  'open-meteo':   { part: 'environment', service: 'Open-Meteo', from: 'https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lng}', keep: 5 * MINUTE, tags: ['weather'], what: 'Gives the weather now and by the hour, for any coordinates.' },
  urlscan:        { part: 'security', service: 'urlscan.io', from: 'https://urlscan.io/api/v1/search/?q={query}', keep: 5 * MINUTE, tags: ['url', 'scan'], what: 'Finds public safety scans of a website.' },
  otx:            { part: 'security', service: 'AlienVault OTX', from: 'https://otx.alienvault.com/api/v1/indicators/{type}/{indicator}/general', keep: 30 * MINUTE, tags: ['threats'], what: 'Says whether an IP address, a domain or a link is known for attacks.' },
};

const lookup = (tool) => {
  const { part = 'general', what = '', ...of } = OF[tool.name] || {};
  const params = (tool.paramSchema || []).map((p) => ({ name: p.key, type: p.type || 'text', required: !!p.required, source: p.source || 'query', example: p.placeholder || null, helper: p.helper || null }));
  const at = (source) => params.filter((p) => p.source === source);
  const asked = at('query').filter((p) => p.example).map((p) => `${p.name}=${encodeURIComponent(p.example)}`).join('&');
  const own = [`/api/osint/tool/${tool.name}`, ...at('path').map((p) => encodeURIComponent(p.example || p.name))].join('/');
  return { at: 'GET /api/osint/tool/:name', kind: `osint/${part}`, page: PAGE, ...of, what, example: `${own}${asked && `?${asked}`}`, params, route_key: `/api/osint/tool/${tool.name}`, needs_key: tool.needsKey || null, tool_name: tool.name };
};

export default [
  ...Object.values(tools).map(lookup),
  { at: 'GET /api/osint/earthquakes', kind: 'osint/geo', page: PAGE, service: 'USGS', from: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_{window}.geojson', keep: MINUTE, query: ['window=day'], example: '/api/osint/earthquakes?window=day', what: 'Lists the earthquakes of the last hour, day, week or month.' },
  { at: 'GET /api/osint/weather-alerts', kind: 'osint/environment', page: PAGE, service: 'NOAA', from: 'https://api.weather.gov/alerts/active/count', keep: 5 * MINUTE, what: 'Counts the weather warnings that are out in the USA right now.' },
  { at: 'GET /api/osint/iss', kind: 'osint/space', page: PAGE, service: 'wheretheiss.at', from: 'https://api.wheretheiss.at/v1/satellites/25544', keep: 4, what: 'Says where the space station is right now, for the lookups on /osint.' },
  { at: 'GET /api/osint/astros', kind: 'osint/space', page: PAGE, service: 'The Space Devs', from: 'https://ll.thespacedevs.com/2.3.0/expeditions/', keep: 6 * HOUR, what: 'Names the people who are in space right now, for the lookups on /osint.' },
  { at: 'GET /api/osint/tools', kind: 'osint/meta', page: PAGE, what: 'Lists all lookups with the fields each one takes.' },
].map(entry('lookups'));
