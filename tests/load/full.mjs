// Makes a database as full as the live one (340 MB) or a little fuller in the folder it is started in, with made-up rows in every table:
//
//   node full.mjs            in an empty folder. FULL=0.2 makes a fifth of it
//
// Most of it are the maps of the cities, as on the server. What is made here is the same each time. IDs are easy to guess on
// purpose (job-1, city pune …), and the first rows of each table belong to the visitor of who.mjs.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { KEY, QR_KEY, TOOLBOX_KEY } from './who.mjs';

process.env.DOTENV_CONFIG_PATH = 'none.env';
Object.assign(process.env, { CRONS: 'off', ROOMS: 'off', COPIES: 'off' });
const PART = Number(process.env.FULL ?? 1), say = console.log;
console.log = () => {};
const own = (file) => import(new URL(`../../${file}`, import.meta.url));
await own('app.js');
const { db } = await own('services/aiVideo/db.js');
const { playTables } = await own('services/rooms/tables.js');
const { available } = await own('services/ml/schema.js');
const { ownerHash } = await own('services/auth/clientKey.js');
const { workspaceIdFor: chatOf } = await own('services/swarm/workspace.js');
const { workspaceIdFor: editorOf } = await own('services/editor/workspace.js');
const { ownerIdFor } = await own('services/toolbox/key.js');
const { CITY_CATALOG } = await own('controllers/cityGraphs/index.js');
const { BOARDS, rankOf } = await own('services/games/boards.js');
const { keyHash } = await own('services/games/boardStore.js');
const { whoHash } = await own('services/games/likes.js');
playTables(db); available();
console.log = say;

// ── Made up, the same each time ─────────────────────────────────

let seed = 7;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const int = (n) => Math.floor(rand() * n), of = (list) => list[int(list.length)];
const WORDS = 'the quiet river bends under an old stone bridge while lanterns drift past the market and somebody hums a slow tune about rain on tin roofs near the harbour at dusk'.split(' ');
const words = (n) => { let s = ''; while (s.length < n) s += `${of(WORDS)} `; return s.slice(0, n).trim(); };
const DAY = 86_400_000, NOW = Date.now(), ago = (days) => NOW - Math.floor(rand() * days * DAY);
const iso = (t) => new Date(t).toISOString(), day = (t) => iso(t).slice(0, 10), bytes = (n, i) => crypto.createHash('sha512').update(`${n}:${i}`).digest().subarray(0, n);
const url = (kind, i) => `https://res.cloudinary.com/test/${kind}/upload/v1700000000/ai/${kind}-${i}.mp4`;
const logs = (n) => JSON.stringify(Array.from({ length: n }, (_, k) => ({ ts: NOW - k * 1000, msg: `step ${k} of ${n}: ${words(40)}` })));
const STATUS = (i) => (i % 20 === 7 ? 'failed' : i % 50 === 11 ? 'queued' : 'completed');
const PGN = `[Event "A game"]\n[Site "here"]\n\n${Array.from({ length: 60 }, (_, i) => `${i + 1}. Nf3 Nf6`).join(' ')} *`, FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** The roads of a city, as controllers/cityGraphs keeps them. */
function roads(nodes, edges, lat, lng) {
  const n = [], e = [];
  for (let i = 0; i < nodes; i++) n.push(`[${17_000_000 + i * 31},${Number((lat + rand() * 0.25).toFixed(7))},${Number((lng + rand() * 0.25).toFixed(7))}]`);
  for (let i = 0; i < edges; i++) { const a = int(nodes), b = Math.min(nodes - 1, a + int(40)); e.push(`[${17_000_000 + a * 31},${17_000_000 + b * 31},${1 + int(90)}]`); }
  return { nodes, edges, gz: zlib.gzipSync(`{"nodes":[${n.join(',')}],"edges":[${e.join(',')}]}`, { level: 6 }) };
}

// ── The tables ──────────────────────────────────────────────────

const mine = (i, hash) => (i < 200 ? hash : crypto.createHash('sha256').update(`somebody ${i % 900}`).digest('hex').slice(0, hash.length));
const chess = ownerHash('chess', KEY), lane = (name) => ownerHash(name, KEY), chat = chatOf(KEY), editor = editorOf(KEY), toolbox = ownerIdFor(TOOLBOX_KEY);
const job = (i, more = {}) => { const t = NOW - i * 3_600_000 / 2; return { status: STATUS(i), createdAt: iso(t), startedAt: iso(t + 5000), completedAt: STATUS(i) === 'completed' ? iso(t + 90_000) : null, error: STATUS(i) === 'failed' ? 'The model ran out of memory.' : null, workerId: 'pc', vault: i % 3 ? 1 : 0, bytes: 1e6 + int(4e7), ...more }; };
const id24 = (i) => String(i).padStart(24, '0'), GAMES = Object.keys(BOARDS), THEMES = ['crushing', 'endgame', 'mate', 'mateIn2', 'fork', 'pin', 'short', 'long', 'middlegame', 'sacrifice', 'hangingPiece', 'advantage'];
const LANES = ['video', 'image', 'audio', 'mesh', 'lipsync'];
const endpoints = (await own('services/apiCatalog/index.js')).API_CATALOG.map((e) => e.endpoint);
const cities = [[395_463, 843_977], [291_904, 564_543], [162_083, 318_009]].slice(0, PART < 0.5 ? 1 : 3).map(([n, e], i) => roads(Math.round(n * (PART < 0.5 ? 0.4 : 1)), Math.round(e * (PART < 0.5 ? 0.4 : 1)), 12 + i, 77 + i));
// The largest ones first, and then always the third: pune has 3.3 MB, and so has an ordinary city.
const SLUGS = ['bangalore', 'mumbai', 'pune', ...CITY_CATALOG.map((c) => c.slug).filter((s) => !['bangalore', 'mumbai', 'pune'].includes(s))].slice(0, Math.max(6, Math.round(26 * PART)));
const byslug = new Map(CITY_CATALOG.map((c) => [c.slug, c])), KINDS = ['neighbourhood', 'suburb', 'quarter', 'landmark', 'village', 'hospital', 'school', 'park'];
const perCity = [25_000, 4200, 4100];          // places; each of the others has 1500
const places = SLUGS.flatMap((slug, c) => Array(Math.round((perCity[c] ?? 1500) * PART)).fill(slug));

const TABLES = {
  city_graphs: [SLUGS.length, (i) => { const c = byslug.get(SLUGS[i]), g = cities[Math.min(i, cities.length - 1)]; return { slug: c.slug, name: c.name, bbox: c.bbox, center_lat: c.center.lat, center_lng: c.center.lng, graph: g.gz, node_count: g.nodes, edge_count: g.edges, fetched_at: NOW - DAY, created_at: NOW - 40 * DAY, updated_at: NOW - DAY, bytes: g.gz.length, state: c.state }; }],
  city_places: [places.length, (i) => { const c = byslug.get(places[i]), name = `${words(6 + int(14))} ${of(['nagar', 'layout', 'colony', 'park', 'road', 'hospital', 'market'])}`; return { city_slug: c.slug, name, name_lc: name.toLowerCase(), kind: of(KINDS), lat: c.center.lat + rand() / 5, lng: c.center.lng + rand() / 5, created_at: NOW, updated_at: NOW }; }],
  chess_puzzles: [105_000 * PART, (i) => ({ puzzle_id: `p${i.toString(36)}`, fen: 'r1bqk2r/pp2bppp/2n1pn2/3p4/2PP4/2N2N2/PP2BPPP/R1BQ1RK1 b kq - 3 8', moves: 'd5c4 e2c4 e8g8 d1e2 b7b6 f1d1', rating: 600 + int(2400), popularity: int(100), nb_plays: int(5000), themes: [of(THEMES), of(THEMES), of(THEMES)].join(' '), game_url: `https://lichess.org/${i}`, opening_tags: '' })],
  chess_puzzle_users: [5000 * PART, (i) => ({ name: `solver ${i}`, rating: 600 + int(2000), solved_count: int(300), created_at: ago(90), last_active_at: ago(30), ownerHash: mine(i, lane('chess')) })],
  chess_puzzle_attempts: [60_000 * PART, (i) => ({ user_id: 1 + (i < 5000 ? 0 : int(5000 * PART)), puzzle_id: `p${int(105_000 * PART).toString(36)}`, success: int(2), attempts_used: 1 + int(3), rating_delta: int(20) - 10, viewed_solution: 0, difficulty: 'medium', created_at: ago(90) })],
  chess_games: [3000 * PART, (i) => ({ name: `Game ${i}`, pgn: PGN, fen: FEN, side: 'w', mode: 'engine', engineName: 'Stockfish', engineType: 'server', engineStrength: 1500, timeControl: '5+0', result: of(['1-0', '0-1', '1/2-1/2', '*']), moveCount: 60, createdAt: iso(ago(200)), updatedAt: iso(ago(200)), collection: i % 4 ? 'Candidates 2026' : null, variant: 'standard', movesUci: 'g1f3 g8f6 '.repeat(60), ownerHash: mine(i, chess) })],
  chess_matches: [3000 * PART, (i) => ({ id: `match-${i}`, status: i < 20 && i !== 9 ? 'active' : i % 9 ? 'finished' : 'waiting', whiteSession: `white-${i}`, blackSession: `black-${i}`, whiteName: 'Ada', blackName: 'Ben', fen: FEN, pgn: i < 20 ? '' : PGN, createdAt: iso(ago(20)), updatedAt: iso(ago(2)), whiteLastSeenAt: iso(NOW), moveCount: 120 })],
  api_metrics: [Math.round(220_000 * PART), (i) => ({ endpoint: endpoints[i % endpoints.length], category: 'x', hour_bucket: Math.floor(NOW / 3_600_000 - Math.floor(i / endpoints.length)) * 3_600_000, calls: int(90), errors: int(3), cache_hits: int(9), latency_sum_ms: int(9000), latency_max_ms: int(900), status_501: 0 }), 'OR IGNORE'],
  job_logs: [160_000 * PART, (i) => ({ jobId: `job-${Math.floor(i / 60)}`, lane: LANES[Math.floor(i / 60) % 5], ts: NOW - i * 20_000, msg: words(80), cinemaRenderId: i < 4000 ? 'render-1' : null })],
  jobs: [3000 * PART, (i) => job(i, { videoId: `job-${i}`, provider: 'local', originalProvider: of(['optimized', 'local', 'worker', 'zsky']), prompt: words(300), model: of(['wan-2.2', 'ltx-video', 'hunyuan']), duration: 5, resolution: '720p', aspectRatio: '16:9', steps: 20, videoUrl: url('video', i), logs: logs(30), estimatedSeconds: 90, bytes: undefined })],
  videos: [6000 * PART, (i) => ({ videoId: `video-${i}`, publicId: `ai-videos/video-${i}`, videoUrl: url('video', i), prompt: words(300), provider: of(['optimized', 'local', 'worker', 'zsky']), model: 'wan-2.2', duration: 5, aspectRatio: '16:9', resolution: '720p', bytes: int(3e7), createdAt: iso(NOW - i * 3_600_000), cloudinaryContext: JSON.stringify({ custom: { prompt: words(200) } }), vault: i % 3 ? 1 : 0 })],
  failures: [1500 * PART, (i) => ({ videoId: `job-${i}`, originalProvider: 'local', workerRole: 'local', prompt: words(200), model: 'wan-2.2', error: 'The model ran out of memory.', failedAt: iso(ago(90)), createdAt: iso(ago(90)), durationMs: 60_000, vault: 0 })],
  enhanced_images: [3000 * PART, (i) => job(i, { imageId: `image-${i}`, type: of(['fast', 'quality', 'cinematic', 'edit']), engine: of(['cloud', 'local', 'atelier']), prompt: words(300), sourceUrl: url('image', i), outputUrl: url('image', i), workflow: 'sdxl-polish', steps: 20, width: 1024, height: 1024, logs: logs(20) })],
  lipsync_jobs: [Math.max(900, 1500 * PART), (i) => job(i, { jobId: `lipsync-${i}`, audioUrl: url('audio', i), portraitUrl: url('image', i), outputUrl: url('video', i), model: 'sadtalker', logs: logs(30) })],
  audio_jobs: [Math.max(900, 1200 * PART), (i) => job(i, { jobId: `audio-${i}`, kind: of(['tts', 'music', 'clone', 'stems']), model: 'musicgen', prompt: words(200), duration: 20, outputUrl: url('audio', i), logs: logs(30), analysis: JSON.stringify({ bpm: 120, key: 'C' }), transcript: words(400) })],
  mesh_jobs: [300 * PART, (i) => job(i, { jobId: `mesh-${i}`, prompt: words(100), model: of(['shap-e', 'trellis', 'hunyuan3d']), steps: 30, glbUrl: url('mesh', i), logs: logs(30), glbBlob: i < 12 ? crypto.randomBytes(Math.round((i ? 1.5e6 : 20e6) * PART)) : null, vault: undefined })],
  deepfake_jobs: [500 * PART, (i) => job(i, { jobId: `deepfake-${i}`, kind: 'face-swap', sourceUrl: url('image', i), targetUrl: url('image', i), outputUrl: url('image', i), vault: undefined })],
  room_jobs: [200 * PART, (i) => ({ jobId: `room-${i}`, status: 'analyzed', sourceVideoUrl: url('video', i), analysisJson: JSON.stringify({ furniture: Array.from({ length: 60 }, () => ({ label: of(WORDS), confidence: rand(), box: [1, 2, 3, 4] })), notes: words(2000) }), keyframeUrls: JSON.stringify(Array(8).fill(url('image', i))), createdAt: iso(ago(60)) })],
  messages: [30_000 * PART, (i) => { const t = NOW - i * 40_000, state = { failed: 'failed', queued: 'queued', completed: 'finished' }[STATUS(i)], over = state !== 'queued'; return { queue: LANES[i % 5], key: i < 300 ? `${i % 5 ? LANES[i % 5] : 'job'}-${i}` : `gone-${i}`, state, attempt: over ? 1 : 0, most: 3, queued_at: t, started_at: over ? t + 5000 : null, finished_at: over ? t + 90_000 : null, error: state === 'failed' ? 'The model ran out of memory.' : null, body: JSON.stringify({ jobId: i }) }; }],
  message_lines: [150_000 * PART, (i) => ({ message: 1 + Math.floor(i / 5), n: i % 5, at: NOW - Math.floor(i / 5) * 40_000 + i % 5, step: ['received', 'line', 'taken', 'work', 'finished'][i % 5], say: words(60) })],
  order_keys: [5000 * PART, (i) => ({ id: bytes(32, i).toString('hex'), content: bytes(32, i).toString('hex'), kind: LANES[i % 5], ref: `gone-${i}`, status: 200, answer: '{"status":true}', at: NOW - i * 15_000 })],
  cinema_projects: [600 * PART, (i) => job(i, { projectId: `project-${i}`, masterPrompt: words(300), shotCount: 6, shotPrompts: JSON.stringify(Array.from({ length: 6 }, () => words(300))), shotJobIds: JSON.stringify(Array.from({ length: 6 }, (_, k) => `job-${i * 6 + k}`)), durationPerShot: 5, aspectRatio: '16:9', resolution: '720p', continuityBible: JSON.stringify({ subject: words(80) }), startedAt: undefined, workerId: undefined, bytes: undefined })],
  cinema_renders: [1500 * PART, (i) => ({ renderId: `render-${i}`, projectId: `project-${i % Math.max(1, Math.round(600 * PART))}`, status: STATUS(i), phase: 'done', shotCount: 6, shotJobIds: JSON.stringify(Array.from({ length: 6 }, (_, k) => `job-${i * 6 + k}`)), vault: 0, createdAt: iso(ago(60)), updatedAt: iso(ago(60)) })],
  combined_videos: [1500 * PART, (i) => ({ sources: JSON.stringify(Array.from({ length: 6 }, (_, k) => ({ kind: 'url', url: url('video', i + k) }))), title: words(40), status: STATUS(i), progress: 100, outputPath: path.resolve('data/combined-videos', `${i}.mp4`), fileSize: int(5e7), createdAt: iso(ago(90)), completedAt: iso(ago(90)), vault: i % 2 })],
  yt_jobs: [2000 * PART, (i) => ({ url: `https://youtu.be/${i}`, format: 'mp4', quality: '720', status: STATUS(i), progress: 100, title: words(50), duration: 200, fileSize: int(5e7), fileName: `${i}.mp4`, filePath: path.resolve('data/yt-downloads', `${i}.mp4`), createdAt: iso(ago(90)), completedAt: iso(ago(90)), ownerHash: mine(i, lane('ytdl')) })],
  made_by: [20_000 * PART, (i) => ({ lane: i === 2 ? 'sentinel' : LANES[i % 5], id: i === 2 ? 'session-many' : `${LANES[i % 5]}-${i}`, keyHash: mine(i, lane(i === 2 ? 'sentinel' : LANES[i % 5])), createdAt: iso(ago(90)) })],
  qr_saves: [600 * PART, (i) => ({ id: `qr-${i}`, owner_key: i < 300 ? QR_KEY : `owner-${i % 90}`, title: words(20), payload: words(200), payload_kind: 'text', style_config: JSON.stringify({ dots: 'round', colour: '#aabbcc' }), png_data_url: `data:image/png;base64,${bytes(30, i).toString('base64').repeat(i < 20 ? 12_000 : 400)}`, public: 1, created_at: ago(90), updated_at: ago(90) })],
  chat_conversations: [3000 * PART, (i) => ({ chatId: `chat-${i}`, title: words(30), createdAt: iso(ago(60)), updatedAt: iso(ago(60)), workspaceId: i < 180 ? chat : bytes(20, i % 500).toString('hex') })],
  chat_messages: [12_000 * PART, (i) => ({ messageId: `message-${i}`, chatId: `chat-${i < 400 ? 0 : int(3000 * PART)}`, role: i % 2 ? 'assistant' : 'user', content: words(1200), createdAt: iso(ago(60)), runId: i % 2 ? `run-${i % Math.round(5000 * PART)}` : null })],
  swarm_runs: [5000 * PART, (i) => ({ runId: `run-${i}`, workspaceId: i < 200 ? chat : bytes(20, i % 500).toString('hex'), chatId: `chat-${i % Math.round(3000 * PART)}`, userMessageId: `message-${i}`, status: 'done', input: JSON.stringify({ text: words(400) }), partial: words(600), createdAt: ago(60), finishedAt: ago(60) })],
  swarm_events: [45_000 * PART, (i) => ({ runId: `run-${Math.floor(i / 30)}`, seq: i % 30, type: 'tool.done', data: JSON.stringify({ text: words(200) }), at: ago(60) })],
  swarm_documents: [1500 * PART, (i) => ({ docId: `doc-${i}`, workspaceId: i < 90 ? chat : bytes(20, i % 500).toString('hex'), title: words(40), content: words(i < 20 ? 59_000 : 3000), version: i ? 1 : 30, createdBy: 'person', updatedBy: 'person', createdAt: ago(60), updatedAt: ago(60) })],
  swarm_document_versions: [1500 * PART, (i) => ({ docId: `doc-${i < 30 ? 0 : i}`, version: i < 30 ? i + 1 : 1, title: words(40), content: words(i < 30 ? 59_000 : 3000), editedBy: 'person', at: ago(60) })],
  swarm_memories: [4000 * PART, (i) => ({ memoryId: `memory-${i}`, workspaceId: i < 180 ? chat : bytes(20, i % 500).toString('hex'), text: words(200), source: 'person', createdAt: ago(60), updatedAt: ago(60) })],
  swarm_rate: [20_000 * PART, (i) => ({ bucket: `old:${i}`, count: 1, expiresAt: NOW + int(DAY) })],
  editor_media: [2000 * PART, (i) => ({ mediaId: id24(i), workspaceId: i < 250 ? editor : bytes(20, i % 300).toString('hex'), name: `${words(20)}.mp4`, kind: 'video', status: 'ready', bytes: int(4e6), storedBytes: int(4e6), chunkBytes: 4_194_304, format: 'mp4', width: 1920, height: 1080, fps: 30, durationSec: 60, hasAudio: 1, info: JSON.stringify({ codec: 'h264' }), createdAt: ago(20), updatedAt: ago(20) })],
  editor_projects: [300 * PART, (i) => ({ projectId: id24(i), workspaceId: i < 28 ? editor : bytes(20, i % 300).toString('hex'), title: words(30), rev: 1, doc: JSON.stringify({ tracks: [], note: words(20_000) }), width: 1920, height: 1080, createdAt: ago(20), updatedAt: ago(20), touchedAt: ago(20) })],
  editor_renders: [1500 * PART, (i) => ({ renderId: id24(i), workspaceId: i < 200 ? editor : bytes(20, i % 300).toString('hex'), projectId: id24(i % Math.round(300 * PART)), status: 'done', title: words(30), format: 'mp4', height: 1080, quality: 'high', fromSec: 0, toSec: 30, progress: 1, bytes: int(4e6), createdAt: ago(7), finishedAt: ago(7) })],
  toolbox_work: [2500 * PART, (i) => ({ ownerId: i < 190 ? toolbox : bytes(20, i % 600).toString('hex'), workId: `work-${String(i).padStart(10, '0')}`, tool: 'json', title: words(30), bytes: 5000, createdAt: ago(90), updatedAt: ago(90), data: JSON.stringify({ text: words(i === 0 ? 250_000 : 5000) }) })],
  toolbox_jobs: [3000 * PART, (i) => ({ jobId: id24(i), ownerId: i < 100 ? toolbox : bytes(20, i % 600).toString('hex'), ipHash: 'x', name: 'a.mp4', kind: 'compress', options: '{}', status: 'done', bytes: int(5e6), format: 'mp4', progress: 1, outExt: 'mp4', createdAt: ago(3), finishedAt: ago(3) })],
  sessions: [2000 * PART, (i) => ({ id: i ? `session-${i}` : 'session-many', mode: 'upload', detect: '{"people":true}', status: i ? 'done' : 'uploading', created_at: iso(ago(60)), vault: 0 })],
  recordings: [2000 * PART, (i) => ({ id: `recording-${i}`, session_id: `session-${i}`, raw_url: url('video', i), annotated_url: url('video', i), duration_s: 60, frames: 1800, created_at: iso(ago(60)) })],
  faces: [60 * PART, (i) => ({ id: `face-${i}`, name: words(10), photo_urls: JSON.stringify([url('image', i)]), created_at: iso(ago(60)) })],
  games_players: [3000 * PART, (i) => ({ name: `runner ${i}`, createdAt: iso(ago(90)), lastPlayedAt: iso(ago(30)) })],
  games_scores: [30_000 * PART, (i) => ({ playerId: 1 + int(3000 * PART), playerName: `runner ${i}`, score: int(100_000), distance: int(5000), difficulty: of(['Easy', 'Medium', 'Hard']), createdAt: iso(ago(90)) })],
  game_counts: [GAMES.length, (i) => ({ game: GAMES[i], likes: 900, plays: 5000, seconds: 500_000, updatedAt: iso(NOW) })],
  game_days: [GAMES.length * Math.round(400 * PART), (i) => ({ day: day(NOW - Math.floor(i / GAMES.length) * DAY), game: GAMES[i % GAMES.length], plays: int(90), seconds: int(9000), likes: int(9) })],
  game_likes: [GAMES.length * Math.round(1500 * PART), (i) => ({ game: GAMES[i % GAMES.length], whoHash: i < GAMES.length ? whoHash({ key: KEY }) : bytes(32, Math.floor(i / GAMES.length)), createdAt: day(ago(90)) })],
  scoreboard_players: [8000 * PART, (i) => ({ keyHash: i === 0 ? keyHash(KEY) : bytes(32, i), number: 10 + int(90), createdAt: iso(ago(90)) })],
  scoreboard_lines: [70_000 * PART, (i) => { const game = GAMES[i % GAMES.length], b = BOARDS[game], best = 1 + int(5000), seconds = 30 + int(600), t = iso(ago(90)); return { playerId: 1 + Math.floor(i / GAMES.length / 9) % Math.round(8000 * PART), game, difficulty: b.difficulties[Math.floor(i / GAMES.length) % b.difficulties.length], level: b.levels[Math.floor(i / GAMES.length / 3) % b.levels.length], kind: b.kind, figure: 'ines', best, bestSeconds: seconds, bestRank: rankOf(b.kind, best, seconds), bestAt: t, week: WEEK, weekBest: best, weekSeconds: seconds, weekRank: rankOf(b.kind, best, seconds), weekAt: t, createdAt: t, updatedAt: t }; }, 'OR IGNORE'],
  player_accounts: [8000 * PART, (i) => ({ handle: `somebody${i}`, name: `Somebody ${i}`, bare: `somebody${i}`, figure: 'ines', games: 3, results: 0, bytes: 0, seconds: int(90_000), createdAt: iso(ago(90)), updatedAt: iso(ago(30)), seenAt: day(ago(30)) })],
  player_saves: [12_000 * PART, (i) => ({ playerId: 1 + Math.floor(i / 3), key: `save-${i % 3}`, value: JSON.stringify({ text: words(1500) }), rev: 1, updatedAt: iso(ago(30)) })],
  player_results: [60_000 * PART, (i) => ({ playerId: 1 + Math.floor(i / 8), game: GAMES[i % 8], difficulty: 'Easy', level: '', kind: BOARDS[GAMES[i % 8]].kind, best: int(5000), seconds: int(900), plays: 1 + int(9), firstAt: iso(ago(60)), bestAt: iso(ago(60)), updatedAt: iso(ago(30)) })],
  player_sessions: [9000 * PART, (i) => ({ tokenHash: bytes(32, i), playerId: 1 + i % Math.round(8000 * PART), createdAt: iso(ago(60)), seenAt: day(ago(30)), expiresAt: iso(NOW + 30 * DAY) })],
  player_days: [Math.round(200 * PART), (i) => ({ day: day(NOW - i * DAY), joined: int(30) })],
  lab_copies: [20_000 * PART, (i) => ({ day: day(NOW - (i % 300) * DAY), demo: `demo-${Math.floor(i / 300)}`, framework: 'react', count: int(9) })],
  play_characters: [10_000 * PART, (i) => ({ keyHash: bytes(32, i), slot: 0, name: `Guest ${i}`, look: '{}', createdAt: iso(ago(90)), updatedAt: iso(ago(30)) })],
  play_matches: [60_000 * PART, (i) => ({ game: of(['tin-tanks', 'row-rush', 'glass-hockey', 'chess']), options: '{}', isOpen: 1, startedAt: iso(NOW - i * 120_000), seconds: 200, seats: 4, people: 3, winner: 0, createdAt: iso(NOW - i * 120_000) })],
  play_players: [180_000 * PART, (i) => ({ matchId: 1 + Math.floor(i / 3), seat: i % 3, name: `Guest ${i % 5000}`, bare: `guest${i % 5000}`, bot: 0, place: 1 + i % 3, score: int(50) })],
  play_hours: [4 * 24 * Math.round(200 * PART), (i) => ({ day: day(NOW - Math.floor(i / 96) * DAY), hour: Math.floor(i / 4) % 24, game: ['tin-tanks', 'row-rush', 'glass-hockey', 'chess'][i % 4], matches: int(30), people: int(90), seconds: int(9000) })],
  play_load: [24 * Math.round(200 * PART), (i) => ({ day: day(NOW - Math.floor(i / 24) * DAY), hour: i % 24, live: 3, people: 9, load: 0.2, late99: 1, longest: 9, rate: 128, memory: 1e8, hardness: 1 })],
  ml_datasets: null, ml_runs: null, ml_models: null, ml_days: null,                                       // services/ml has tests with full tables of its own
};
const WEEK = (() => { const t = new Date(NOW); return day(NOW - ((t.getUTCDay() + 6) % 7) * DAY); })();
TABLES.scoreboard_lines[1](0);

const there = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%_fts%'").pluck().all();
const unknown = there.filter((t) => !(t in TABLES) && !['editor_chunks', 'editor_jobs', 'editor_overlays', 'editor_project_media', 'editor_state', 'player_secrets', 'player_totals', 'swarm_lane_usage', 'ml_used', 'ml_totals', 'open_work'].includes(t) && !t.startsWith('ml_'));
if (unknown.length) console.log(`no rows are made for ${unknown.join(', ')}`);

db.pragma('synchronous = OFF'); db.pragma('foreign_keys = OFF'); db.pragma('wal_autocheckpoint = 20000');
for (const [table, how] of Object.entries(TABLES)) {
  if (!how || !there.includes(table)) continue;
  const [many, row, or = ''] = how, names = Object.entries(row(0)).filter(([, v]) => v !== undefined).map(([k]) => k);
  const put = db.prepare(`INSERT ${or} INTO ${table} (${names.join(', ')}) VALUES (${names.map((n) => `@${n}`).join(', ')})`);
  db.transaction(() => { for (let i = 0; i < Math.max(1, Math.round(many)); i++) put.run(row(i)); })();
}
db.exec("INSERT INTO swarm_doc_fts (rowid, workspaceId, title, content) SELECT id, workspaceId, title, content FROM swarm_documents; INSERT INTO swarm_memory_fts (rowid, workspaceId, text) SELECT id, workspaceId, text FROM swarm_memories");
db.exec('UPDATE player_totals SET accounts = (SELECT COUNT(*) FROM player_accounts), results = (SELECT COUNT(*) FROM player_results), bytes = (SELECT SUM(octet_length(value)) FROM player_saves)');
db.pragma('wal_checkpoint(TRUNCATE)');
const size = db.pragma('page_count', { simple: true }) * db.pragma('page_size', { simple: true });
db.close();

// The files of two old libraries and of a few films. They are found by what lies in the folder.
for (const [folder, many] of [['edit-library', 400], ['realism-library', 400]]) {
  for (let i = 0; i < many; i++) {
    const id = bytes(8, `${folder}${i}`).toString('hex');
    fs.writeFileSync(`data/${folder}/${id}.json`, JSON.stringify({ id, ext: '.mp4', title: words(30), bytes: 1000, vault: i % 2, createdAt: iso(ago(90)) }));
    fs.writeFileSync(`data/${folder}/${id}.mp4`, 'a film');
  }
}
// A video that arrives in very many parts, most of which are there.
fs.mkdirSync('uploads/sentinel/session-many/chunks', { recursive: true });
for (let i = 0; i < 4000; i++) fs.writeFileSync(`uploads/sentinel/session-many/chunks/${i}.part`, 'x');
for (let i = 1; i < 30; i++) fs.writeFileSync(`data/combined-videos/${i}.mp4`, 'a film');
fs.writeFileSync('made.json', JSON.stringify({ cities: SLUGS }));
console.log(JSON.stringify({ mb: Math.round(size / 1048576) }));
process.exit();
