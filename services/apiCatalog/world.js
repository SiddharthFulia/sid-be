// What the Science and Explore pages show, from public sources (services/nasa.js, services/spaceFeeds.js, services/launches.js).
// Two routes are open at their end. The names they know stand here one by one, so that each
// can be read and counted; what is left goes to the entry with the *.
import { entry } from './entry.js';

const MINUTE = 60, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const SCIENCE = '/science', ABOUT = '/about';
const NASA = 'NASA', COUNTRIES = 'An open list of countries on GitHub, countries.dev and the World Bank';
const nasa = (name) => ({ at: `GET /api/nasa/${name}`, service: NASA, from: `https://api.nasa.gov/${name.replace(/:(\w+)/, '{$1}')}`, keep: 10 * MINUTE });
const proxy = (name, service, from) => ({ at: `GET /api/proxy/${name}`, service, from, keep: 10 * MINUTE });

const space = [
  { ...nasa('planetary/apod'), kind: 'nasa/astronomy', page: [SCIENCE, '/science/apod'], from: 'https://science.nasa.gov/apod/', keep: 30 * MINUTE, query: ['date'], what: 'Gives the astronomy picture of the day with its text, for today or for another day.' },
  { ...nasa('neo/rest/v1/feed'), kind: 'nasa/asteroids', page: [SCIENCE, '/science/asteroids'], query: ['start_date', 'end_date'], example: '/api/nasa/neo/rest/v1/feed?start_date=2024-01-01&end_date=2024-01-02', what: 'Lists the asteroids that pass the Earth between two days.' },
  { ...nasa('DONKI/FLR'), kind: 'nasa/space-weather', page: [SCIENCE, '/science/weather'], service: 'NOAA', from: 'https://services.swpc.noaa.gov/json/edited_events.json', query: ['startDate', 'endDate'], what: 'Lists the solar flares of the last 30 days.' },
  { ...nasa('DONKI/GST'), kind: 'nasa/space-weather', page: '/science/weather', query: ['startDate', 'endDate'], what: 'Lists the storms in the magnetic field of the Earth between two days.' },
  { ...nasa('DONKI/CME'), kind: 'nasa/space-weather', page: '/science/weather', query: ['startDate', 'endDate'], what: 'Lists the clouds of particles that the sun threw out between two days.' },
  { ...nasa('EPIC/api/natural'), kind: 'nasa/imagery', page: [SCIENCE, '/science/epic'], what: 'Lists the newest photos of the whole Earth, taken from 1.5 million kilometres away.' },
  { ...nasa('EPIC/api/natural/all'), kind: 'nasa/imagery', page: '/science/epic', what: 'Lists the days for which there are photos of the whole Earth.' },
  { ...nasa('EPIC/api/natural/date/:date'), kind: 'nasa/imagery', page: '/science/epic', example: '/api/nasa/EPIC/api/natural/date/2024-10-01', what: 'Lists the photos of the whole Earth from one day.' },
  { ...nasa('planetary/earth/imagery'), kind: 'nasa/imagery', page: '/science/imagery', from: 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi', keep: HOUR, query: ['lat!:number=40.7128', 'lon!:number=-74.006', 'date', 'dim:number'], example: '/api/nasa/planetary/earth/imagery?lat=40.7128&lon=-74.006',
    what: 'Sends the newest clear satellite picture of a place, at most a year older than the day asked for.' },
  { at: 'GET /api/nasa/*', kind: 'nasa/other', service: NASA, from: 'https://api.nasa.gov/', keep: 10 * MINUTE, example: '/api/nasa/DONKI/notifications', what: "Takes every address of NASA that has no entry of its own in this guide, and asks NASA with the site's key. No page calls it." },

  { ...proxy('iss', 'wheretheiss.at', 'https://api.wheretheiss.at/v1/satellites/25544'), kind: 'proxy/space', page: [SCIENCE, '/science/satellites'], keep: 4, what: 'Says where the space station is right now, for the map on the Science pages.' },
  { ...proxy('astros', 'The Space Devs', 'https://ll.thespacedevs.com/2.3.0/expeditions/'), kind: 'proxy/space', page: [SCIENCE, '/science/satellites'], keep: 6 * HOUR, what: 'Names the people who are in space right now, for the Science pages.' },
  { ...proxy('tle', 'TLE API', 'https://tle.ivanstanojevic.me/api/tle/'), kind: 'proxy/space', page: '/science/satellites', query: ['search=ISS', 'page:number', 'page_size:number=20'], example: '/api/proxy/tle?search=ISS', what: 'Finds satellites by name, with the numbers that describe their way around the Earth.' },
  { ...proxy('fireball', 'NASA JPL', 'https://ssd-api.jpl.nasa.gov/fireball.api'), kind: 'proxy/space', page: '/science/fireballs', query: ['date-min', 'date-max'], what: 'Lists the large meteors that burned up over the Earth, with place and force.' },
  { ...proxy('eonet', NASA, 'https://eonet.gsfc.nasa.gov/api/v3/events'), kind: 'proxy/earth', page: ['/science/earth', '/osint'], query: ['limit:number=50', 'status'], example: '/api/proxy/eonet?limit=50', what: 'Lists storms, fires and volcanoes that NASA watches. The pages ask NASA themselves and come here only if that fails.' },
  { ...proxy('images', NASA, 'https://images-api.nasa.gov/search'), kind: 'proxy/nasa', page: '/science/media', query: ['q=mars', 'media_type', 'page:number', 'page_size:number'], example: '/api/proxy/images?q=mars', what: "Searches NASA's library of photos, films and sounds." },
  { ...proxy('asset', NASA, 'https://images-api.nasa.gov/asset/{id}'), kind: 'proxy/nasa', page: '/science/media', query: ['id!=PIA12235'], example: '/api/proxy/asset?id=PIA12235', what: "Lists the files that belong to one photo, film or sound in NASA's library." },
  { ...proxy('techtransfer', NASA, 'https://technology.nasa.gov/api/api/patent/{q}'), kind: 'proxy/nasa', page: '/science/tech', query: ['q=engine'], example: '/api/proxy/techtransfer?q=engine', what: "Searches the patents that NASA offers to others." },
  { ...proxy('sunrise', 'sunrise-sunset.org', 'https://api.sunrise-sunset.org/json?lat={lat}&lng={lng}'), kind: 'proxy/astronomy', query: ['lat!:number=40.7128', 'lng!:number=-74.006'], example: '/api/proxy/sunrise?lat=40.7128&lng=-74.006', what: 'Says when the sun rises and sets at a place. No page calls it.' },
];

const explore = [
  { ...proxy('launches', 'The Space Devs', 'https://ll.thespacedevs.com/2.2.0/launch/upcoming/'), kind: 'proxy/space', page: '/explore/launches', keep: HOUR, query: ['limit:number=10', 'offset:number=0'], example: '/api/proxy/launches?limit=10',
    what: 'Lists the coming rocket launches. The server fetches the next 100 every hour and all of them every six hours, however many people look.' },
  { at: 'GET /api/launch-pictures/:file', kind: 'proxy/space', page: '/explore/launches', keep: 30 * DAY, what: 'Sends a small copy of a rocket picture that this server made.' },
  { ...proxy('pokemon', 'PokeAPI', 'https://pokeapi.co/api/v2/pokemon'), kind: 'proxy/games', page: '/explore/pokedex', query: ['limit:number=151', 'offset:number'], example: '/api/proxy/pokemon?limit=151', what: 'Lists the Pokemon by their numbers.' },
  { ...proxy('pokemon-detail', 'PokeAPI', 'https://pokeapi.co/api/v2/pokemon/{id}'), kind: 'proxy/games', page: '/explore/pokedex', query: ['id!=25'], example: '/api/proxy/pokemon-detail?id=25', what: 'Gives everything about one Pokemon.' },
  { ...proxy('rickmorty', 'Rick and Morty API', 'https://rickandmortyapi.com/api/character'), kind: 'proxy/entertainment', page: '/explore/rickmorty', query: ['page:number=1', 'name', 'status', 'species'], example: '/api/proxy/rickmorty?page=1', what: 'Lists the characters of Rick and Morty.' },
  { ...proxy('rickmorty-detail', 'Rick and Morty API', 'https://rickandmortyapi.com/api/character/{id}'), kind: 'proxy/entertainment', query: ['id!=1'], example: '/api/proxy/rickmorty-detail?id=1', what: 'Gives one character of Rick and Morty. No page calls it.' },
  { ...proxy('randomdog', 'Dog CEO', 'https://dog.ceo/api/breeds/image/random/{count}'), kind: 'proxy/random', page: '/explore/dogs', keep: 0, query: ['count:number=6'], example: '/api/proxy/randomdog?count=6', what: 'Gives photos of dogs, taken at random.' },
  { ...proxy('dogbreeds', 'Dog CEO', 'https://dog.ceo/api/breeds/list/all'), kind: 'proxy/random', page: '/explore/dogs', what: 'Lists the dog breeds that there are photos of.' },
  { ...proxy('dogbreed', 'Dog CEO', 'https://dog.ceo/api/breed/{breed}/images/random/{count}'), kind: 'proxy/random', page: '/explore/dogs', keep: 0, query: ['breed!=labrador', 'count:number=6'], example: '/api/proxy/dogbreed?breed=labrador', what: 'Gives photos of one dog breed, taken at random.' },
  { ...proxy('quotes', 'ZenQuotes, from the second page on DummyJSON', 'https://zenquotes.io/api/quotes'), kind: 'proxy/random', page: '/explore/quotes', query: ['page:number=1'], what: 'Gives fifty quotes with their authors.' },
  { ...proxy('countries', COUNTRIES, 'https://cdn.jsdelivr.net/gh/mledoze/countries@master/countries.json'), kind: 'proxy/geo', page: '/explore/countries', keep: DAY, what: 'Lists all countries with their capital, languages, currency, neighbours and population.' },
  { ...proxy('country', COUNTRIES, 'https://cdn.jsdelivr.net/gh/mledoze/countries@master/countries.json'), kind: 'proxy/geo', keep: DAY, query: ['name!=France'], example: '/api/proxy/country?name=France', what: 'Finds countries by name. No page calls it, because the page searches the whole list itself.' },
  { ...proxy('memes', 'Imgflip', 'https://api.imgflip.com/get_memes'), kind: 'proxy/random', page: '/explore/memes', what: 'Lists popular meme pictures to write on.' },
  { ...proxy('mtg', 'Scryfall', 'https://api.scryfall.com/cards/search'), kind: 'proxy/games', page: '/explore/mtg', query: ['q=lightning', 'page:number=1', 'random'], example: '/api/proxy/mtg?q=lightning', what: 'Searches the Magic cards, or gives a page of them at random.' },

  { ...proxy('github-user', 'GitHub', 'https://api.github.com/users/{user}'), kind: 'proxy/developer', page: ABOUT, query: ['user'], what: 'Gives the GitHub profile that the About page shows.' },
  { ...proxy('github-repos', 'GitHub', 'https://api.github.com/users/{user}/repos'), kind: 'proxy/developer', page: ABOUT, query: ['user', 'sort=updated', 'per_page:number=6'], what: 'Lists the public projects on GitHub that the About page shows.' },
  { ...proxy('github-contributions', 'GitHub Contributions API', 'https://github-contributions-api.jogruber.de/v4/{user}'), kind: 'proxy/developer', page: ABOUT, query: ['user', 'year=last'], what: 'Says on which days there was work on GitHub and how much, for the calendar on the About page.' },
  { at: 'GET /api/proxy/*', kind: 'proxy/other', service: NASA, from: 'https://api.nasa.gov/', keep: 10 * MINUTE, example: '/api/proxy/iss', what: 'Takes every name that has no entry of its own in this guide, and asks NASA for it. No page calls it.' },
];

export default [...space, ...explore].map(entry('world'));
