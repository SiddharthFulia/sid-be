// Every kind of work the server takes, as a visitor meets it: how it is ordered, how its page
// asks for it, and how to see that the result is whole. stress.mjs orders them, restarts the
// server and counts.
//
//   order(v)     gives what look() needs, or throws Refused when the visitor was told no
//   look(v, o)   { state: 'open' | 'done' | 'failed' | 'gone', say }   nothing while the server is away
//   whole(o)     null, or what is wrong with a result that is called done
//   times(o)     how often it was really done: more than once is a fault where it shows or costs
//   asked(o)     how often somebody else was asked for it, answered or not: three times at most
//   waits        the answer comes on the same line as the order (nothing to ask for afterwards)

import { randomBytes, randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import zlib from 'node:zlib';
import { connect } from '../rooms/client.mjs';
import { PICTURE } from './outside.mjs';
import { pack } from '../../services/ml/pack.js';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const ORIGIN = 'http://localhost:3000';
export class Refused extends Error { constructor(say, http) { super(say); this.http = http; } }
/** The line broke before the answer was whole: the page says that it could not reach the server. */
export class Cut extends Error {}

/** Seconds of a film, 0 when it cannot be read to its end. */
export function secondsOf(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets,avg_frame_rate:format=duration', '-of', 'json', file], { windowsHide: true });
  try { const j = JSON.parse(r.stdout), [a, b] = j.streams[0].avg_frame_rate.split('/').map(Number); return Math.min(Number(j.format.duration), Number(j.streams[0].nb_read_packets) / (a / b)); } catch { return 0; }
}
const lasts = (bytes, want, tmp) => {
  const file = path.join(tmp, `look-${randomBytes(6).toString('hex')}.mp4`);
  fs.writeFileSync(file, bytes);
  const s = secondsOf(file);
  fs.rmSync(file, { force: true });
  return Math.abs(s - want) < 0.7 ? null : `half a film: ${s.toFixed(1)} s and not ${want} s`;
};

const BASE32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
let people = 0;
/** Somebody at a browser of their own. */
export function visitor({ base, vault }) {
  people += 1;
  const v = { ip: `10.${20 + (people >> 16)}.${(people >> 8) & 255}.${people & 255}`, key: randomBytes(24).toString('hex'), box: Array.from({ length: 32 }, () => BASE32[randomInt(32)]).join('') };
  v.headers = (more = {}) => ({ 'x-real-ip': v.ip, 'x-client-key': v.key, 'x-workspace-key': v.key, 'x-toolbox-key': v.box, origin: ORIGIN, ...more });
  v.ask = async (method, url, body, { headers = {}, ms = 120_000, signal } = {}) => {
    const raw = body === undefined || Buffer.isBuffer(body) || body instanceof FormData;
    let res, text;
    try {
      res = await fetch(`${base}${url}`, { method, headers: v.headers({ ...(!raw && { 'content-type': 'application/json' }), ...headers }), body: raw ? body : JSON.stringify(body), signal: signal ?? AbortSignal.timeout(ms) });
      text = await res.text();
    } catch (err) { throw new Cut(err.cause?.code ?? err.name); }
    let json = {}; try { json = JSON.parse(text); } catch { /* a page or nothing */ }
    return { http: res.status, headers: res.headers, text, ...json };
  };
  /** An order: the answer, or what the visitor read instead. */
  v.say = async (...given) => { const r = await v.ask(...given); if (r.http >= 400) throw new Refused(r.message || r.text.slice(0, 120), r.http); return r.data ?? r; };
  v.vault = () => ({ headers: { authorization: `Bearer ${vault()}` } });
  /** A file: its bytes, null when the server says that there is none. While the server is away the visitor clicks again. */
  v.file = async (url, opts) => {
    for (const end = Date.now() + 25_000; ;) {
      try { const res = await fetch(`${base}${url}`, { headers: v.headers(opts?.headers), signal: AbortSignal.timeout(20_000) }); if (res.status < 500) return res.ok ? Buffer.from(await res.arrayBuffer()) : null; } catch { /* away */ }
      if (Date.now() > end) return null;
      await sleep(500);
    }
  };
  /** What the server says about something, in the end. While it is away the page asks again. */
  v.read = async (url, opts) => {
    for (const end = Date.now() + 25_000; ;) {
      let said = null, why;
      try { said = await v.ask('GET', url, undefined, { ms: 20_000, ...opts }); why = `http ${said.http}`; } catch (err) { why = err.message; }
      if (said && said.http < 500) return said;
      if (Date.now() > end) throw new Error(`no answer for 25 s, the last: ${why}`);
      await sleep(500);
    }
  };
  return v;
}

/** A table of 3000 rows in six pieces, made from the number of each row. */
function sheet({ rows = 3000, d = 2, size = 500 } = {}) {
  const parts = Math.ceil(rows / size), value = (r, j) => Math.sin(r * (j + 1) * 12.9898) * 2, same = (x) => Array(d).fill(x);
  const piece = (pass, part) => {
    const from = part * size, n = Math.min(size, rows - from), X = new Float32Array(n * d), y = new Float32Array(n);
    for (let i = 0; i < n; i += 1) { y[i] = 1 + value(from + i, 7) / 10; for (let j = 0; j < d; j += 1) { X[i * d + j] = value(from + i, j); y[i] += X[i * d + j] * (j + 1); } }
    return pack({ n, d, pass, part, of: parts, from }, X, y);
  };
  return { parts, piece, data: {
    file: { print: { size: rows * d * 9, modified: 1, sum: 'ab'.repeat(32) }, rows, parts, size, d, bytes: rows * (d + 1) * 4, classes: null, columns: Array.from({ length: d }, (_, j) => ({ name: `c${j}`, kind: 'number' })), target: { name: 'y', kind: 'number' } },
    stats: { n: rows, mean: same(0), scale: same(1.4), min: same(-2), max: same(2), target: { mean: 1, scale: 4, min: -8, max: 8 } },
  } };
}

/** How many cards with exactly this title (…-1 is not …-10) lie in a library on the disk. */
const inLibrary = (S, folder, mark) => { const at = path.join(S.home, 'data', folder), ends = new RegExp(`${mark}(?![0-9])`); try { return fs.readdirSync(at).filter((f) => f.endsWith('.json') && ends.test(fs.readFileSync(path.join(at, f), 'utf8'))).length; } catch { return 0; } };
const form = (fields) => { const f = new FormData(); for (const [k, x] of Object.entries(fields)) if (x instanceof Blob) f.append(k, x, `clip.${x.type.split('/')[1]}`); else f.append(k, x); return f; };
const ENDS = { completed: 'done', done: 'done', ready: 'done', analyzed: 'done', failed: 'failed', error: 'failed', cancelled: 'failed', stopped: 'failed' };
/** What a page reads at an address that gives a row with `status` and `error`. */
const row = (url, opts, pick = (d) => d) => async (v, o) => {
  let r; try { r = await v.ask('GET', url(o), undefined, { ms: 10_000, ...opts?.(v) }); } catch { return null; }
  if (r.http === 404 || r.http === 410) return { state: 'gone', say: r.message };
  if (r.http !== 200 || !r.data) return null;
  const d = pick(r.data, o);
  return { state: ENDS[d.status] ?? 'open', say: d.error || d.message || '', at: d.status, data: d };
};

/** S: { base, outside, pc, db(), clips, home, tmp, vault } */
export function kinds(S) {
  const blob = Object.fromEntries(Object.entries(S.clips).map(([name, file]) => [name, new Blob([fs.readFileSync(file)], { type: `video/${path.extname(file).slice(1)}` })]));
  const pcTimes = (o) => S.pc.times(o.id);
  const byPc = (more) => ({ where: 'PC', times: pcTimes, ...more });
  const one = (sql, ...given) => S.db().prepare(sql).pluck().get(...given);

  const list = {
    // ── ffmpeg and models in the API process ─────────────────────
    join: {
      where: 'API',
      async order(v) {
        const { uploadId } = await v.say('POST', '/api/combine/upload', form({ file: blob.other }));
        return { id: (await v.say('POST', '/api/combine', { sources: [{ uploadId }, { url: 'https://res.cloudinary.com/clips/one.mp4' }], title: v.mark })).jobId };
      },
      look: row((o) => `/api/combine/status/${o.id}`),
      whole: async (o, v) => { const b = await v.file(`/api/combine/file/${o.id}`); return b ? lasts(b, 27, S.tmp) : 'its file is not there'; },
    },
    film: {
      where: 'API + PC',
      async order(v) {
        const { projectId } = await v.say('POST', '/api/cinema', { masterPrompt: `A red kite over a quiet bay, ${v.mark}`, shotCount: 2 });
        const { renderId } = await v.say('POST', `/api/cinema/${projectId}/render`, { provider: 'optimized', optimizedMode: 'preview' });
        const first = await v.say('POST', '/api/ai-video/generate', { prompt: `A red kite, ${v.mark}`, provider: 'optimized', mode: 'preview', silentWake: true });
        await v.say('PATCH', `/api/cinema/render/${renderId}`, { shotJobIds: [first.jobId], status: 'rendering', phase: 'rendering', currentShotIndex: 0 });
        return { id: renderId, first: first.jobId };
      },
      look: row((o) => `/api/cinema/render/${o.id}`),
      whole: async (o, v, seen) => { const b = await v.file(seen.data.finalDownloadHref || '/api/nothing'); return b ? lasts(b, 8, S.tmp) : 'its file is not there'; },
      // Two shots belong to it, the second one ordered by the server, and one film out of both.
      times(o) {
        const shots = one("SELECT COUNT(DISTINCT jobId) FROM job_logs WHERE cinemaRenderId = ? AND jobId LIKE 'vid!_%' ESCAPE '!' AND msg LIKE '[director] %source=%'", o.id);
        const first = one('SELECT videoUrl FROM videos WHERE videoId = ?', o.first);
        return Math.max(1, shots, first ? one("SELECT COUNT(*) FROM combined_videos WHERE status = 'completed' AND instr(sources, ?) > 0", first) : 0);
      },
    },
    room: {
      where: 'API',
      async order(v) { const jobId = `room_${v.mark.replace(/-/g, '_')}`; await v.say('POST', '/api/room/analyze', form({ jobId, video: blob.two })); return { id: jobId }; },
      look: row((o) => `/api/room/status/${o.id}`, null, (d) => d.job ?? d),
      // A kill between the copy and its line in the database sends the copy again, under the same name: that replaces the
      // first one. Two different copies would be two.
      times: (o) => new Set(S.outside.list.filter((s) => s.what === 'upload' && s.whole && s.id === o.id).map((s) => s.sum)).size,
      asked: (o) => S.outside.list.filter((s) => s.what === 'upload' && s.id === o.id).length,
    },
    drawing: {
      where: 'API',
      async order(v) { const d = await v.say('POST', '/api/image-enhance', { engine: 'cloud', type: 'fast', prompt: `make it warmer ${v.mark}`, dataUrl: PICTURE }); return { id: d.imageId ?? d.jobId ?? d.id }; },
      look: row((o) => `/api/image-enhance/status/${o.id}`),
      times: (o, v) => S.outside.count('drawing', v.mark), asked: (o, v) => S.outside.asked('drawing', v.mark),
      // The answer was out and the kill came before it could stand in a file (scene `paid`): nobody can ask for that one again.
      hair: (o, v) => { const s = S.outside.list.find((x) => x.what === 'drawing' && x.whole && x.marks.includes(v.mark)); return !!s && S.restarts.some((r) => r.killed && r.killed - s.done > -50 && r.killed - s.done < 150); },
    },
    cobalt: {
      where: 'API',
      async order(v) { const d = await v.say('POST', '/api/yt-dl', { url: `https://www.youtube.com/watch?v=${randomBytes(8).toString('hex').slice(0, 11)}`, format: 'mp4', quality: '720', worker: 'cobalt' }); return { id: d.jobId ?? d.id }; },
      look: row((o) => `/api/yt-dl/status/${o.id}`),
      whole: async (o, v) => { const b = await v.file(`/api/yt-dl/file/${o.id}?k=${v.key}`); return b ? lasts(b, 14, S.tmp) : 'its file is not there'; },
    },
    // ── Answers on the same line ─────────────────────────────────
    cut: {
      where: 'API', waits: true,
      async order(v) { await v.say('POST', '/api/edit/process', form({ clips: blob.one, title: v.mark, quality: 'balanced', segments: JSON.stringify([]), durationSec: '14', trimStart: '0', trimEnd: '14' })); return { id: v.mark }; },
      times: (o, v) => inLibrary(S, 'edit-library', v.mark),
    },
    keep: {
      where: 'API', waits: true,
      async order(v) { await v.say('POST', '/api/realism/save-from-url', { url: 'https://res.cloudinary.com/clips/one.mp4', title: v.mark }); return { id: v.mark }; },
      times: (o, v) => inLibrary(S, 'realism-library', v.mark),
    },
    program: {
      where: 'API', waits: true,
      async order(v) { const r = await v.say('POST', '/api/code/run', { language: 'python', code: `print(42)  # ${v.mark}` }); if (r.stdout !== '42\n') throw new Error('not its answer'); return { id: v.mark }; },
    },
    // ── The consumer ─────────────────────────────────────────────
    chat: {
      where: 'consumer',
      async order(v) { const d = await v.say('POST', '/api/swarm/messages', { text: `a slow answer please ${v.mark}` }); return { id: d.run.runId, chat: d.run.chatId }; },
      look: row((o) => `/api/swarm/runs/${o.id}/trace`, null, (d) => d.run),
      whole: async (o, v) => { const r = await v.read(`/api/swarm/chats/${o.chat}`), said = r.data?.messages?.filter((m) => m.role === 'assistant') ?? []; return said.length !== 1 ? `${said.length} answers` : said[0].content?.length < 1100 ? `half an answer: ${said[0].content?.length} letters` : null; },
    },
    // ── The editor's worker ──────────────────────────────────────
    prepare: {
      where: 'editor',
      async order(v) { return { id: await upload(v, fs.readFileSync(S.clips.two)) }; },
      look: row((o) => `/api/editor/media/${o.id}`, null, (d) => d.media ?? d),
    },
    export: {
      where: 'editor',
      async order(v) {
        v.at = 'preparing'; const id = await upload(v, fs.readFileSync(S.clips.shot));
        for (const end = Date.now() + 90_000; ;) { const m = await v.ask('GET', `/api/editor/media/${id}`).catch(() => null), s = (m?.data?.media ?? m?.data)?.status; if (s === 'ready') break; if (s === 'failed') throw new Refused('the file could not be read', 200); if (Date.now() > end) throw new Error('the file never got ready'); await sleep(250); }
        const clip = { id: 'c1', type: 'media', mediaId: id, start: 0, in: 0, out: 4, reverse: true, color: { blur: 0.3, grain: 0.3 } };
        const doc = { v: 1, width: 1280, height: 720, fps: 30, background: { type: 'color', color: '#101828' }, tracks: [{ id: 't0', kind: 'visual', clips: [clip, { ...clip, id: 'c2', start: 4 }] }] };
        const p = await v.say('POST', '/api/editor/projects', { title: v.mark, doc });
        return { id: (await v.say('POST', `/api/editor/projects/${p.id}/renders`, { height: 720 })).id };
      },
      look: row((o) => `/api/editor/renders/${o.id}`),
      whole: async (o, v, seen) => { const b = await v.file(seen.data.url); return b ? lasts(b, 8, S.tmp) : 'its file is not there'; },
    },
    tool: {
      where: 'editor',
      async order(v) { return { id: (await v.say('POST', `/api/toolbox/jobs?${new URLSearchParams({ kind: 'video-speed', name: 'clip.mp4', options: '{"speed":0.5,"keepPitch":true}' })}`, fs.readFileSync(S.clips.two), { headers: { 'content-type': 'application/octet-stream' } })).job.id }; },
      look: row((o) => `/api/toolbox/jobs/${o.id}`, null, (d) => d.job),
      whole: async (o, v, seen) => { const b = await v.file(seen.data.url); return b ? lasts(b, 26, S.tmp) : 'its file is not there'; },
    },
    // ── Machine learning ─────────────────────────────────────────
    learn: {
      where: 'API child',
      async order(v) { const d = await v.say('POST', '/api/ml/runs', { model: 'test-slow', where: 'server', data: null, params: { steps: 150, ms: 20 } }, { headers: { 'x-player': '1' } }); return { id: d.run.id }; },
      look: row((o) => `/api/ml/runs/${o.id}`, null, (d) => d.run),
    },
    // A large file that the page sends piece by piece. Each piece has to be learned exactly once, in its order.
    feed: {
      where: 'API child',
      async order(v) {
        const file = sheet(), d = await v.say('POST', '/api/ml/runs', { model: 'test-pieces', where: 'server', data: file.data, seed: 11, params: { ms: 250 } }, { headers: { 'x-player': '1' } }), o = { id: d.run.id, parts: file.parts };
        const page = async () => {
          for (const end = Date.now() + 120_000; Date.now() < end; await sleep(250)) {
            try {
              const r = await v.ask('GET', `/api/ml/runs/${o.id}`, undefined, { ms: 8000 }), { run } = r.data ?? {};
              if (r.http === 404 || ['done', 'failed', 'stopped'].includes(run?.status)) return;
              if (run?.status === 'paused') await v.ask('POST', `/api/ml/runs/${o.id}/resume`, { print: file.data.file.print }, { headers: { 'x-player': '1' } });
              for (const [pass, part] of run?.feed?.want ?? []) { const body = file.piece(pass, part), a = await v.ask('PUT', `/api/ml/runs/${o.id}/pieces/${pass}/${part}`, body, { ms: 8000, headers: { 'content-type': 'application/octet-stream', 'x-player': '1', 'x-piece-sum': zlib.crc32(body).toString(16).padStart(8, '0') } }); if (a.http >= 400 && a.http !== 409 && a.http < 500) o.refusal = a.message; }
            } catch { /* the server is away: the page tries again */ }
          }
        };
        o.page = page();
        return o;
      },
      look: row((o) => `/api/ml/runs/${o.id}`, null, (d, o) => ({ ...d.run, error: o.refusal ?? d.run.error })),
      async whole(o, v) {
        const r = await v.read(`/api/ml/runs/${o.id}/model`), seen = JSON.stringify(r.data?.state?.seen), all = JSON.stringify(Array.from({ length: 2 * o.parts }, (_, k) => [Math.floor(k / o.parts), k % o.parts]));
        return seen === all ? null : `the pieces it learned are ${seen}`;
      },
    },
    // ── The PC with the graphics card ────────────────────────────
    video: byPc({
      async order(v) { return { id: (await v.say('POST', '/api/ai-video/generate', { prompt: `A red kite, ${v.mark}`, provider: 'optimized', mode: 'preview' })).jobId }; },
      // Once it is finished the address asks the place where videos are kept; the library on our side has it too.
      async look(v, o) {
        const seen = await row(() => `/api/ai-video/status/${o.id}`)(v, o);
        return seen?.state === 'gone' && one('SELECT COUNT(*) FROM videos WHERE videoId = ?', o.id) ? { state: 'done', say: '' } : seen;
      },
    }),
    picture: byPc({
      async order(v) { const d = await v.say('POST', '/api/image-enhance', { engine: 'atelier', workflow: 'flux-schnell', type: 't2i', prompt: `a red kite ${v.mark}` }); return { id: d.imageId ?? d.id }; },
      look: row((o) => `/api/image-enhance/status/${o.id}`),
    }),
    lipsync: byPc({
      async order(v) { return { id: (await v.say('POST', '/api/lipsync', { audioUrl: 'https://res.cloudinary.com/clips/shot.mp4', portraitUrl: 'https://res.cloudinary.com/clips/face.png' })).jobId }; },
      look: row((o) => `/api/lipsync/status/${o.id}`),
    }),
    audio: byPc({
      async order(v) { return { id: (await v.say('POST', '/api/audio', { kind: 'music', prompt: `calm piano ${v.mark}`, duration: 5 })).jobId }; },
      look: row((o) => `/api/audio/status/${o.id}`),
    }),
    mesh: byPc({
      async order(v) { return { id: (await v.say('POST', '/api/mesh/generate', { prompt: `a red chair ${v.mark}`, model: 'shap-e' })).jobId }; },
      look: row((o) => `/api/mesh/status/${o.id}`),
    }),
    face: byPc({
      async order(v) { return { id: (await v.say('POST', '/api/deepfake/generate', { kind: 'face-swap', sourceFaceDataUrl: PICTURE, targetImageDataUrl: PICTURE }, v.vault())).jobId }; },
      look: row((o) => `/api/deepfake/status/${o.id}`, (v) => v.vault()),
    }),
    download: byPc({
      async order(v) { const d = await v.say('POST', '/api/yt-dl', { url: `https://www.youtube.com/watch?v=${randomBytes(8).toString('hex').slice(0, 11)}`, format: 'mp4', quality: '720', worker: 'home' }); return { id: d.jobId ?? d.id }; },
      look: row((o) => `/api/yt-dl/status/${o.id}`),
      whole: async (o, v) => { const b = await v.file(`/api/yt-dl/file/${o.id}?k=${v.key}`); return b ? lasts(b, 4, S.tmp) : 'its file is not there'; },
    }),
    // ── People who play ──────────────────────────────────────────
    match: {
      where: 'API child', plays: true,
      async order(v) { return openMatch(S, v, { game: 'chess', seats: 2 }); },
      look: (v, o) => o.look(),
    },
  };
  return list;
}

async function upload(v, bytes, { stop = Infinity } = {}) {
  const begun = await v.say('POST', '/api/editor/media', { name: 'clip.mp4', bytes: bytes.length, type: 'video/mp4' });
  const { id, chunkBytes: size } = begun.media;
  for (let i = 0; i * size < bytes.length && i < stop; i += 1) await v.say('PUT', `/api/editor/media/${id}/chunks/${i}`, Buffer.from(bytes.subarray(i * size, (i + 1) * size)), { headers: { 'content-type': 'application/octet-stream' } });
  if (stop === Infinity) await v.say('POST', `/api/editor/media/${id}/complete`);
  return id;
}
export { upload };

let tables = 0;
/** People at one table or in one arena, whose pages come back by themselves after 1, 2, 4 and 8 seconds. */
export async function openMatch(S, v, { game, seats, watchers = 0, options = {} }) {
  // Each table sits in a network of its own: two open rooms from one are all that is allowed.
  const root = S.base.replace(/^http/, 'ws'), all = [], net = tables += 1;
  const come = async (i, more) => { const c = await connect(root, { name: `P${i}`, ip: `10.9.${net % 250}.${i + 1}`, ...more }).catch((err) => { throw new Cut(err.message); }); return { i, c, key: c.key, back: 0 }; };
  // The rooms answer a moment later than the rest of the server; the page tries again.
  let host; for (const end = Date.now() + 15_000; !host;) try { host = await come(0); } catch (err) { if (Date.now() > end) throw err; await sleep(1000); }
  all.push(host);
  host.c.send('open', { game, options, isOpen: true, watch: true, seats });
  await host.c.until(() => host.c.room, 8000, 'the room opens').catch((err) => { throw new Refused(host.c.last('no')?.say ?? err.message); });
  const { id } = host.c.room;
  const m = { id, all, closed: false, longest: 0 };
  // The page of each of them: when the line is gone it tries again, with the token of the seat, and says again that it is ready.
  const page = async (p) => {
    for (let gone = 0, tries = 0; !m.closed; await sleep(100)) {
      if (!p.c?.closed && p.c?.room) { if (!p.watches && !['playing', 'countdown', 'over'].includes(p.c.room.status) && Date.now() - (p.ready ?? 0) > 1000) { p.ready = Date.now(); p.c.send('ready', { on: true }); } continue; }
      gone ||= Date.now(); p.busy = true;
      if (p.c) await sleep([1000, 2000, 4000][tries] ?? 8000);
      if (m.closed) break;
      try {
        const token = p.c?.token || p.token, next = await come(p.i, { key: p.key });
        p.token = token; p.key = next.key;
        next.c.send('join', { code: id, ...(token && { seat: token }), ...(p.watches && { watch: true }) });
        await next.c.until(() => next.c.room || next.c.last('no'), 5000, 'back in');
        if (next.c.room) { const first = !p.c; p.c = next.c; p.lost = null; p.busy = false; tries = 0; if (!first) { p.back += 1; m.longest = Math.max(m.longest, Date.now() - gone); } gone = 0; continue; }
        p.lost = next.c.last('no')?.say ?? 'no'; next.c.kill();
        if (/not there|closed/i.test(p.lost)) { p.busy = false; return; }
      } catch (err) { p.lost = err.message.split('\n')[0]; }
      p.c ??= { closed: true, kill() {} };
      if ((tries += 1) > 6) { p.busy = false; return; }
    }
  };
  for (let i = 1; i < seats + watchers; i += 1) all.push({ i, c: null, back: 0, watches: i >= seats });
  // One after the other, so that the players get the seats and the watchers come later.
  const pages = [page(host)];
  for (const p of all.slice(1)) { pages.push(page(p)); for (const end = Date.now() + 20_000; !p.c?.room && !p.lost && Date.now() < end && !p.watches;) await sleep(25); }
  m.turn = Promise.all(pages);
  for (const end = Date.now() + 45_000; Date.now() < end && !(['playing', 'over'].includes(host.c.room?.status) && !host.busy) && !all.some((p) => p.lost && !p.busy);) await sleep(50);
  m.look = async () => {
    if (all.some((p) => p.busy)) return { state: 'open', say: '' };
    const lost = all.filter((p) => !p.c || p.c.closed || p.lost);
    if (lost.length) return { state: 'gone', say: lost[0].lost ?? 'the line ended' };
    const away = all.filter((p) => !p.watches && p.c.seat < 0);
    if (away.length) return { state: 'gone', say: 'without a seat' };
    return ['playing', 'countdown'].includes(host.c.room.status) ? { state: 'done', say: '' } : { state: host.c.room.status === 'over' ? 'done' : 'open', say: host.c.room.status };
  };
  m.close = async () => { m.closed = true; await m.turn; for (const p of all) try { p.c.kill(); } catch { /* gone */ } };
  return m;
}
