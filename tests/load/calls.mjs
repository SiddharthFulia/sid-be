// What is asked of every route while standstill.mjs looks at the event loop: something ordinary, and the largest it allows.
//
//   CALLS['GET /api/x/:id'] = (k) => [{ … }, { … }]
//
// Each entry is { path, query, headers, json | body | form, size }. What is missing comes from the catalog: the example
// address, and who may ask. `k` counts the rounds, so that no round finds the answer of the one before in a cache.
// A route of the catalog has to be in CALLS, or in LEFT_OUT with the reason (standstill.test.mjs looks).

import crypto from 'node:crypto';
import { SECRETS } from './who.mjs';

const KB = 1024, MB = 1024 * KB;
const words = (n) => 'the quiet river bends under an old stone bridge while lanterns drift past the market '.repeat(Math.ceil(n / 85)).slice(0, n);
const id24 = (i) => String(i).padStart(24, '0');
const noise = (bytes) => crypto.createHash('shake256', { outputLength: Math.min(bytes, 1 * MB) }).update('x').digest();
const fill = (bytes) => { const part = noise(MB); return Buffer.concat(Array(Math.ceil(bytes / MB)).fill(part)).subarray(0, bytes); };
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0]), PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const kept = new Map();
const once = (name, make) => { if (!kept.has(name)) kept.set(name, make()); return kept.get(name); };
const data = (type, bytes, head = JPG) => once(`${type}${bytes}`, () => `data:${type};base64,${Buffer.concat([head, fill(bytes - head.length)]).toString('base64')}`);
const photo = (bytes) => data('image/jpeg', bytes), sound = (bytes) => data('audio/mpeg', bytes, Buffer.from('ID3'));
/** Large enough, and in the order a PNG has. What it shows is noise. */
const drawing = (bytes) => { const part = (type, of) => { const size = Buffer.alloc(4); size.writeUInt32BE(of.length); return Buffer.concat([size, Buffer.from(type), of, Buffer.alloc(4)]); }; return Buffer.concat([PNG, part('IHDR', Buffer.from([0, 0, 4, 0, 0, 0, 4, 0, 8, 6, 0, 0, 0])), part('IDAT', fill(bytes)), part('IEND', Buffer.alloc(0))]); };
const form = (fields, files) => () => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.set(k, v); for (const [k, [bytes, name, type]] of Object.entries(files)) f.set(k, new Blob([once(`${name}${bytes}`, () => fill(bytes))], { type }), name); return f; };
const clip = { a: 1 }, film = (bytes) => [bytes, 'film.mp4', 'video/mp4'];

const one = (path, more = {}) => ({ path, ...more });
const large = (path, more = {}) => ({ path, size: 'largest', ...more });
const plain = () => [{}];                                          // the example of the catalog
const list = (path, ...queries) => () => [one(path), ...queries.map((q) => large(`${path.split('?')[0]}?${q}`))];
const send = (...bodies) => () => bodies.map((json, i) => ({ json, ...(i && { size: 'largest' }) }));
const ids = (kind, n, from) => Array.from({ length: n }, (_, i) => `${kind}-${from + i}`);

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const ROUND = 'Nf3 Nf6 Ng1 Ng8', pgn = (chars) => { let s = ''; for (let i = 1; s.length < chars - 40; i += 2) s += `${i}. Nf3 Nf6 ${i + 1}. Ng1 Ng8 `; return `[Event "x"]\n\n${s}*`; };
const pendulum = { L1: 1, L2: 1, m1: 1, m2: 1, g: 9.81 }, hanging = { t1: 2, t2: 1, w1: 0, w2: 0 };
/** The first three are the largest ones, the others have 3 MB of roads and 1500 places. */
const city = (k, has) => has.cities[3 + k % (has.cities.length - 3)];
const clips = (n) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, type: 'media', mediaId: id24(1), start: i, in: 0, out: 1, name: words(60), keys: { x: Array.from({ length: 20 }, (_, t) => ({ t, v: 0.1 })) } }));
const doc = (n) => once(`doc${n}`, () => ({ v: 1, width: 1920, height: 1080, fps: 30, markers: [], bin: [], tracks: [{ id: 'v1', kind: 'visual', clips: clips(n) }] }));
const saves = (n, size, rev = 0) => ({ changes: Array.from({ length: n }, (_, i) => ({ key: `codex.game${i}.times`, value: JSON.stringify({ text: words(size) }), rev })) });
const results = (n) => ({ results: Array.from({ length: n }, (_, i) => ({ game: 'tetris', difficulty: 'Easy', level: '', kind: 'points', value: 100 + i, seconds: 60 })) });
const signed = (sid) => { const ts = String(Date.now()); return { 'x-timestamp': ts, 'x-signature': crypto.createHmac('sha256', SECRETS.GPU_WORKER_TOKEN).update(`${sid}:${ts}`).digest('hex') }; };
const talk = (n, chars) => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: words(chars) }));
const MATCH = 'this-browser-has-no-session';
const outside = (...queries) => (k) => queries.map((query, i) => ({ query: `${query}${query ? '&' : ''}round=${k}`, ...(i && { size: 'largest' }) }));

export const CALLS = {
  // ── Chess ──
  'POST /api/chess/play': send({ fen: START, elo: 1500, thinkMs: 50 }),
  'POST /api/chess/analyze': send({ fen: START, multiPv: 1, depth: 4, thinkMs: 50 }, { fen: START, multiPv: 5, depth: 30, thinkMs: 200 }),
  'POST /api/chess/best-move': send({ fen: START, depth: 4, thinkMs: 50 }),
  'POST /api/chess/variant/play': send({ variant: 'koth', fen: START }, { variant: 'atomic', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', options: { depth: 4, thinkMs: 1000 } }),
  'GET /api/chess/status': plain,
  'GET /api/chess/games': list('/api/chess/games', 'limit=200', 'limit=200&offset=5000', 'limit=200&result=1-0&variant=standard'),
  'POST /api/chess/games': send({ pgn: pgn(2000), fen: START, name: 'One' }, { pgn: pgn(99_000), fen: START, name: 'Long', movesUci: 'g1f3 g8f6 '.repeat(900) }),
  'POST /api/chess/games/bulk': () => [{ json: { collection: 'Few', games: Array(5).fill({ pgn: pgn(2000), fen: START }) } }, { size: 'largest', json: once('bulk', () => ({ collection: 'Many', games: Array(500).fill({ pgn: pgn(9800), fen: START }) })) }],
  'GET /api/chess/games/:id': (k) => [one(`/api/chess/games/${k + 1}`)],
  'PATCH /api/chess/games/:id': (k) => [{ path: `/api/chess/games/${k + 1}`, json: { name: 'Renamed' } }],
  'DELETE /api/chess/games/:id': (k) => [one(`/api/chess/games/${100 + k}`)],
  'GET /api/chess/openings': list('/api/chess/openings?q=sicilian', 'q=e&limit=200', 'page=40&limit=100'),
  'GET /api/chess/openings/:slug': plain,
  'GET /api/chess/openings/explorer': plain,
  'POST /api/chess/openings/identify': send({ moves: ['e4', 'c5', 'Nf3'] }, { moves: Array(200).fill('Nf3') }),
  'GET /api/chess/openings/identify': () => [{}, large(`/api/chess/openings/identify?moves=${Array(200).fill('Nf3').join(',')}`)],
  'POST /api/chess/matches': send({ whiteName: 'Ada' }),
  'GET /api/chess/matches/lobby/live': plain,
  'POST /api/chess/matches/:id/join': () => [{ path: '/api/chess/matches/match-9/join', json: { blackName: 'Ben' } }],
  'GET /api/chess/matches/:id': () => [one('/api/chess/matches/match-0?session=white-0')],
  'POST /api/chess/matches/:id/move': () => [{ path: '/api/chess/matches/match-0/move', json: { session: 'white-0', uci: 'e2e4' } }],
  'POST /api/chess/matches/:id/resign': (k) => [{ path: `/api/chess/matches/match-${k + 20}/resign`, json: { session: `white-${k + 20}` } }],
  'POST /api/chess/matches/:id/takeback/request': () => [{ path: '/api/chess/matches/match-0/takeback/request', json: { session: 'white-0', plyToRevertTo: 1 } }],
  'POST /api/chess/matches/:id/takeback/accept': () => [{ path: '/api/chess/matches/match-0/takeback/accept', json: { session: 'black-0' } }],
  'POST /api/chess/matches/:id/takeback/decline': () => [{ path: '/api/chess/matches/match-0/takeback/decline', json: { session: 'black-0' } }],
  'GET /api/chess/puzzles/users': plain,
  'POST /api/chess/puzzles/users': (k) => [{ json: { name: `Solver of round ${k}` } }],
  'DELETE /api/chess/puzzles/users/:id': (k) => [one(`/api/chess/puzzles/users/${300 + k}`)],
  'GET /api/chess/puzzles/next': (k) => ['easy', 'medium', 'hard'].map((d) => one(`/api/chess/puzzles/next?userId=${1 + k % 3}&difficulty=${d}`)),
  'POST /api/chess/puzzles/attempt': (k) => [{ json: { userId: 1, puzzleId: `p${(k * 77 + 5).toString(36)}`, success: true, attemptsUsed: 1, difficulty: 'easy' } }],
  'GET /api/chess/puzzles/stats': plain,
  'GET /api/chess/puzzles/stats/global': plain,

  // ── Games and players ──
  'GET /api/games/board': () => ['tetris', 'minesweeper', 'sudoku'].flatMap((g) => [one(`/api/games/board?game=${g}&difficulty=Easy&span=week`), one(`/api/games/board?game=${g}&difficulty=Easy&span=ever`)]),
  'POST /api/games/board': () => [{ json: { game: 'tetris', difficulty: 'Easy', figure: 'ines', value: 900, seconds: 90 } }],
  'DELETE /api/games/board': plain,
  'GET /api/games/scores': list('/api/games/scores?difficulty=hard', 'limit=100', 'difficulty=easy&limit=100'),
  'POST /api/games/scores': send({ playerName: 'runner', score: 1000, distance: 900, difficulty: 'hard' }),
  'GET /api/games/counts': plain,
  'POST /api/games/like': send({ game: 'tetris', on: true }),
  'POST /api/games/played': (k) => [{ json: { game: 'tetris', seconds: 90, round: `round-of-the-standstill-${k}`.padEnd(32, '0') } }],
  'POST /api/player/join': (k) => [{ headers: { cookie: 'sid_player=none' }, json: { id: `standstill${Date.now().toString(36)}${k}`, name: 'Ada', password: 'a long enough password' } }],
  'POST /api/player/login': () => [{ headers: { cookie: 'sid_player=none' }, json: { id: 'standstill', password: 'a long enough password' } }],
  'POST /api/player/recover': () => [{ headers: { cookie: 'sid_player=none' }, json: { id: 'standstill', code: 'AAAA-BBBB-CCCC-DDDD', password: 'a long enough password' } }],
  'POST /api/player/logout': () => [{ headers: { cookie: 'sid_player=none' }, json: {} }],
  'GET /api/player/me': plain,
  'PATCH /api/player/me': send({ name: 'Ada', figure: 'ines' }),
  'DELETE /api/player/me': send({ password: 'a wrong password' }),
  'POST /api/player/password': send({ old: 'a long enough password', password: 'a long enough password' }),
  'POST /api/player/code': send({ password: 'a long enough password' }),
  'PUT /api/player/saves': (k) => [{ json: { changes: [{ key: 'golf-best', value: '3', rev: k }] } }, { size: 'largest', json: saves(100, 12_000, k) }],
  'GET /api/player/saves': plain,
  'PUT /api/player/results': () => [{ json: results(1) }, { size: 'largest', json: results(200) }],
  'GET /api/player/results': plain,
  'GET /api/player/export': plain,
  'GET /api/player/counts': plain,
  'POST /api/player/like': send({ game: 'tetris', on: true }),
  'GET /api/admin/players': list('/api/admin/players', 'sort=seen', 'sort=time'),
  'POST /api/admin/players/search': send({ q: 'somebody77' }, { q: 'o' }),
  'GET /api/admin/players/summary': plain,
  'GET /api/admin/players/:no': plain,
  'DELETE /api/admin/players/:no': (k) => [one(`/api/admin/players/${500 + k}`)],

  // ── Chat of the agents ──
  'GET /api/swarm/status': plain,
  'POST /api/swarm/messages': (k) => [{ json: { text: 'Hello' } }, { size: 'largest', json: { text: words(7900), imageDataUrl: photo(7.9 * MB), docs: Array.from({ length: 3 }, (_, i) => ({ title: `Attached ${k} ${i}`, text: words(59_000) })) } }],
  'GET /api/swarm/chats': plain,
  'GET /api/swarm/chats/:chatId': () => [one('/api/swarm/chats/chat-5'), large('/api/swarm/chats/chat-0')],
  'PATCH /api/swarm/chats/:chatId': () => [{ path: '/api/swarm/chats/chat-5', json: { title: 'New title', pinned: true } }],
  'DELETE /api/swarm/chats/:chatId': (k) => [one(`/api/swarm/chats/chat-${50 + k}`)],
  'GET /api/swarm/runs/:runId/events': () => [{ path: '/api/swarm/runs/run-1/events', stream: true }],
  'GET /api/swarm/runs/:runId/trace': () => [one('/api/swarm/runs/run-1/trace')],
  'POST /api/swarm/runs/:runId/stop': () => [one('/api/swarm/runs/run-1/stop')],
  'GET /api/swarm/memory': plain,
  'POST /api/swarm/memory': (k) => [{ json: { text: `Remember the number ${k}` } }],
  'PATCH /api/swarm/memory/:memoryId': () => [{ path: '/api/swarm/memory/memory-1', json: { text: 'Changed' } }],
  'DELETE /api/swarm/memory/:memoryId': (k) => [one(`/api/swarm/memory/memory-${100 + k}`)],
  'GET /api/swarm/documents': list('/api/swarm/documents', 'q=river', 'q=the%20old%20stone%20bridge%20lanterns'),
  'POST /api/swarm/documents': (k) => [{ json: { title: 'Small', content: words(500) } }, { size: 'largest', json: { title: `Large ${k}`, content: words(59_000) } }],
  'GET /api/swarm/documents/:docId': () => [one('/api/swarm/documents/doc-30'), large('/api/swarm/documents/doc-3')],
  'PUT /api/swarm/documents/:docId': (k) => [{ path: `/api/swarm/documents/doc-${4 + k}`, size: 'largest', json: { title: 'Changed', content: words(58_000), baseVersion: 1 } }],
  'DELETE /api/swarm/documents/:docId': (k) => [one(`/api/swarm/documents/doc-${80 + k}`)],
  'GET /api/swarm/documents/:docId/versions': () => [large('/api/swarm/documents/doc-0/versions')],
  'POST /api/swarm/documents/:docId/restore': () => [{ path: '/api/swarm/documents/doc-0/restore', json: { version: 3 } }],

  // ── Words, pictures, sound and films ──
  'POST /api/groq': send({ message: 'Hello' }, { message: words(8000), history: talk(20, 4000) }),
  'POST /api/ai/prompt-coach': send({ idea: 'a cat on a roof', family: 'sdxl' }),
  'POST /api/summarize': () => [{ json: { text: words(4000) } }, { size: 'largest', json: once('long', () => ({ text: words(1.9 * MB) })) }],
  'POST /api/tts': send({ text: 'Good evening' }),
  'POST /api/stt': () => [{ json: { dataUrl: sound(300 * KB) } }, { size: 'largest', json: { dataUrl: sound(25 * MB - 3) } }],
  'POST /api/music/generate': send({ prompt: 'soft piano', duration: 8 }),
  'POST /api/audio': () => [{ json: { kind: 'music', prompt: 'soft piano' } }, { size: 'largest', json: { kind: 'voice-clone', prompt: 'Hello', referenceAudioDataUrl: sound(36 * MB) } }],
  'GET /api/audio/status/:jobId': () => [one('/api/audio/status/audio-1')],
  'GET /api/audio/list': list('/api/audio/list?limit=24', 'limit=500', 'limit=100&page=10'),
  'DELETE /api/audio/:jobId': (k) => [one(`/api/audio/audio-${30 + k}`)],
  'POST /api/audio/bulk': (k) => [{ json: { action: 'delete', ids: ids('audio', 3, 40 + k * 5) } }, { size: 'largest', json: { action: 'delete', ids: ids('audio', 50, 60 + k * 50) } }],
  'POST /api/generate-image': send({ prompt: 'a red fox in the snow' }),
  'POST /api/image-edit': () => [{ json: { image: photo(300 * KB), prompt: 'make it blue' } }, { size: 'largest', json: { image: photo(2 * MB), prompt: 'make it blue' } }],
  'GET /api/image-tools': plain,
  'POST /api/image-enhance': () => [{ json: { prompt: 'a fox', type: 'fast' } }, { size: 'largest', json: { prompt: 'a fox', dataUrl: photo(7.9 * MB), type: 'quality' } }],
  'GET /api/image-enhance/status/:imageId': () => [one('/api/image-enhance/status/image-3')],
  'GET /api/image-enhance/list': list('/api/image-enhance/list?limit=24', 'limit=500&visibility=all', 'limit=100&page=20&type=fast'),
  'DELETE /api/image-enhance/:imageId': (k) => [one(`/api/image-enhance/image-${300 + k}`)],
  'POST /api/image-enhance/bulk': (k) => [{ size: 'largest', json: { action: 'make-public', ids: ids('image', 100, 200 + k * 100) } }],
  'POST /api/ai-video/generate': send({ prompt: 'a cat', provider: 'optimized' }),
  'GET /api/ai-video/status/:jobId': () => [one('/api/ai-video/status/job-3')],
  'GET /api/ai-video/today': plain,
  'GET /api/ai-video/list': list('/api/ai-video/list?limit=12', 'limit=500', 'limit=100&page=20&inflight=1'),
  'GET /api/ai-video/jobs': list('/api/ai-video/jobs?limit=24', 'limit=500', 'limit=100&page=20&status=failed'),
  'GET /api/ai-video/providers': plain,
  'POST /api/ai-video/upload-image': () => [{ json: { dataUrl: photo(1 * MB) } }, { size: 'largest', json: { dataUrl: photo(24.9 * MB) } }],
  'DELETE /api/ai-video/:videoId': (k) => [one(`/api/ai-video/video-${300 + k}`)],
  'POST /api/ai-video/bulk': (k) => [{ size: 'largest', json: { action: 'make-public', ids: ids('video', 100, 400 + k * 100) } }],
  'POST /api/lipsync': () => [{ json: { audioDataUrl: sound(300 * KB), portraitDataUrl: photo(300 * KB) } }, { size: 'largest', json: { audioDataUrl: sound(30 * MB), portraitDataUrl: photo(6 * MB) } }],
  'GET /api/lipsync/status/:jobId': () => [one('/api/lipsync/status/lipsync-1')],
  'GET /api/lipsync/list': list('/api/lipsync/list?limit=24', 'limit=500'),
  'DELETE /api/lipsync/:jobId': (k) => [one(`/api/lipsync/lipsync-${30 + k}`)],
  'POST /api/lipsync/bulk': (k) => [{ size: 'largest', json: { action: 'delete', ids: ids('lipsync', 60, 60 + k * 60) } }],
  'POST /api/cinema': send({ masterPrompt: 'a harbour at dusk', shotCount: 4 }, { masterPrompt: words(4000), shotCount: 12 }),
  'GET /api/cinema/status/:projectId': () => [one('/api/cinema/status/project-3')],
  'GET /api/cinema/list': list('/api/cinema/list?limit=24', 'limit=500'),
  'PATCH /api/cinema/:projectId': () => [{ path: '/api/cinema/project-3', json: { shotPrompts: Array(6).fill(words(300)) } }],
  'DELETE /api/cinema/:projectId': (k) => [one(`/api/cinema/project-${30 + k}`)],
  'POST /api/cinema/bulk': (k) => [{ size: 'largest', json: { action: 'delete', ids: ids('project', 20, 40 + k * 20) } }],
  'POST /api/cinema/:projectId/shots/:shotIndex/review': () => [{ path: '/api/cinema/project-3/shots/0/review', json: { currentPrompt: 'a boat' } }],
  'POST /api/cinema/:projectId/shots/:shotIndex/fix-action': () => [{ path: '/api/cinema/project-3/shots/0/fix-action', json: {} }],
  'POST /api/cinema/:projectId/render': () => [{ path: '/api/cinema/project-6/render', json: { provider: 'optimized' } }],
  'GET /api/cinema/renders': list('/api/cinema/renders?pageSize=24', 'pageSize=200', 'projectId=project-1&pageSize=200'),
  'GET /api/cinema/render/:renderId': () => [one('/api/cinema/render/render-1')],
  'GET /api/cinema/render/:renderId/logs': () => [one('/api/cinema/render/render-1/logs'), large('/api/cinema/render/render-1/logs?limit=5000')],
  'PATCH /api/cinema/render/:renderId': () => [{ path: '/api/cinema/render/render-2', json: { phase: 'done' } }],
  'POST /api/cinema/render/:renderId/resume': () => [one('/api/cinema/render/render-7/resume')],
  'POST /api/cinema/render/:renderId/cancel': () => [one('/api/cinema/render/render-11/cancel')],
  'DELETE /api/cinema/render/:renderId': (k) => [one(`/api/cinema/render/render-${200 + k}`)],
  'GET /api/cinema/disk-stats': plain,
  'POST /api/combine': send({ sources: [{ kind: 'url', url: 'https://res.cloudinary.com/test/video/upload/a.mp4' }, { kind: 'url', url: 'https://res.cloudinary.com/test/video/upload/b.mp4' }], title: 'Two' }),
  'POST /api/combine/upload': () => [{ form: form({}, { file: film(200 * KB) }) }, { size: 'largest', form: form({}, { file: film(40 * MB) }) }],
  'GET /api/combine/list': list('/api/combine/list', 'pageSize=100&visibility=all', 'pageSize=100&page=10'),
  'GET /api/combine/status/:id': () => [one('/api/combine/status/3')],
  'GET /api/combine/file/:id': () => [one('/api/combine/file/5')],
  'DELETE /api/combine/:id': (k) => [one(`/api/combine/${10 + k}`)],
  'POST /api/deepfake/generate': () => [{ json: { kind: 'face-swap', sourceFaceDataUrl: photo(300 * KB), targetImageDataUrl: photo(300 * KB) } }, { size: 'largest', json: { kind: 'face-swap', sourceFaceDataUrl: photo(18 * MB), targetImageDataUrl: photo(18 * MB) } }],
  'GET /api/deepfake/status/:jobId': () => [one('/api/deepfake/status/deepfake-1')],
  'GET /api/deepfake/list': list('/api/deepfake/list', 'pageSize=500'),
  'GET /api/job-logs/:lane/:jobId': () => [one('/api/job-logs/video/job-5'), large('/api/job-logs/video/job-5?limit=5000')],
  'POST /api/edit/upload': () => [{ form: form({ title: 'Mine' }, { video: film(200 * KB) }) }, { size: 'largest', form: form({ title: 'Mine' }, { video: film(60 * MB) }) }],
  'POST /api/edit/process': () => [{ form: form({ segments: '[{"trimStart":0,"trimEnd":2,"clipIndex":0}]', durationSec: '2' }, { clips: film(200 * KB) }) }],
  'GET /api/edit/list': plain,
  'GET /api/edit/file/:name': (k, has) => [one(`/api/edit/file/${has.edit[k]}.mp4`)],
  'GET /api/edit/poster/:name': (k, has) => [one(`/api/edit/poster/${has.edit[k]}.jpg`)],
  'DELETE /api/edit/:id': (k, has) => [one(`/api/edit/${has.edit[10 + k]}`)],
  'POST /api/edit/bulk-delete': (k, has) => [{ size: 'largest', json: { ids: has.edit.slice(20 + k * 50, 70 + k * 50) } }],
  'POST /api/realism/enrich-prompt': send({ base: 'a street at night' }, { base: words(5000) }),
  'GET /api/realism/presets': plain,
  'POST /api/realism/save-from-url': send({ url: 'https://res.cloudinary.com/test/video/upload/a.mp4', title: 'Kept' }),
  'GET /api/realism/list': plain,
  'GET /api/realism/file/:name': (k, has) => [one(`/api/realism/file/${has.realism[k]}.mp4`)],
  'GET /api/realism/poster/:name': (k, has) => [one(`/api/realism/poster/${has.realism[k]}.jpg`)],
  'DELETE /api/realism/:id': (k, has) => [one(`/api/realism/${has.realism[10 + k]}`)],

  // ── The video editor ──
  'GET /api/editor/limits': plain,
  'GET /api/editor/media': plain,
  'POST /api/editor/media': (k) => [{ json: { name: `film ${k}.mp4`, bytes: 4 * MB, fingerprint: `of-round-${k}` }, keep: 'upload' }],
  'GET /api/editor/media/:id': () => [one(`/api/editor/media/${id24(1)}`)],
  'PUT /api/editor/media/:id/chunks/:index': (_k, has) => [{ path: `/api/editor/media/${has.upload ?? id24(1)}/chunks/0`, size: 'largest', body: once('part', () => Buffer.concat([Buffer.from('\0\0\0\x18ftypisom\0\0\x02\0isommp42', 'latin1'), fill(4 * MB - 24)])), type: 'application/octet-stream' }],
  'POST /api/editor/media/:id/complete': (_k, has) => [one(`/api/editor/media/${has.upload ?? id24(1)}/complete`)],
  'POST /api/editor/media/:id/clean': () => [one(`/api/editor/media/${id24(2)}/clean`)],
  'DELETE /api/editor/media/:id': (k) => [one(`/api/editor/media/${id24(200 + k)}?force=1`)],
  'GET /api/editor/projects': plain,
  'POST /api/editor/projects': send({ title: 'New', doc: doc(3) }),
  'GET /api/editor/projects/:id': () => [one(`/api/editor/projects/${id24(1)}`), large(`/api/editor/projects/${id24(0)}`)],
  'PUT /api/editor/projects/:id': (k) => [{ path: `/api/editor/projects/${id24(0)}`, size: 'largest', json: { rev: 1 + k, doc: doc(500) } }],
  'DELETE /api/editor/projects/:id': (k) => [one(`/api/editor/projects/${id24(20 + k)}`)],
  'POST /api/editor/projects/:id/duplicate': () => [large(`/api/editor/projects/${id24(0)}/duplicate`)],
  'PUT /api/editor/projects/:id/overlays/:key': (k) => [{ path: `/api/editor/projects/${id24(1)}/overlays/title${k}`, size: 'largest', body: once('title', () => drawing(3 * MB)), type: 'image/png' }],
  'POST /api/editor/projects/:id/renders': () => [{ path: `/api/editor/projects/${id24(0)}/renders`, size: 'largest', json: { format: 'mp4', height: 1080, quality: 'good' } }],
  'GET /api/editor/renders': plain,
  'GET /api/editor/renders/:id': () => [one(`/api/editor/renders/${id24(1)}`)],
  'POST /api/editor/renders/:id/stop': () => [one(`/api/editor/renders/${id24(3)}/stop`)],
  'DELETE /api/editor/renders/:id': (k) => [one(`/api/editor/renders/${id24(100 + k)}`)],
  'GET /api/editor/files/:kind/:id/:which': () => [one(`/api/editor/files/m/${id24(1)}/proxy?t=wrong`)],

  // ── 3D, rooms and cameras ──
  'POST /api/ai/scene': send({ prompt: 'a lighthouse on a rock' }),
  'POST /api/mesh/generate': send({ prompt: 'a wooden chair', model: 'shap-e' }),
  'GET /api/mesh/status/:jobId': () => [one('/api/mesh/status/mesh-1')],
  'GET /api/mesh/list': list('/api/mesh/list?pageSize=24', 'pageSize=500'),
  'GET /api/mesh/file/:jobId': (k) => [one(`/api/mesh/file/mesh-${k + 1}`), large('/api/mesh/file/mesh-0')],
  'DELETE /api/mesh/:jobId': (k) => [one(`/api/mesh/mesh-${50 + k}`)],
  'POST /api/room/analyze': () => [{ form: form({}, { video: film(200 * KB) }) }, { size: 'largest', form: form({}, { video: film(40 * MB) }) }],
  'POST /api/room/render': send({ jobId: 'room-1', pickedItems: [{ label: 'sofa' }] }),
  'GET /api/room/status/:jobId': () => [one('/api/room/status/room-1')],
  'DELETE /api/room/:jobId': (k) => [one(`/api/room/room-${30 + k}`)],
  'GET /api/splat-sample/:slug': plain,
  ...Object.fromEntries(['POST /api/gemini/vision', 'POST /api/face-analyze', 'POST /api/detect-objects'].map((at) => [at, () => [{ json: { image: photo(300 * KB) } }, { size: 'largest', json: { image: photo(2 * MB) } }]])),
  'GET /api/face-health': plain,
  ...Object.fromEntries(['POST /api/vision/deep-analyze', 'POST /api/vision/extract-subject', 'POST /api/tattoo/analyze'].map((at) => [at, () => [{ form: form({}, { image: [300 * KB, 'a.jpg', 'image/jpeg'] }) }, { size: 'largest', form: form({}, { image: [7.9 * MB, 'a.jpg', 'image/jpeg'] }) }]])),
  'GET /api/vision/health': plain,
  'GET /api/tattoo/health': plain,
  'POST /api/sentinel/sessions': () => [{ json: { mode: 'upload' }, keep: 'session' }],
  'POST /api/sentinel/sessions/:id/upload-chunk': (k, has) => [
    { path: `/api/sentinel/sessions/${has.session ?? 'session-1'}/upload-chunk`, headers: { 'x-chunk-index': '0', 'x-total-chunks': '2', 'x-filename': 'a.mp4' }, size: 'largest', form: form({}, { chunk: film(60 * MB) }) },
    { path: `/api/sentinel/sessions/${has.session ?? 'session-1'}/upload-chunk`, headers: { 'x-chunk-index': '1', 'x-total-chunks': '2', 'x-filename': 'a.mp4' }, size: 'largest', form: form({}, { chunk: film(60 * MB) }) },
    { path: '/api/sentinel/sessions/session-many/upload-chunk', headers: { 'x-chunk-index': String(4000 + k), 'x-total-chunks': '4096', 'x-filename': 'a.mp4' }, size: 'largest', form: form({}, { chunk: film(64 * KB) }) },
  ],
  'GET /api/sentinel/sessions/:id/video': (_k, has) => [one(`/api/sentinel/sessions/${has.session ?? 'session-1'}/video`, { headers: { range: 'bytes=0-65535' } })],
  'POST /api/sentinel/sessions/:id/start': (_k, has) => [one(`/api/sentinel/sessions/${has.session ?? 'session-1'}/start`)],
  'POST /api/sentinel/sessions/:id/stop': (_k, has) => [one(`/api/sentinel/sessions/${has.session ?? 'session-1'}/stop`)],
  'GET /api/sentinel/sessions/:id': (_k, has) => [one(`/api/sentinel/sessions/${has.session ?? 'session-1'}`)],
  'DELETE /api/sentinel/sessions/:id': (k, has) => [one(`/api/sentinel/sessions/${has.session ?? 'session-1'}`), large(`/api/sentinel/sessions/${k === 2 ? 'session-many' : `session-${k + 20}`}`, { who: k === 2 ? '' : 'vault' })],
  'GET /api/sentinel/recordings': list('/api/sentinel/recordings', 'limit=200', 'limit=200&offset=1500'),
  'GET /api/sentinel/recordings/:id': () => [one('/api/sentinel/recordings/recording-1')],
  'DELETE /api/sentinel/recordings/:id': (k) => [one(`/api/sentinel/recordings/recording-${100 + k}`, { who: 'vault' })],
  'POST /api/sentinel/faces': () => [{ size: 'largest', form: form({ name: 'Ada' }, { photos: [5 * MB, 'a.jpg', 'image/jpeg'] }) }],
  'GET /api/sentinel/faces': plain,
  'GET /api/sentinel/faces/photo/:file': () => [one('/api/sentinel/faces/photo/none.jpg')],
  'DELETE /api/sentinel/faces/:id': (k) => [one(`/api/sentinel/faces/face-${10 + k}`)],
  'GET /api/sentinel/status': plain,
  'PATCH /api/sentinel/worker/sessions/:id': () => [
    { path: '/api/sentinel/worker/sessions/session-2', headers: signed('session-2'), json: { status: 'processing', progress: 0.5 } },
    { path: '/api/sentinel/worker/sessions/session-2', headers: signed('session-2'), size: 'largest', json: once('tracks', () => ({ status: 'done', summary: { tracks: Array.from({ length: 60_000 }, (_, i) => ({ t: i / 30, id: i % 40, box: [0.1, 0.2, 0.3, 0.4], label: 'person', score: 0.91 })) } })) },
  ],

  // ── Tools ──
  'GET /api/toolbox/limits': plain,
  'GET /api/toolbox/work': list('/api/toolbox/work', 'tool=json'),
  'GET /api/toolbox/work/:id': () => [one('/api/toolbox/work/work-0000000001'), large('/api/toolbox/work/work-0000000000')],
  'PUT /api/toolbox/work/:id': (k) => [{ path: `/api/toolbox/work/work-${String(k + 1).padStart(10, '0')}`, size: 'largest', json: { tool: 'json', title: 'Large', data: { text: words(250_000) } } }],
  'DELETE /api/toolbox/work/:id': (k) => [one(`/api/toolbox/work/work-${String(100 + k).padStart(10, '0')}`)],
  'DELETE /api/toolbox/work': () => [{ headers: { 'x-toolbox-key': '1'.repeat(32) } }],
  'POST /api/toolbox/jobs': () => [{ size: 'largest', path: '/api/toolbox/jobs?kind=video-mute&name=a.mp4', body: once('job', () => fill(20 * MB)), type: 'application/octet-stream' }],
  'GET /api/toolbox/jobs': plain,
  'GET /api/toolbox/jobs/:id': () => [one(`/api/toolbox/jobs/${id24(1)}`)],
  'DELETE /api/toolbox/jobs/:id': (k) => [one(`/api/toolbox/jobs/${id24(50 + k)}`)],
  'GET /api/toolbox/files/:id': () => [one(`/api/toolbox/files/${id24(1)}?t=wrong`)],
  'POST /api/toolbox/help': send({ question: 'make a pdf smaller' }),
  'POST /api/qr-saves': send({ payload: 'https://example.com', payload_kind: 'url' }, { payload: words(2000), payload_kind: 'text', png_data_url: `data:image/png;base64,${Buffer.concat([PNG, fill(360 * KB)]).toString('base64')}` }),
  'GET /api/qr-saves': list('/api/qr-saves', 'limit=200'),
  'GET /api/qr-saves/:id': () => [one('/api/qr-saves/qr-100'), large('/api/qr-saves/qr-1')],
  'PATCH /api/qr-saves/:id': () => [{ path: '/api/qr-saves/qr-2', json: { title: 'Changed' } }],
  'DELETE /api/qr-saves/:id': (k) => [one(`/api/qr-saves/qr-${150 + k}`)],
  'POST /api/yt-dl': (k) => [{ json: { url: `https://www.youtube.com/watch?v=aaaaaaaaa${String(k).padStart(2, '0')}`, format: 'mp3', quality: '192', worker: 'home' } }],
  'GET /api/yt-dl/list': list('/api/yt-dl/list', 'pageSize=100'),
  'GET /api/yt-dl/status/:id': () => [one('/api/yt-dl/status/1')],
  'GET /api/yt-dl/file/:id': () => [one('/api/yt-dl/file/1')],
  'DELETE /api/yt-dl/:id': (k) => [one(`/api/yt-dl/${50 + k}`)],

  // ── Look-ups, space and the lab. The answers of others are made up (inside.mjs) ──
  'GET /api/osint/tool/:name': outside(''),
  ...Object.fromEntries(['earthquakes', 'weather-alerts', 'iss', 'astros', 'tools'].map((n) => [`GET /api/osint/${n}`, plain])),
  ...Object.fromEntries(['planetary/apod', 'neo/rest/v1/feed', 'DONKI/FLR', 'DONKI/GST', 'DONKI/CME', 'EPIC/api/natural', 'EPIC/api/natural/all', 'EPIC/api/natural/date/:date', 'planetary/earth/imagery', '*'].map((n) => [`GET /api/nasa/${n}`, outside('')])),
  ...Object.fromEntries(['iss', 'astros', 'tle', 'fireball', 'eonet', 'images', 'asset', 'techtransfer', 'sunrise', 'launches', 'pokemon', 'pokemon-detail', 'rickmorty', 'rickmorty-detail', 'randomdog', 'dogbreeds', 'dogbreed', 'quotes', 'countries', 'country', 'memes', 'github-user', 'github-repos', 'github-contributions', '*'].map((n) => [`GET /api/proxy/${n}`, outside('')])),
  'GET /api/proxy/eonet': outside('limit=50', 'limit=9999'),
  'GET /api/proxy/mtg': outside('q=fox', 'random=true'),
  'GET /api/launch-pictures/:file': plain,
  'POST /api/physics/pendulum/simulate': (k) => [{ json: { params: pendulum, initial: hanging } }, { size: 'largest', json: { params: pendulum, initial: { ...hanging, t1: 2 + k / 10 }, duration: 60, dt: 0.001 } }],
  'POST /api/physics/pendulum/phase': (k) => [{ json: { params: pendulum, initials: [hanging] } }, { size: 'largest', json: { params: pendulum, initials: Array.from({ length: 64 }, (_, i) => ({ ...hanging, t1: i / 20 + k / 100 })), duration: 60, dt: 0.001 } }],
  'POST /api/physics/pendulum/lyapunov': (k) => [{ json: { params: pendulum, initial: hanging } }, { size: 'largest', json: { params: pendulum, initial: { ...hanging, t1: 2 + k / 10 }, duration: 60, dt: 0.001 } }],
  'POST /api/chernobyl/simulate': (k) => [{ json: { scenario: 'nominal', duration: 60 + k } }, { size: 'largest', json: { scenario: 'az5-scram', duration: 300 - k, dt: 0.001 } }],
  'POST /api/chernobyl/scenario/az5': plain,
  'GET /api/chernobyl/scenarios': plain,
  'GET /api/city-graphs': list('/api/city-graphs', 'state=ready'),
  'GET /api/city-graphs/stats': plain,
  'GET /api/city-graphs/places': (k) => [one(`/api/city-graphs/places?q=${['river', 'market', 'stone', 'bridge', 'lantern'][k % 5]}`), large(`/api/city-graphs/places?q=${'aeiou'[k % 5]}n&limit=50`)],
  'GET /api/city-graphs/:slug/labels': (k, has) => [one(`/api/city-graphs/${city(k, has)}/labels`), large(`/api/city-graphs/bangalore/labels?bounds=-90,-180,90,180&zoom=18&limit=5000&round=${k}`)],
  'GET /api/city-graphs/:slug/places': (k, has) => [one(`/api/city-graphs/${city(k, has)}/places?q=river`), large(`/api/city-graphs/${has.cities[k % 3]}/places?q=mar&limit=50`)],
  'GET /api/city-graphs/:slug/meta': () => [one('/api/city-graphs/pune/meta')],
  'GET /api/city-graphs/:slug/graph.json.gz': (k, has) => [one(`/api/city-graphs/${city(k, has)}/graph.json.gz`), large('/api/city-graphs/bangalore/graph.json.gz')],
  'GET /api/city-graphs/:slug': (k, has) => [one(`/api/city-graphs/${city(k, has)}`), large('/api/city-graphs/bangalore')],
  'POST /api/pathfinding/recommend': (k) => [{ json: { city: 'pune', query: `tea number ${k}` } }],
  'POST /api/code/run': send({ language: 'python', code: 'print(1)' }, { language: 'python', code: `# ${words(19_000)}\nprint(1)` }),
  'POST /api/lab/copies': send({ demo: 'aurora', kit: 'react' }),

  // ── Machine learning ──
  'GET /api/ml/status': plain, 'GET /api/ml/sets': plain, 'GET /api/ml/runs': plain, 'GET /api/ml/models': plain, 'GET /api/ml/datasets': plain, 'GET /api/admin/ml': plain,
  'GET /api/ml/runs/compare': () => [one('/api/ml/runs/compare?ids=none-1,none-2')],

  // ── The PC with the graphics card ──
  'POST /api/gpu-worker/ml-beat': send({ workerId: 'pc', temperature: 50, memoryFree: 9000, memoryTotal: 16000, busy: false, models: [] }),
  'GET /api/gpu-worker/ml-next': () => [one('/api/gpu-worker/ml-next?workerId=pc')],
  'POST /api/gpu-worker/register': send({ workerId: 'pc', role: 'local' }),
  'GET /api/gpu-worker/next-job': () => [one('/api/gpu-worker/next-job?workerId=pc&role=local')],
  'POST /api/gpu-worker/job-progress': send({ jobId: 'job-11', message: 'step 3', step: 3, totalSteps: 20, logLine: words(200) }),
  'POST /api/gpu-worker/job-complete': (k) => [{ json: { jobId: `job-${61 + k * 50}`, videoUrl: 'https://res.cloudinary.com/test/video/upload/a.mp4' } }],
  'POST /api/gpu-worker/job-failed': (k) => [{ json: { jobId: `job-${1011 + k * 50}`, error: 'The model ran out of memory.' } }],
  ...Object.fromEntries([['image', 'imageId', 'image'], ['lipsync', 'jobId', 'lipsync'], ['audio', 'jobId', 'audio'], ['mesh', 'jobId', 'mesh'], ['deepfake', 'jobId', 'deepfake'], ['yt', 'jobId', ''], ['room', 'jobId', 'room']].flatMap(([lane, key, name]) => {
    const no = (n) => (name ? `${name}-${n}` : n);
    return [[`POST /api/gpu-worker/${lane}-progress`, (k) => [{ json: { [key]: no(11 + k * 50), logLine: words(200), message: 'step 3', step: 3, total: 20, percent: 30 } }]], [`POST /api/gpu-worker/${lane}-failed`, (k) => [{ json: { [key]: no(12 + k), error: 'The model ran out of memory.' } }]],
      ...(lane === 'yt' ? [] : [[`POST /api/gpu-worker/${lane}-complete`, (k) => [{ json: { [key]: no(21 + k), outputUrl: 'https://res.cloudinary.com/test/a.mp4', glbUrl: 'https://res.cloudinary.com/test/a.glb', mp4Url: 'https://res.cloudinary.com/test/a.mp4' } }]]])];
  })),
  'GET /api/gpu-worker/mesh-job/:jobId': () => [one('/api/gpu-worker/mesh-job/mesh-11')],
  'POST /api/gpu-worker/mesh-complete-binary': (k) => [{ form: form({ jobId: `mesh-${30 + k}`, elapsedMs: '5000' }, { glb: [1.5 * MB, 'a.glb', 'model/gltf-binary'] }) }, { size: 'largest', form: form({ jobId: `mesh-${40 + k}`, elapsedMs: '5000' }, { glb: [20 * MB, 'a.glb', 'model/gltf-binary'] }) }],
  'GET /api/gpu-worker/deepfake-job/:jobId': () => [one('/api/gpu-worker/deepfake-job/deepfake-11')],
  'GET /api/gpu-worker/yt-job/:jobId': () => [one('/api/gpu-worker/yt-job/11')],
  'POST /api/gpu-worker/yt-complete/:jobId': (k) => [{ path: `/api/gpu-worker/yt-complete/${30 + k}`, form: form({ title: 'A film' }, { file: film(200 * KB) }) }, { path: `/api/gpu-worker/yt-complete/${40 + k}`, size: 'largest', form: form({ title: 'A film' }, { file: film(60 * MB) }) }],

  // ── The site and its owner ──
  'GET /api/health': plain, 'GET /api/stats': plain, 'GET /api/auth/vault-status': plain, 'GET /api/events/stats': plain,
  'GET /api/api-catalog': list('/api/api-catalog', 'category=games'),
  'POST /api/auth/vault-login': send({ password: SECRETS.VAULT_PASSWORD }),
  'GET /api/events/job/:jobId': () => [{ path: '/api/events/job/job-11', stream: true }],
  ...Object.fromEntries(['server-stats', 'disk-stats', 'mesh-stats', 'queues', 'workers', 'keep-alive/status', 'city-graphs/cron/status', 'api-guide', 'api-live', 'rooms', 'scoreboards', 'cloudinary/usage', 'cloudinary/resources'].map((n) => [`GET /api/admin/${n}`, plain])),
  'GET /api/admin/db-stats': plain,
  'POST /api/admin/disk-stats/measure': plain,
  'GET /api/admin/activity': (k) => [one('/api/admin/activity'), large(`/api/admin/activity?days=${365 - k}`)],
  'GET /api/admin/lab-copies': list('/api/admin/lab-copies', 'weeks=52'),
  'GET /api/admin/db/tables': list('/api/admin/db/tables', 'refresh=1'),
  'GET /api/admin/db/tables/:name': () => [one('/api/admin/db/tables/jobs'), large('/api/admin/db/tables/swarm_documents?limit=500'), large('/api/admin/db/tables/job_logs?limit=500&offset=150000&orderBy=msg&order=desc'), large('/api/admin/db/tables/mesh_jobs?limit=500')],
  'POST /api/admin/db/query': send({ sql: 'SELECT COUNT(*) FROM jobs' }, { sql: "SELECT msg, COUNT(*) AS n FROM job_logs WHERE msg LIKE '%river%' GROUP BY msg ORDER BY n DESC LIMIT 50" }),
  'POST /api/admin/db/ask': send({ question: 'How many videos are there?' }),
  'GET /api/admin/api-usage': list('/api/admin/api-usage', 'hours=168&buckets=168'),
  'GET /api/admin/rooms/matches': list('/api/admin/rooms/matches', 'offset=50000', 'game=tin-tanks'),
  'POST /api/admin/rooms/matches/search': send({ q: 'guest77' }, { q: 'gu' }),
  'GET /api/admin/rooms/days': list('/api/admin/rooms/days', 'from=2026-01-01&to=2026-12-31'),
  'POST /api/admin/rooms/names': send({ name: 'Guest 7' }),
  'DELETE /api/admin/rooms/:id': (k) => [one(`/api/admin/rooms/${k + 1}`)],
  'GET /api/admin/scoreboards/lines': list('/api/admin/scoreboards/lines?game=tetris&difficulty=Easy', 'game=tetris&difficulty=Easy&offset=400'),
  'DELETE /api/admin/scoreboards/lines/:id': (k) => [one(`/api/admin/scoreboards/lines/${k + 1}`)],
  'GET /api/admin/play-counts': list('/api/admin/play-counts', 'days=90'),
  'GET /api/admin/play-counts/:game': () => [one('/api/admin/play-counts/tetris?days=90')],
  'GET /api/agents': plain,
  'GET /api/agents/system/context': plain,
  'POST /api/agents/system': send({ question: 'How is the server?' }),
  'POST /api/agents/system/stream': () => [{ json: { message: 'How is the server?' }, stream: 'event: done\ndata: {}\n\n' }, { size: 'largest', json: once('talk', () => ({ message: 'And now?', history: talk(200, 9000) })), stream: 'event: done\ndata: {}\n\n' }],
  'POST /api/agents/:id': () => [{ path: '/api/agents/files', json: { question: 'What is in it?' } }],
};

/** Not asked, and why. */
export const LEFT_OUT = {
  'GET /api/rooms/ticket': 'the matches run in a process of their own, and scripts/rooms-load.mjs measures it',
  'SOCKET /ws/rooms': 'the same',
  'SOCKET /ws/live-worker': 'pictures of a camera are passed on as they come, and never read',
  'SOCKET /ws/live-client/:sid': 'the same',
  'SOCKET /ws/live-camera/:sid': 'the same',
  'POST /api/admin/queues/purge': 'there is no message service here',
  'POST /api/admin/keep-alive/trigger': 'there is no message service here',
  'POST /api/admin/cloudinary/delete': 'there is no picture store here',
  'POST /api/admin/city-graphs/cron/trigger': 'goes through all cities at the map service',
  'POST /api/city-graphs/:slug/refresh': 'its own test feeds it the answer of the map service',
};
/** Training has tests of its own for its large bodies and answers (tests/ml). */
export const ML = /^\w+ \/api\/(ml|gpu-worker\/ml-)/;
