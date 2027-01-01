// Signs of life, the login of the vault, and news about running jobs.
import { entry } from './entry.js';

const JOBS = [
  '/ai/video', '/ai/video/:id', '/ai/video/cinema/:id', '/ai/video/cinema/render/:renderId', '/ai/video/realism', '/ai/video/realism/job/:jobId', '/ai/video/realism/library',
  '/ai/video/lipsync', '/ai/video/lipsync/:id', '/ai/image', '/ai/image/:id', '/ai/audio', '/ai/audio/:id', '/ai/3d', '/ai/3d/room', '/deepfake', '/yt-dl',
];

export default [
  { at: 'GET /api/health', kind: 'health/meta', what: 'Says that the server is up and since when. No page calls it, only a script that checks the server.' },
  { at: 'GET /api/stats', kind: 'health/meta', page: ['/play', '/codex'], what: 'Says how long the server has been running, how much memory it uses, how many rooms are open, and how large the database and its last copy are. The games pages look here first to see whether somebody waits for players.' },
  { at: 'GET /api/api-catalog', kind: 'meta/catalog', page: '/settings', query: ['category'], what: 'Lists what every visitor may call. Settings only asks for it if the server has no guide yet.' },
  { at: 'POST /api/auth/vault-login', kind: 'auth/vault', page: ['/ai/image', '/deepfake', '/settings'], limit: '10 wrong tries in 15 minutes for one address', body: ['password!'], what: 'Checks the password of the vault and gives the key for everything that only the owner may do.' },
  { at: 'GET /api/auth/vault-status', kind: 'auth/vault', page: ['/deepfake', '/settings'], who: 'vault', what: 'Says whether the key of the vault is still good.' },
  { at: 'GET /api/events/job/:jobId', kind: 'events/sse', page: JOBS, what: 'Stays open and tells a page at once when its job moves on, so that the page need not keep asking. It says how far the job is, not what is in it.' },
  { at: 'GET /api/orders/:queue/:job/log', kind: 'events/orders', page: JOBS, limit: '12 open at once for one address', query: ['since:number=0'], header: ['X-Client-Key', 'X-Workspace-Key', 'X-Toolbox-Key'], example: '/api/orders/image/img_1/log', what: 'Tells whoever ordered something what became of it: that it arrived, how many are before it, that the work has begun, and how it ended. As it happens, if the page asks for a stream.' },
  { at: 'GET /api/events/stats', kind: 'events/stats', who: 'vault', what: 'Counts the pages that are waiting for news of a job right now. No page calls it.' },
].map(entry('site'));
