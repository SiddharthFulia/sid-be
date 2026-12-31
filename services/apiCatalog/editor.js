// The video editor of /ai/video/edit. Who gets what and all errors: routes/editor/index.js.
import { LIMITS } from '../editor/config.js';
import { FFMPEG } from './said.js';
import { entry } from './entry.js';

const START = '/ai/video/edit', PROJECT = '/ai/video/edit/p/:id', LIBRARY = '/ai/video/edit/library';
const MB = 1024 * 1024;
const minutes = (s) => `${s / 60} minutes`;
const n = (x) => x.toLocaleString('en-US');
const CALLS = `${n(LIMITS.callsPerMinute)} calls a minute for one address`;

export default [
  { at: 'GET /api/editor/limits', part: 'meta', page: [START, PROJECT], what: 'Says how much room and how many exports this browser has left, and whether the program that makes the videos is running.' },

  { at: 'GET /api/editor/media', page: PROJECT, what: 'Lists the clips, sounds and pictures of this browser.' },
  { at: 'POST /api/editor/media', page: PROJECT, body: ['name!', 'bytes!:number', 'fingerprint'],
    limit: `${LIMITS.maxFileBytes / MB / 1024} GB a file, ${LIMITS.maxWorkspaceBytes / MB / 1024} GB for one browser, ${LIMITS.uploadsPerDay} uploads a day`,
    what: 'Announces an upload. If the same file was started before, it goes on from there.' },
  { at: 'GET /api/editor/media/:id', page: PROJECT, what: 'Says how far one clip is: uploading, being prepared, ready or failed.' },
  { at: 'PUT /api/editor/media/:id/chunks/:index', page: PROJECT, header: ['X-Chunk-Sha256'], limit: `${LIMITS.chunkBytes / MB} MB a piece, ${n(LIMITS.chunksPerMinute)} pieces a minute for one address`, what: 'Takes one piece of an upload.' },
  { at: 'POST /api/editor/media/:id/complete', page: PROJECT, service: FFMPEG, what: 'Ends an upload. The server puts the pieces together and prepares the clip: a light copy for the editor, small pictures and the sound curve.' },
  { at: 'POST /api/editor/media/:id/clean', page: PROJECT, service: FFMPEG, limit: `${LIMITS.cleansPerDay} a day`, what: 'Makes a second sound track of a clip without the background noise.' },
  { at: 'DELETE /api/editor/media/:id', page: PROJECT, query: ['force'], what: 'Deletes a clip. If a project uses it, the page is told so first.' },

  { at: 'GET /api/editor/projects', page: START, what: 'Lists the projects of this browser.' },
  { at: 'POST /api/editor/projects', page: [START, PROJECT], limit: `${LIMITS.maxProjects} projects for one browser, ${LIMITS.projectsPerDay} new ones a day; kept ${LIMITS.keepDays} days after the last use`, body: ['title', 'doc:json'], what: 'Makes a new project.' },
  { at: 'GET /api/editor/projects/:id', page: [START, PROJECT], what: 'Opens a project with everything that belongs to it.' },
  { at: 'PUT /api/editor/projects/:id', page: [START, PROJECT], body: ['rev!:number', 'title', 'doc:json'], what: 'Saves a project. An older version never replaces a newer one.' },
  { at: 'DELETE /api/editor/projects/:id', page: START, what: 'Deletes a project.' },
  { at: 'POST /api/editor/projects/:id/duplicate', page: START, what: 'Makes a copy of a project.' },
  { at: 'PUT /api/editor/projects/:id/overlays/:key', page: PROJECT, limit: `${LIMITS.overlayBytes / MB} MB, ${n(LIMITS.overlaySide)} pixels a side`, what: 'Takes the picture of a text or drawing, so that it looks the same in the finished video.' },

  { at: 'POST /api/editor/projects/:id/renders', part: 'renders', page: PROJECT, service: FFMPEG, body: ['format=mp4', 'height:number=1080', 'quality=good', 'range:json'],
    limit: `${LIMITS.rendersPerDay} a day, ${LIMITS.rendersAtOnce} at once, ${minutes(LIMITS.maxOutputSec)} long; kept ${LIMITS.renderKeepDays} days`,
    what: 'Orders the finished video as MP4, WebM or GIF, or only its sound as MP3. A program of its own on this server makes it.' },
  { at: 'GET /api/editor/renders', page: LIBRARY, what: 'Lists the exports of this browser.' },
  { at: 'GET /api/editor/renders/:id', page: PROJECT, what: 'Says how far an export is.' },
  { at: 'POST /api/editor/renders/:id/stop', page: [PROJECT, LIBRARY], what: 'Stops an export.' },
  { at: 'DELETE /api/editor/renders/:id', page: [PROJECT, LIBRARY], what: 'Deletes an export.' },

  { at: 'GET /api/editor/files/:kind/:id/:which', page: [START, PROJECT, LIBRARY], query: ['t!'], limit: `${n(LIMITS.filesPerMinute)} a minute for one address`, what: 'Sends a clip, a picture or a finished video. It opens with a signed link that is good for 12 to 24 hours.', open: true },
].map(({ part, open, ...e }) => ({ kind: `editor/${part || e.at.split('/')[3]}`, limit: CALLS, ...e, ...(!open && { header: ['X-Workspace-Key!', ...(e.header || [])] }) })).map(entry('editor'));
