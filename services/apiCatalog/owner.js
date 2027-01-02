// Everything behind Settings, and the agents that only the owner may ask.
import { GROQ, STORE } from './said.js';
import { entry } from './entry.js';

const PAGE = '/settings', CLOUD = STORE, QUEUE = 'The queue for orders (RabbitMQ at CloudAMQP)';

const settings = [
  { at: 'GET /api/admin/server-stats', part: 'stats', what: 'Says how busy the server is: memory, load and how long it has been running.' },
  { at: 'GET /api/admin/db-stats', part: 'stats', what: 'Says how large the database is, how many rows each table has, and how its copies are doing: when each one was made, whether it was checked and what went wrong last.' },
  { at: 'GET /api/admin/disk-stats', part: 'stats', what: 'Says how much room is left on the disk, what our own data takes, and what the last measurement found.' },
  { at: 'POST /api/admin/disk-stats/measure', part: 'stats', limit: 'a new one after 15 minutes, or when it is asked for on purpose', body: ['again:boolean'], what: 'Starts to measure the whole disk, which can take minutes.' },
  { at: 'GET /api/admin/care', part: 'care', what: 'Says what runs on the server, which version, what on its disk can be cleaned, and what of it nothing uses any more and why.' },
  { at: 'POST /api/admin/care/open', part: 'care', limit: 'five wrong tries in 15 minutes', body: ['password!'], what: 'Takes the password of the vault once more and gives a second key for 15 minutes. Whatever changes something on the server needs it.' },
  { at: 'GET /api/admin/care/home', part: 'care', header: ['x-care-key!'], what: 'Lists what lies in the home folder of the server and in its trash, with sizes, when it was last used, and what has to stay and why.' },
  { at: 'GET /api/admin/care/judge', part: 'care', what: 'Says whether the room in which programs of visitors run is there, how old its walls are, and which compilers the setup could put there.' },
  { at: 'GET /api/admin/care/jobs', part: 'care', limit: 'the last 50', what: 'Lists what was done to the server: each cleaning, restart and deploy, with its end.' },
  { at: 'POST /api/admin/care/jobs', part: 'care', limit: 'one at a time', header: ['x-care-key!'], body: ['kind!=clean', 'ids:array', 'again:boolean', 'mode=normal', 'lookedAt', 'shown:object'], what: 'Starts a job on the server: cleaning, a restart, the newest version, something from the home folder into the trash and back, or an order for the room in which programs of visitors run. A restart waits up to two minutes for what is at work; with mode force it ends everything at once.' },
  { at: 'POST /api/admin/care/jobs/:id/force', part: 'care', header: ['x-care-key!'], example: '/api/admin/care/jobs/20270101T193500123Z-restart-0a1b2c3d/force', what: 'Ends the waiting of a restart: what is still at work is not waited for any more.' },
  { at: 'GET /api/admin/care/jobs/:id/events', part: 'care', query: ['after:number=0'], example: '/api/admin/care/jobs/20270101T193500123Z-clean-0a1b2c3d/events', what: 'Sends every line of a job on the server as it is written, until the job has ended.' },
  { at: 'GET /api/admin/mesh-stats', part: 'stats', what: 'Counts the 3D models by state and kind, and shows the last ten.' },
  { at: 'GET /api/admin/activity', part: 'stats', query: ['days:number=14'], what: 'Counts day by day what was made: videos, pictures, matches, messages and more.' },
  { at: 'GET /api/admin/lab-copies', part: 'lab', query: ['weeks:number=12'], limit: '104 weeks', what: 'Shows week by week which code of the Lab was copied.' },

  { at: 'GET /api/admin/queues', part: 'queues', service: QUEUE, keep: 5, query: ['page:number=1', 'pageSize:number=20', 'q', 'sort=messages'], what: 'Lists the queues of orders and how many orders wait in each.' },
  { at: 'POST /api/admin/queues/purge', part: 'queues', service: QUEUE, body: ['queue!'], what: 'Empties one queue of orders. The orders that wait in it are taken out, what is at work goes on.' },
  { at: 'GET /api/admin/queues/lines', part: 'queues', query: ['since:number'], what: 'Says for every line how many orders wait, are at work and have ended today, how long one takes, and what the queue service itself counts.' },
  { at: 'GET /api/admin/queues/messages', part: 'queues', limit: '50 in one answer', query: ['queue=image', 'state=failed', 'q', 'before'], what: 'Lists the orders of every line, the newest first, with their state. Programs of visitors only when their line is chosen, because they are so many.' },
  { at: 'GET /api/admin/queues/messages/:id', part: 'queues', example: '/api/admin/queues/messages/1', what: 'Shows one order: what goes to the queue, and what was ordered.' },
  { at: 'POST /api/admin/queues/messages/:id/again', part: 'queues', example: '/api/admin/queues/messages/1/again', what: 'Puts an order that failed or was taken out into its line once more.' },
  { at: 'POST /api/admin/queues/messages/:id/out', part: 'queues', example: '/api/admin/queues/messages/1/out', what: 'Takes an order out of its line. Whoever works on it is not listened to any more.' },
  { at: 'POST /api/admin/queues/lines/:queue/empty', part: 'queues', service: QUEUE, example: '/api/admin/queues/lines/mesh/empty', what: 'Empties a line: every order that waits in it is taken out. What is at work goes on.' },
  { at: 'GET /api/admin/queues/live', part: 'queues', limit: 'one look a second, however many watch', query: ['since:number', 'queue', 'state', 'q'], what: 'Sends the lines and their newest orders as they change, for as long as somebody watches.' },
  { at: 'GET /api/admin/workers', part: 'workers', what: 'Lists the programs on the PC with the graphics card and when each one was last heard of.' },

  { at: 'GET /api/admin/care/work', part: 'care', what: 'Lists what the server works on right now, how far it is, what a restart would do to it, what waits and which requests are open.' },
  { at: 'GET /api/admin/care/work/live', part: 'care', limit: 'one look a second, however many watch', what: 'Sends the same as it changes, for as long as somebody watches.' },
  { at: 'GET /api/admin/care/pc', part: 'pc', what: 'Shows what runs on the PC with the graphics card, as it said last, and whether it is on.' },
  { at: 'POST /api/admin/care/pc', part: 'pc', limit: 'one order for a program at a time, 20 in a minute', header: ['X-Care-Key!'], body: ['do!=start', 'program!=learning', 'mode=normal'], what: 'Starts, stops or restarts a program on the PC with the graphics card, or the script they all run in, in order or at once.' },
  { at: 'GET /api/admin/pc/logs', part: 'pc', limit: 'three open pages', header: ['X-Care-Key!'], query: ['program=all', 'after:number=0'], what: 'Sends the lines the programs on the PC print, live. They are not stored.' },

  { at: 'GET /api/admin/cloudinary/usage', part: 'cloud', service: CLOUD, keep: 60, what: 'Says how much room pictures and videos take in the picture store.' },
  { at: 'GET /api/admin/cloudinary/resources', part: 'cloud', service: CLOUD, limit: '100 in one answer', query: ['type=video', 'prefix=ai-videos', 'max:number=30', 'next'], what: 'Lists the files in the picture store.' },
  { at: 'POST /api/admin/cloudinary/delete', part: 'cloud', service: CLOUD, limit: '50 at once', body: ['publicIds!:array', 'resourceType=video'], what: 'Deletes the picked files from the picture store.' },

  { at: 'GET /api/admin/db/tables', part: 'db', keep: 30, query: ['refresh'], what: 'Lists the tables of the database with their columns.' },
  { at: 'GET /api/admin/db/tables/:name', part: 'db', limit: '500 rows in one answer', query: ['limit:number=50', 'offset:number=0', 'orderBy', 'order=desc'], example: '/api/admin/db/tables/jobs', what: 'Shows the rows of one table.' },
  { at: 'POST /api/admin/db/query', part: 'db', limit: 'only reading; 200 rows if the question names no number', body: ['sql!=SELECT 1'], what: 'Runs a question to the database that the owner wrote.' },
  { at: 'POST /api/admin/db/ask', part: 'db', service: GROQ, limit: 'only reading', body: ['question!', 'table'], what: 'Turns a question in plain words into one for the database and runs it. Names of players are never sent along.' },

  { at: 'POST /api/admin/keep-alive/trigger', part: 'crons', service: QUEUE, what: 'Sends a sign of life through the queue for orders right now. Otherwise this happens by itself every night.' },
  { at: 'GET /api/admin/keep-alive/status', part: 'crons', service: QUEUE, what: 'Shows the last twenty signs of life in the queue for orders, and whether somebody listens to that queue.' },
  { at: 'POST /api/admin/city-graphs/cron/trigger', part: 'crons', service: 'OpenStreetMap, through Overpass', what: 'Starts to fetch the street maps of all cities again, which takes tens of minutes. Otherwise this happens by itself on the first of every month.' },
  { at: 'GET /api/admin/city-graphs/cron/status', part: 'crons', what: 'Says how far the server is with fetching the street maps of all cities again.' },

  { at: 'GET /api/admin/api-usage', part: 'metrics', query: ['hours:number=24', 'buckets:number=24', 'category', 'minCalls:number'], limit: '30 days', what: 'Shows how often each address was called in the last hours and days, with times and errors.' },
  { at: 'GET /api/admin/api-guide', part: 'metrics', what: 'Gives this guide: every address of the server, what it does and who may call it.' },
  { at: 'GET /api/admin/api-live', part: 'metrics', what: 'Shows how much of the server was used in the last 60 minutes, and the rooms right now.' },

  { at: 'GET /api/admin/rooms', part: 'rooms', what: 'Shows the rooms of /play that are open right now, and how well the server keeps up.' },
  { at: 'GET /api/admin/rooms/matches', part: 'rooms', query: ['game', 'day', 'offset:number'], what: 'Lists the finished matches of /play, also by game or day.' },
  { at: 'POST /api/admin/rooms/matches/search', part: 'rooms', body: ['q', 'game', 'day', 'offset:number'], what: 'Finds finished matches of /play by the beginning of the name of a player.' },
  { at: 'GET /api/admin/rooms/days', part: 'rooms', query: ['from', 'to'], limit: '366 days', what: 'Counts the matches and people of /play day by day, and names the hardest hours for the server.' },
  { at: 'POST /api/admin/rooms/names', part: 'rooms', body: ['name!'], what: 'Takes a name out of all matches and rooms of /play. It says Player there from then on.' },
  { at: 'DELETE /api/admin/rooms/:id', part: 'rooms', what: 'Ends one open room of /play.' },

  { at: 'GET /api/admin/scoreboards', part: 'scoreboards', what: 'Lists the scoreboards of the games with their size and the best line of each.' },
  { at: 'GET /api/admin/scoreboards/lines', part: 'scoreboards', query: ['game', 'difficulty', 'level', 'offset:number'], limit: '50 in one answer', what: 'Shows the lines of one scoreboard, or the newest of all.' },
  { at: 'DELETE /api/admin/scoreboards/lines/:id', part: 'scoreboards', what: 'Takes one line off a scoreboard.' },
  { at: 'GET /api/admin/play-counts', part: 'games', query: ['days:number=30'], limit: '7, 30 or 90 days', example: '/api/admin/play-counts?days=30', tags: ['admin', 'games', 'plays'], what: 'Shows how often every game was liked and played and for how long, in all and for the last days.' },
  { at: 'GET /api/admin/play-counts/:game', part: 'games', query: ['days:number=30'], limit: '7, 30 or 90 days', example: '/api/admin/play-counts/tetris?days=30', tags: ['admin', 'games', 'plays'], what: 'Shows the likes, plays and time of one game, day by day.' },
].map(({ part, ...e }) => ({ kind: `admin/${part}`, page: PAGE, who: 'vault', ...e }));

const agents = [
  { at: 'GET /api/agents', part: 'meta', what: 'Lists the agents of this server and what each one takes. No page calls it.' },
  { at: 'GET /api/agents/system/context', part: 'oracle', page: PAGE, who: 'vault', what: 'Shows what the agent for questions about the server would get to read. No language model is asked.' },
  { at: 'POST /api/agents/system/stream', part: 'oracle', page: PAGE, who: 'vault', service: GROQ, body: ['message!', 'history:array', 'model'], what: 'Answers a question about the server, word by word as it is written.' },
  { at: 'POST /api/agents/system', part: 'oracle', who: 'vault', service: GROQ, body: ['question!', 'model'], what: 'Answers a question about the server in one piece. No page calls it.' },
  { at: 'POST /api/agents/:id', part: 'run', who: 'vault', service: GROQ, example: '/api/agents/db-query', what: 'Asks one agent by its name: the one for the server or the one for the database. No page calls it.' },
].map(({ part, ...e }) => ({ kind: `agents/${part}`, ...e }));

export default [...settings, ...agents].map(entry('owner'));
