// Simulations, the maps of whole cities for the route finder, the code of the lessons, and what gets copied in the Lab.
import { LIMITS } from '../codeRun/config.js';
import { ASSIST, GROQ } from './said.js';
import { entry } from './entry.js';

const PHYSICS = '/physics', REACTOR = '/chernobyl', ROUTES = '/pathfinding';
const DAY = 86_400;
const MAP = 'OpenStreetMap, through Overpass';

const simulations = [
  { at: 'POST /api/physics/pendulum/simulate', limit: '60 seconds of movement', body: ['params!:json', 'initial!:json', 'duration:number=10', 'dt:number=0.005'], what: 'Works out how a double pendulum moves from a given start.' },
  { at: 'POST /api/physics/pendulum/phase', limit: '60 seconds of movement, 64 starts at once', body: ['params!:json', 'initials!:array', 'duration:number=8', 'dt:number=0.008'], what: 'Works out many pendulums side by side, for the picture of angle against speed.' },
  { at: 'POST /api/physics/pendulum/lyapunov', limit: '60 seconds of movement', body: ['params!:json', 'initial!:json', 'duration:number=10', 'dt:number=0.005', 'epsilon:number'], what: 'Works out how fast two almost equal pendulums drift apart.' },
].map((e) => ({ kind: 'physics/pendulum', page: PHYSICS, ...e }));

const reactor = [
  { at: 'POST /api/chernobyl/simulate', limit: '300 seconds of running, 200 steps at the desk', keep: 300, body: ['scenario=custom', 'duration:number=60', 'dt:number=0.05', 'control:array', 'initial:json', 'rod:number', 'flow:number', 'power:number', 'xenon:number'], what: 'Works out how the reactor of Chernobyl runs with the settings of the control desk.' },
  { at: 'POST /api/chernobyl/scenario/az5', keep: 300, what: 'Works out the accident of Chernobyl in 1986. It takes no settings.' },
  { at: 'GET /api/chernobyl/scenarios', what: 'Lists the ready-made runs of the Chernobyl reactor, with a text about each.' },
].map((e) => ({ kind: 'chernobyl/reactor', page: REACTOR, ...e }));

const maps = [
  { at: 'GET /api/city-graphs', part: 'list', page: [ROUTES, '/settings'], keep: 60, query: ['state'], what: 'Lists the cities of India that have a street map here, or can have one.' },
  { at: 'GET /api/city-graphs/stats', part: 'list', keep: 120, what: 'Counts the cities, places and streets of the street maps kept here. No page calls it.' },
  { at: 'GET /api/city-graphs/places', part: 'search', page: ROUTES, query: ['q!=central', 'limit:number=20', 'kind'], example: '/api/city-graphs/places?q=central', what: 'Finds a place in all cities that have a street map here. The page only asks this while no city is chosen.' },
  { at: 'GET /api/city-graphs/:slug/labels', part: 'search', page: ROUTES, keep: 300, query: ['bounds', 'zoom:number=1', 'limit:number=200'], example: '/api/city-graphs/mumbai/labels', what: 'Gives the names to write on the part of a city map that is in sight.' },
  { at: 'GET /api/city-graphs/:slug/places', part: 'search', page: ROUTES, service: MAP, query: ['q=central', 'limit:number=20', 'kind'], example: '/api/city-graphs/mumbai/places?q=central', what: 'Finds a place in one city, also when it is spelled a little wrong.' },
  { at: 'GET /api/city-graphs/:slug/meta', part: 'graph', page: ROUTES, service: MAP, example: '/api/city-graphs/mumbai/meta', what: 'Says how large the street map of a city is and how old. If there is no map yet, the server fetches it now; after 30 days it fetches it again in the background.' },
  { at: 'GET /api/city-graphs/:slug/graph.json.gz', part: 'graph', page: ROUTES, service: MAP, keep: DAY, example: '/api/city-graphs/mumbai/graph.json.gz', what: 'Sends the whole street map of a city, packed.' },
  { at: 'GET /api/city-graphs/:slug', part: 'graph', service: MAP, example: '/api/city-graphs/mumbai', what: 'Gives the street map of a city with its facts in one piece. No page calls it, because the page asks for the two parts one by one.' },
  { at: 'POST /api/city-graphs/:slug/refresh', part: 'refresh', who: 'vault', service: MAP, example: '/api/city-graphs/mumbai/refresh', what: 'Fetches the streets and places of one city again. No page calls it, because Settings renews all cities together.' },
].map(({ part, ...e }) => ({ kind: `cityGraphs/${part}`, ...e }));

export default [
  ...simulations, ...reactor, ...maps,
  { at: 'POST /api/pathfinding/recommend', kind: 'pathfinding/assist', page: ROUTES, service: GROQ, limit: ASSIST, keep: 6 * 3600, query: ['model'], body: ['city!=Mumbai', 'query!=a quiet cafe'], what: 'Proposes three to five places in a city for a wish in plain words.' },
  { at: 'POST /api/code/run', kind: 'code/run', page: '/algorithms/:slug', service: 'Our own judge. While that is not set up: Piston, a public sandbox for programs at emkc.org', keep: LIMITS.cacheMs / 1000, body: ['language!=python', 'code!=print(1)', 'stdin', 'own:json'],
    limit: `${LIMITS.sourceBytes / 1024} KB of code. On our own judge its limits count, in the sandbox ${LIMITS.perMinute} a minute and ${LIMITS.perDay} a day for one address and ${LIMITS.sitePerMinute} a minute for everybody`, what: 'Runs the code of a lesson and gives back what it prints.' },
  { at: 'POST /api/lab/copies', kind: 'lab/count', page: '/lab', limit: '60 in ten minutes for one visitor', body: ['demo!=marquee', 'kit!=vue'], what: 'Counts which code of the Lab gets copied, for the owner. Nothing about the visitor is kept.' },
].map(entry('lab'));
