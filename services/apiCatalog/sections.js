// The guide's sections, by what they are for. `order` is the order on the page.
// An entry belongs to exactly one of them (its `section`).

import { ABOUT as ALGO } from './algo.js';
import { ABOUT as ML } from './ml.js';

export const SECTIONS = [
  { id: 'people', title: 'With other people', about: 'The games of /play, where several people are in one room. The server works out every match itself, 128 steps a second, and sends each player the pictures.' },
  { id: 'games', title: 'Chess, scoreboards and accounts', about: 'The chess page with its engine, openings, puzzles and saved games, the lists of best scores of the other games, what is liked and played, and the accounts of players.' },
  { id: 'chat', title: 'Agent chat', about: 'The chat with the lead agent and its specialists: messages, saved chats, memory and documents. Everything belongs to the browser that made it.' },
  { id: 'words', title: 'Texts, voices and music', about: 'Short questions to a language model, summaries, speaking and listening, and music.' },
  { id: 'pictures', title: 'Pictures', about: 'Making pictures from a description, changing them, and making them larger or sharper.' },
  { id: 'video', title: 'Video studio', about: 'Videos made by AI, lip sync, short films, joining clips and the library of finished ones. The long work is done by the PC with the graphics card.' },
  { id: 'editor', title: 'Video editor', about: 'The editor under /ai/video/edit: uploads, projects and finished exports. Everything belongs to the browser that made it.' },
  { id: 'space3d', title: '3D and rooms at home', about: '3D models from words or a picture, a room on a short video furnished anew, and scenes to walk around in.' },
  { id: 'vision', title: 'Seeing and the live camera', about: 'Faces, objects and tattoos in a picture, and the live camera that names what it sees.' },
  { id: 'tools', title: 'Tools, codes and downloads', about: 'What the tools cannot do in the browser alone, saved QR codes, and downloads from YouTube.' },
  { id: 'lookups', title: 'Lookups', about: 'The questions of /osint to public sources: addresses, domains, numbers, places. The server asks and passes the answer on.' },
  { id: 'world', title: 'Space and the world', about: 'What the Science and Explore pages show. The server fetches it from public sources, keeps it for a while and hides the key for NASA.' },
  { id: 'lab', title: 'Lab, maps and lessons', about: 'Simulations, the maps of whole cities for route finding, and running the code of the lessons.' },
  { id: 'algo', title: 'Algorithms', about: ALGO },
  { id: 'ml', title: 'Machine learning', about: ML },
  { id: 'worker', title: 'The PC with the graphics card', about: 'How that PC gets its work and reports back. Pages never call these, and every call needs the secret of the PC.' },
  { id: 'site', title: 'The site itself', about: 'Signs of life, the login of the vault, and news about running jobs.' },
  { id: 'owner', title: 'Settings', about: 'Everything behind Settings, only for the owner. These calls are counted here and not as use by visitors.' },
].map((section, i) => ({ ...section, order: i + 1 }));
