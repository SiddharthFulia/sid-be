// What the tools can't do in the browser alone (services/toolbox), saved QR codes, and downloads from YouTube.
import { laneLimit } from '../limits/lanes.js';
import { LIMITS } from '../toolbox/config.js';
import { FFMPEG } from './said.js';
import { entry } from './entry.js';

const HALL = '/tools', TOOL = '/tools/:slug', QR = '/qr', CODE = '/qr/s/:id', TUBE = '/yt-dl';
const KB = 1024, MB = 1024 * KB;
const CALLS = `${LIMITS.callsPerMinute} calls a minute for one address`;

const toolbox = [
  { at: 'GET /api/toolbox/limits', part: 'meta', page: TOOL, what: 'Says how many video and sound jobs this browser has left in the tools today, how large a file may be right now, and whether the program that does the jobs is running.' },
  { at: 'GET /api/toolbox/work', page: [HALL, TOOL], query: ['tool'], what: 'Lists the work that this browser has saved in the tools.' },
  { at: 'GET /api/toolbox/work/:id', page: [HALL, TOOL], what: 'Opens one piece of work that was saved in a tool.' },
  { at: 'PUT /api/toolbox/work/:id', page: [HALL, TOOL], body: ['tool!', 'title', 'data!:json'],
    limit: `${LIMITS.savesPerMinute} times a minute; ${LIMITS.itemBytes / KB} KB a piece, ${LIMITS.items} pieces and ${LIMITS.workBytes / MB} MB for one browser; kept ${LIMITS.workKeepDays} days after the last change`,
    what: 'Saves the work of a tool, new or over the older one.' },
  { at: 'DELETE /api/toolbox/work/:id', page: [HALL, TOOL], what: 'Deletes one piece of work that was saved in a tool.' },
  { at: 'DELETE /api/toolbox/work', page: HALL, what: 'Deletes everything the tools keep for this browser: saved work, jobs and files.' },
  { at: 'POST /api/toolbox/jobs', page: TOOL, service: FFMPEG, query: ['kind!=video-mute', 'name', 'options:json'],
    limit: `${LIMITS.maxFileBytes / MB} MB and ${LIMITS.maxSeconds / 60} minutes a file, ${LIMITS.jobsPerDay} jobs a day, ${LIMITS.jobsAtOnce} at once; results are kept ${LIMITS.resultHours} hours`,
    what: 'Takes a video or sound file and orders what shall be done with it: another format, smaller, cut, turned, faster, louder.' },
  { at: 'GET /api/toolbox/jobs', page: TOOL, what: 'Lists the video and sound jobs that this browser has ordered in the tools, and how far each one is.' },
  { at: 'GET /api/toolbox/jobs/:id', what: 'Says how far one video or sound job of the tools is. No page calls it, because the pages ask for the whole list.' },
  { at: 'DELETE /api/toolbox/jobs/:id', page: TOOL, what: 'Stops a video or sound job of the tools and removes its files.' },
  { at: 'GET /api/toolbox/files/:id', page: TOOL, query: ['t!', 'download'], limit: `${LIMITS.filesPerMinute.toLocaleString('en-US')} a minute for one address`, open: true, what: 'Sends the finished file of a video or sound job of the tools. It opens with a signed link that is good for 12 to 24 hours.' },
  { at: 'POST /api/toolbox/help', page: HALL, service: 'A small language model, from the same services as the agent chat', body: ['question!=make a pdf smaller'],
    limit: `${LIMITS.helpPerDay} a day for one browser, ${LIMITS.siteHelpPerDay} for everybody together`, what: 'Names the tools that fit a question. The question is not kept.' },
].map(({ part, open, ...e }) => ({ kind: `toolbox/${part || e.at.split('/')[3]}`, limit: CALLS, ...e, ...(!open && { header: ['X-Toolbox-Key!'] }) }));

const mine = { header: ['X-QR-Owner!'] };
const codes = [
  { at: 'POST /api/qr-saves', kind: 'qrSaves/create', page: QR, ...mine, limit: `${laneLimit('qr')}; 4,000 letters in the code, 500 KB for its picture`,
    body: ['payload!=https://example.com', 'payload_kind!=url', 'title', 'style_config:json', 'png_data_url', 'public:boolean', 'source_kind', 'source_meta:json'], what: 'Saves a QR code with its look.' },
  { at: 'GET /api/qr-saves', kind: 'qrSaves/list', page: QR, ...mine, query: ['limit:number=30', 'offset:number=0', 'source_kind'], what: 'Lists the QR codes this browser has saved.' },
  { at: 'GET /api/qr-saves/:id', kind: 'qrSaves/read', page: [QR, CODE], header: ['X-QR-Owner'], what: 'Opens a saved QR code and counts the view. Private ones only open in the browser that made them.' },
  { at: 'PATCH /api/qr-saves/:id', kind: 'qrSaves/update', page: [QR, CODE], ...mine, body: ['title', 'public:boolean'], what: 'Renames a QR code, or makes it public or private. Only the browser that made it can.' },
  { at: 'DELETE /api/qr-saves/:id', kind: 'qrSaves/delete', page: [QR, CODE], ...mine, what: 'Deletes a QR code. Only the browser that made it can.' },
];

const own = { header: ['X-Client-Key'] };
const downloads = [
  { at: 'POST /api/yt-dl', kind: 'ytdl/download', page: TUBE, ...own, service: 'The PC with the graphics card, or a download service (Cobalt)', limit: `${laneLimit('download')}; 3 at a time through the download service`,
    body: ['url!', 'format!=mp3', 'quality!=192', 'worker=home'], what: 'Orders a download from YouTube as MP3 or MP4.' },
  { at: 'GET /api/yt-dl/list', kind: 'ytdl/list', page: TUBE, ...own, query: ['status', 'page:number=1', 'pageSize:number=30'], what: 'Lists the YouTube downloads of this browser. The owner sees those of everybody.' },
  { at: 'GET /api/yt-dl/status/:id', kind: 'ytdl/status', ...own, what: 'Says how far one YouTube download is. No page calls it, because the page asks for the list.' },
  { at: 'GET /api/yt-dl/file/:id', kind: 'ytdl/stream', page: TUBE, query: ['k'], what: 'Sends a finished YouTube download and then removes it from the server.' },
  { at: 'DELETE /api/yt-dl/:id', kind: 'ytdl/library', page: TUBE, ...own, what: 'Stops a YouTube download and removes it.' },
];

export default [...toolbox, ...codes, ...downloads].map(entry('tools'));
