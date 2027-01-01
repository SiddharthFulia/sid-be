// Everybody who is at the server at the same time, each kind in a process of its own (mix.mjs starts them):
//
//   asker      asks the ordinary routes at a steady pace, whether the last one was answered or not. Its figures are the ones that count
//   players    24 people in six live matches, who play like the computer
//   trainers   keep every slot of the server at work, and the graphics card
//   files      a hundred people with a file of 150 MB each in the line. Whoever has the turn sends, either as fast as their line allows or, only
//              to compare, as fast as this machine can
//   works      exports of the video editor and jobs of the tools, one after the other, with the real ffmpeg
//   chat       four people who talk with the agents
//   visitors   fifty people who look around
//   world      what is not on the server: the message broker, the models of the chat, and the PC with the graphics card (pretended)
//
// Words: 'go', 'rest' (and it says when it has come to rest), 'figures' (since the last time), 'connections kept|new', 'speed real|full'.
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const [, , role, port, root, home] = process.argv, S = { port: Number(port), closing: new Set() };
const own = (file) => import(pathToFileURL(path.join(root, file)));
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); }), one = (n) => Math.round(n * 10) / 10;
const at = (list, part) => [...list].sort((a, b) => a - b)[Math.max(0, Math.ceil(list.length * part) - 1)] ?? 0;
const few = (list) => ({ n: list.length, p50: one(at(list, 0.5)), p95: one(at(list, 0.95)), p99: one(at(list, 0.99)), longest: one(list.reduce((a, b) => Math.max(a, b), 0)) });
const count = (o, k) => { o[k] = (o[k] ?? 0) + 1; };

process.env.STRESS_ROOT = root;
const { ask, connections, file, pack, visitor } = await import('./visitor.mjs'), { card } = await import('./card.mjs');
const ORIGIN = process.env.MIX_ORIGIN;
/** Somebody with a browser and an address of their own, as the page sends them. */
const person = (more = {}) => { const v = visitor(S), { headers } = v; v.headers = (x = {}) => headers({ origin: ORIGIN, ...x }); return Object.assign(v, more); };
let on = false, resting = Promise.resolve(), real = true;

// The lines. A visitor sends 100 Mbit/s at most. All together no more than the server takes: two cores of the ARM machine have 2 Gbit/s
// ("1 Gbps per OCPU", docs.oracle.com/en-us/iaas/Content/Compute/References/computeshapes.htm, meant for traffic inside their own network;
// from outside it may be less). The PC with the card fetches over such a line of 100 Mbit/s too.
const LINE = 12_500_000 / 1000, SERVER = 250_000_000 / 1000, AT_ONCE = 65_536, together = { free: 0 };
/** Writes as such a line does. `line`: shared by all that one person sends at the same time. */
const paced = (bytes, line) => (req) => {
  let sent = 0;
  const step = () => {
    for (;;) {
      if (req.destroyed) return;
      const now = performance.now(), free = Math.max(line.free, together.free);
      if (free > now) { setTimeout(step, free - now); return; }
      const part = bytes.subarray(sent, sent + AT_ONCE); sent += part.length;
      line.free = Math.max(line.free, now - 20) + part.length / LINE; together.free = Math.max(together.free, now - 20) + part.length / SERVER;      // a timer that came late is made up for
      const more = req.write(part);
      if (sent >= bytes.length) { req.end(); return; }
      if (!more) { req.once('drain', step); return; }
    }
  };
  step();
};
/** Sleeps, but not longer than the work goes on. */
const pause = async (ms) => { for (const end = Date.now() + ms; on && Date.now() < end;) await sleep(Math.min(100, end - Date.now())); };
/** `many` people who do `work(i)` again and again while it goes on. */
const lines = (many, work) => { resting = Promise.all(Array.from({ length: many }, async (_, i) => { while (on) try { await work(i); } catch (err) { failed(err); await pause(1000); } })); };
const wrong = {};
const failed = (err) => count(wrong, String(err.message).slice(0, 140));
const wrongs = () => { const now = { ...wrong }; for (const k in wrong) delete wrong[k]; return Object.keys(now).length ? { wrong: now } : {}; };

const parts = {
  /** Fifty questions a second. A standstill of half a second is 25 slow answers then, as it is for 25 visitors, and not one. */
  async asker() {
    const ROUTES = ['/health', '/stats', '/player/me', '/rooms/ticket', '/games/counts', '/player/saves'], EVERY = 20;
    const books = [], revs = []; for (let i = 0; i < 12; i++) { books.push(await person().join()); revs.push(0); }
    let took = [], by = {}, bad = {}, slow = [], late = [], open = 0, most = 0, n = 0, next = performance.now();
    const question = async (k) => {
      const route = ROUTES[k % ROUTES.length], b = Math.floor(k / ROUTES.length) % books.length, v = books[b], writes = route === '/player/saves', begun = Date.now(); open += 1; most = Math.max(most, open);
      const a = await v.ask(writes ? 'PUT' : 'GET', route, writes ? { changes: [{ key: 'rope-best', value: String(k), rev: revs[b] }] } : undefined, { timeout: 20_000, headers: { 'x-real-ip': `10.200.${(k >> 8) & 255}.${k & 255}` } }); open -= 1;
      if (writes) revs[b] = Number(/"rope-best":(\d+)/.exec(a.bytes?.toString() ?? '')?.[1] ?? revs[b]);
      if (a.ok) { took.push(a.took); (by[route] ??= []).push(a.took); if (a.took > 15) slow.push({ route, ms: one(a.took), begun }); } else { count(bad, `${route} ${a.http} ${a.code ?? ''}`); (bad.at ??= []).push(begun); }
    };
    const look = () => { const t = performance.now(); if (!on) { next = t; return; } for (; next <= t; next += EVERY) { late.push(t - next); question(n); n += 1; } };
    // A timer of Windows comes up to 15.6 ms late. There it looks all the time, which takes a core, and the cores of the askers have room for that.
    if (process.platform === 'win32') { const again = () => { look(); setImmediate(again); }; again(); } else setInterval(look, 2);
    return { figures: () => { const f = { ...few(took), by: Object.fromEntries(Object.entries(by).map(([r, list]) => [r, few(list)])), bad, slow: slow.sort((a, b) => b.ms - a.ms).slice(0, 12), open: most, own: one(at(late, 0.99)) }; took = []; by = {}; bad = {}; slow = []; late = []; most = open; return f; } };
  },

  async players() {
    const { connect } = await own('tests/rooms/client.mjs'), { GAMES } = await own('services/rooms/shared/games/list.js'), games = [], all = [];
    let gaps = [], lates = [], jumps = 0, missing = 0, again = 0, away = [], n = 0, still = 0; const SMOOTH = 60;
    { let was = performance.now(); setInterval(() => { const t = performance.now(); still = Math.max(still, t - was - 10); was = t; }, 10); }
    for (const [id, g] of Object.entries(GAMES)) if (g.kind === 'live' && fs.existsSync(path.join(root, `services/rooms/shared/games/${id}.js`))) games.push({ id, seats: g.seats, rules: (await own(`services/rooms/shared/games/${id}.js`)).default });
    const come = async (me) => { for (let k = 0; ; k++) try { return await connect(`ws://127.0.0.1:${port}`, { key: me.key, name: me.name, ip: me.ip, origin: ORIGIN }); } catch (err) { if (!on || k > 200) throw err; await sleep(250); } };
    const enter = async (words, rules) => {
      n += 1; const me = { key: randomBytes(24).toString('base64url'), name: `Guest${n}`, ip: `198.51.100.${n}`, rules, p: null }; all.push(me);
      const sit = async (say) => {
        const p = await come(me); p.send(...say); await p.until(() => p.room, 20_000, `${me.name} sits down`); me.p = p; me.room = p.room.id;
        let last = 0, tick = 0, begin = null; const line = []; lates.push(line);
        // At full speed a picture comes with every second step, unless nothing moved. How late one is: against the quickest of the sixty that follow. Not of those before: when the clock was put back, all are later from then on, and that is counted as lost steps.
        p.onPicture = () => { const t = performance.now(), fresh = p.begin !== begin; begin = p.begin; if (fresh) lates.push(line.splice(0)); line.push({ off: t - p.tick * 7.8125, at: Date.now() }); if (last && !fresh && t - last < 5000) { gaps.push(t - last); const gone = (p.tick - tick) / 2 - 1; if (gone > 0) { jumps += 1; missing += gone; } } last = t; tick = p.tick; };
        const mind = { level: 2, rand: n };
        const play = setInterval(() => {
          if (p.closed) { clearInterval(play); return; }
          if (['gather', 'result'].includes(p.room?.status) && !p.room.seats[p.seat]?.ready) p.send('ready', { on: true });
          if (p.playing && p.picture && p.seat >= 0) try { p.input(rules, rules.bot(p.state(rules), p.seat, mind)); } catch { /* a match that is over */ }
        }, 33), ping = setInterval(() => { if (p.closed) clearInterval(ping); else p.ping(); }, 1000);
        // As the page does when its line is gone: it comes back to the same seat.
        p.ws.on('close', async () => { if (!on) return; const from = Date.now(), token = p.token; again += 1; try { await sit(['join', { code: me.room, ...(token && { seat: token }) }]); away.push(Date.now() - from); } catch (err) { failed(err); } });
        return p;
      };
      return sit(words);
    };
    const go = async () => { all.length = 0; n = 0; for (let r = 0; r < 6; r++) { const g = games[r % games.length], k = Math.min(4, Math.max(...g.seats)), host = await enter(['open', { isOpen: true, game: g.id, seats: Math.min(...g.seats.filter((s) => s >= k)) }], g.rules); for (let i = 1; i < k; i++) await enter(['join', { code: host.room.id }], g.rules); } for (const end = Date.now() + 20_000; Date.now() < end && !all.every((m) => m.p.playing);) await sleep(100); };
    const rest = async () => { for (const m of all) m.p?.close().catch(() => {}); await sleep(500); };
    return { go, rest, figures: () => { const f = { ...few(gaps), late: (() => { const all2 = [], worst = []; for (const l of lates) { const offs = l.map((x) => x.off); offs.forEach((x, i) => { const ms = x - Math.min(...offs.slice(i, i + 60)); all2.push(ms); if (ms > SMOOTH) worst.push({ at: l[i].at, ms: one(ms) }); }); } return { ...few(all2), tooLate: worst.length, when: worst.sort((a, b) => a.at - b.at).slice(0, 200) }; })(), missing: Math.round(missing), jumps, own: one(still), again, away: away.length ? few(away) : null, gone: all.filter((m) => !m.p || m.p.closed).length, people: all.length, games: games.slice(0, 6).map((g) => g.id).join(', '), ...wrongs() }; gaps = []; for (const l of lates) l.length = 0; lates = lates.slice(-200); still = 0; jumps = 0; missing = 0; again = 0; away = []; return f; } };
  },

  async trainers() {
    const said = await person().get('/sets'), sets = said.data?.items; if (!sets) throw new Error(`the sample sets: ${said.http} ${said.code ?? ''}`);
    const fit = sets.filter((s) => s.task === 'regression').sort((a, b) => b.features - a.features)[0], rows = Math.min(5000, fit.most?.server || fit.rows), slots = (await person().get('/status')).data?.server?.slots ?? 1;
    let took = { server: [], gpu: [] }, waited = [], ends = {}, seed = 0, seen = [];
    setInterval(async () => { if (!on) return; const s = (await person().get('/status')).data?.server; if (s) seen.push([s.slots ?? 1, Number(s.running ?? 0)]); }, 1000);
    const go = () => {
      const many = Math.max(slots, 2) + 2;                         // the server may open a second slot later
      lines(many + 1, async (i) => {
        const where = i < many ? 'server' : 'gpu', v = person(), a = await v.post('/runs', { model: 'kernel-ridge', where, params: {}, seed: (seed += 1), data: { set: fit.id, rows } }), ordered = Date.now();
        if (!a.data?.run) { count(ends, `${a.http} ${a.code}`); await pause(1000); return; }
        const r = v.follow(a.data.run.id); let begun = 0;
        while (on && !r.over) { await sleep(100); if (!begun && r.events.some((e) => e.type === 'run.started')) { begun = Date.now(); waited.push(begun - ordered); } }
        r.close(); if (r.over) { count(ends, `${where} ${r.over.type}${r.over.code ? ` ${r.over.code}` : ''}`); if (r.over.type === 'run.done') took[where].push(Date.now() - begun); } else await v.post(`/runs/${a.data.run.id}/stop`);
      });
    };
    return { ready: `kernel-ridge on ${fit.id}, ${rows} x ${fit.features}, ${slots} slots`, go, rest: () => resting, figures() { const f = { slots: [...new Set(seen.map(([s]) => s))], atWork: seen.reduce((n, [, r]) => Math.max(n, r), 0), ends, server: few(took.server), gpu: few(took.gpu), waited: few(waited), ...wrongs() }; took = { server: [], gpu: [] }; waited = []; ends = {}; seen = []; return f; } };
  },

  async files() {
    // 52 pieces of 65,536 rows with ten columns: 150 MB. Four blocks of numbers take turns, so that nobody here has to make or pack 150 MB for every file.
    const PARTS = 52, N = 65_536, D = 10, f = file({ rows: PARTS * N, d: D, parts: PARTS, seed: 5, even: true }), blocks = Array.from({ length: 4 }, (_, k) => { const { X, y } = f.numbers(k), plain = Buffer.concat([Buffer.from(X.buffer), Buffer.from(y.buffer)]); return { plain, small: zlib.gzipSync(plain, { level: 1 }) }; });
    const empty = new Float32Array(0);
    /** One piece as the page sends it: packed when that helps. A gzip may consist of several. */
    f.piece = (pass, part, { gzip = true } = {}) => { const head = pack({ n: N, d: D, type: 'f32', y: true, pass, part, of: PARTS, from: part * N }, empty), b = blocks[part % 4], sum = zlib.crc32(b.plain, zlib.crc32(head)).toString(16).padStart(8, '0'); return { body: Buffer.concat(gzip ? [zlib.gzipSync(head), b.small] : [head, b.plain]), sum, headers: { 'x-piece-sum': sum, ...(gzip && { 'content-encoding': 'gzip' }) } }; };
    let bytes = 0, pieces = {}, taken = [], refused = {}, since = Date.now(), line = [], ends = {}, sending = [];
    setInterval(() => { if (on) sending.push(line.filter((l) => l.s?.flying.size).length); }, 250);
    // Comes back when somebody sends, or after ten seconds.
    const go = async () => { lines(100, sender); for (const end = Date.now() + 10_000; Date.now() < end && !line.some((l) => l.s?.flying.size);) await sleep(100); };
    const sender = async (i) => {
      await pause(i * 20);
      const v = person(), mine = { free: 0 }, { put } = v, where = i % 3 === 2 ? 'gpu' : 'server', gzip = i % 2 === 0;
      v.put = (url, body, o) => put(url, real && Buffer.isBuffer(body) ? paced(body, mine) : body, o);
      const a = await v.post('/runs', { model: i % 4 === 3 ? 'neural-network' : 'linear-regression', where, params: {}, seed: i, data: f.data });
      if (!a.data?.run) { count(refused, `${where} ${a.http} ${a.code}: ${a.message}`); await pause(Math.min(a.retryAfterMs ?? 3000, 5000) * (0.7 + Math.random() * 0.6)); return; }
      const r = v.follow(a.data.run.id), me = { where, r }, tabs = Array.from({ length: Number(process.env.TABS ?? 1) - 1 }, () => v.follow(a.data.run.id)); line.push(me);
      const s = v.feed(a.data.run.id, { ...f, piece: (p, q) => f.piece(p, q, { gzip }) }, r, { onAnswer: (x, _, __, word) => { taken.push(x.took); count(pieces, x.ok ? word : `${x.http} ${x.code}`); } }); me.s = s;
      let was = 0; while (on && !r.over) { await sleep(100); bytes += s.bytes - was; was = s.bytes; }
      s.stop(); line = line.filter((x) => x !== me); if (r.over) count(ends, `${where} ${r.over.type}${r.over.code ? ` ${r.over.code}` : ''}`); else await v.post(`/runs/${a.data.run.id}/stop`); r.close(); for (const t of tabs) t.close();
    };
    return { ready: `${Math.round(f.bytes / 1e6)} MB each, a piece ${one(blocks[0].small.length / 1e6)} MB packed and ${one(blocks[0].plain.length / 1e6)} MB unpacked`, go, rest: () => resting, figures() { const seconds = (Date.now() - since) / 1000, x = { speed: real ? 'as their lines allow' : 'as fast as it goes', sendingAtOnce: { usually: at(sending, 0.5), most: at(sending, 1) }, inLine: line.length, listening: line.filter((l) => l.r.opened).length, mbASecond: one(bytes / 1e6 / seconds), pieces, answer: few(taken), ...(Object.keys(refused).length && { refused }), ends, ...wrongs() }; bytes = 0; pieces = {}; taken = []; refused = {}; ends = {}; sending = []; since = Date.now(); return x; } };
  },

  async works() {
    const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg', clip = path.join(home, 'clip.mp4'), made = spawnSync(FFMPEG, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=12', '-f', 'lavfi', '-i', 'sine=440:r=48000:d=12', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-crf', '28', '-c:a', 'aac', '-shortest', clip]);
    if (made.status !== 0) throw new Error(`there is no ffmpeg here that can make a clip (FFMPEG_PATH): ${made.error?.message ?? String(made.stderr).slice(0, 300)}`);
    const bytes = fs.readFileSync(clip), LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; let took = { export: [], ready: [], tool: [] }, ends = {};
    const call = (v, method, url, body, headers = {}) => ask(S, method, `/api${url}`, { headers: { origin: ORIGIN, 'x-real-ip': v.ip, ...(body && { 'content-type': Buffer.isBuffer(body) ? 'application/octet-stream' : 'application/json' }), ...v.own, ...headers }, body: body && (Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body))) });
    const good = (a, what) => { if (!a.ok) throw new Error(`${what}: ${a.http} ${a.code ?? ''} ${a.message ?? ''}`); return a.data; };
    const until = async (look) => { for (;;) { const x = await look(); if (x || !on) return x; await pause(500); } };
    const exporting = async () => {
      const v = { ip: person().ip, own: { 'x-workspace-key': randomBytes(24).toString('base64url') } }, { media } = good(await call(v, 'POST', '/editor/media', { name: 'clip.mp4', bytes: bytes.length, type: 'video/mp4' }), 'upload'), size = good(await call(v, 'GET', '/editor/limits'), 'limits').chunkBytes ?? 4 * 2 ** 20;
      for (let i = 0; i * size < bytes.length; i++) { const part = bytes.subarray(i * size, (i + 1) * size); good(await call(v, 'PUT', `/editor/media/${media.id}/chunks/${i}`, part, { 'x-chunk-sha256': createHash('sha256').update(part).digest('hex') }), 'a part of it'); }
      let from = Date.now(); good(await call(v, 'POST', `/editor/media/${media.id}/complete`, {}), 'complete');
      if (!await until(async () => { const m = good(await call(v, 'GET', `/editor/media/${media.id}`), 'media'); if (m.status === 'failed') throw new Error('the clip was refused'); return m.status === 'ready'; })) return; took.ready.push(Date.now() - from);
      const doc = { v: 1, width: 1280, height: 720, fps: 30, background: { type: 'color', color: '#101828' }, tracks: [{ id: 't1', kind: 'visual', clips: [0, 1].map((k) => ({ id: `c${k}`, type: 'media', mediaId: media.id, start: k * 11.5, in: 0, out: 11.5 })) }] }, p = good(await call(v, 'POST', '/editor/projects', { title: 'Mix', doc }), 'project');
      while (on) {
        from = Date.now(); const r = await call(v, 'POST', `/editor/projects/${p.id}/renders`, { height: 720, quality: 'small' }); if (r.http === 429) return; good(r, 'export');
        const end = await until(async () => { const x = good(await call(v, 'GET', `/editor/renders/${r.data.id}`), 'export'); return ['done', 'failed', 'stopped'].includes(x.status) ? x.status : null; }); if (!end) { await call(v, 'POST', `/editor/renders/${r.data.id}/stop`, {}); return; }
        count(ends, `export ${end}`); took.export.push(Date.now() - from);
      }
    };
    const tooling = async () => {
      const v = { ip: person().ip, own: { 'x-toolbox-key': [...randomBytes(32)].map((b) => LETTERS[b % 32]).join('') } };
      for (let k = 0; on && k < 8; k++) {
        const [kind, options] = [['video-rotate', { turn: 90 }], ['video-convert', { to: 'webm' }]][k % 2], from = Date.now(), { job } = good(await call(v, 'POST', `/toolbox/jobs?${new URLSearchParams({ kind, name: 'clip.mp4', options: JSON.stringify(options) })}`, bytes), kind);
        const end = await until(async () => { const { job: j } = good(await call(v, 'GET', `/toolbox/jobs/${job.id}`), kind); return ['done', 'failed'].includes(j.status) ? j.status : null; }); if (end) { count(ends, `${kind} ${end}`); took.tool.push(Date.now() - from); }
        await call(v, 'DELETE', `/toolbox/jobs/${job.id}`);
      }
    };
    return { ready: `a clip of 12 s in 720p, ${one(bytes.length / 1e6)} MB`, go: () => lines(2, (i) => (i ? tooling() : exporting())), rest: () => resting, figures() { const f = { ends, ready: few(took.ready), export: few(took.export), tool: few(took.tool), ...wrongs() }; took = { export: [], ready: [], tool: [] }; ends = {}; return f; } };
  },

  async chat() {
    let took = [], first = [], ends = {}, events = 0;
    const WORDS = ['Let the swarm look into this', 'Please remember that I like green tea', 'Tell me a slow story', 'swarm: check these numbers', 'What is this?'];
    const talk = async (i) => {
      const ip = person().ip, key = randomBytes(24).toString('base64url'), headers = { origin: ORIGIN, 'x-real-ip': ip, 'x-workspace-key': key, 'content-type': 'application/json' }; let chatId;
      for (let k = 0; on && k < 5; k++) {
        const from = Date.now(), a = await ask(S, 'POST', '/api/swarm/messages', { headers, body: Buffer.from(JSON.stringify({ ...(chatId && { chatId }), text: WORDS[(i + k) % WORDS.length] })) });
        if (!a.ok) { count(ends, `${a.http} ${a.code}`); await pause(3000); continue; }
        chatId = a.data.chat.chatId; const end = await listen(a.data.run.runId, headers, from); count(ends, end ?? 'cut short'); if (end === 'run.done') took.push(Date.now() - from);
        await ask(S, 'GET', '/api/swarm/chats', { headers }); await ask(S, 'GET', `/api/swarm/chats/${chatId}`, { headers }); await pause(1500);
      }
    };
    const listen = (id, headers, from) => new Promise((done) => {
      let text = '', heard = false; const req = http.request({ host: '127.0.0.1', port, path: `/api/swarm/runs/${id}/events`, headers, agent: false }, (res) => {
        res.setEncoding('utf8'); res.on('data', (d) => { text += d; for (let i; (i = text.indexOf('\n\n')) >= 0; text = text.slice(i + 2)) { const type = /^event: (.*)$/m.exec(text.slice(0, i))?.[1]; if (!type) continue; events += 1; if (type === 'delta' && !heard) { heard = true; first.push(Date.now() - from); } if (/^run\.(done|failed|stopped)$/.test(type)) { req.destroy(); stop(type); } } }); res.on('close', () => stop(null)); res.on('error', () => {});
      }), look = setInterval(() => { if (!on) { req.destroy(); stop(null); } }, 200), stop = (x) => { clearInterval(look); done(x); }; req.on('error', () => stop(null)); req.end();
    });
    return { go: () => lines(4, talk), rest: () => resting, figures() { const f = { ends, answer: few(took), firstWord: few(first), events, ...wrongs() }; took = []; first = []; ends = {}; events = 0; return f; } };
  },

  async visitors() {
    const LOOKS = (process.env.MIX_LOOKS ?? '/health /stats /games/counts /player/me /ml/status /ml/sets /rooms/ticket /chess/openings /chess/puzzles/users /chess/games /chess/matches/lobby/live /games/scores?game=flappy /agents /api-catalog /osint/tools /city-graphs /image-tools /vision/health /editor/limits /toolbox/limits /swarm/status /ai-video/providers /audio/list /realism/presets').split(' ');
    const people = Array.from({ length: 50 }, () => person()); let took = {}, bad = {}, n = 0;
    const note = (route, a) => { const name = route.split('?')[0]; (took[name] ??= []).push(a.took); n += 1; if (!a.ok) count(bad, `${name} ${a.http} ${a.code ?? ''}`); };
    const go = () => lines(50, async (i) => {
      const v = people[i]; await pause(Math.random() * 1000);
      for (let k = i; on; k++) {
        const route = LOOKS[k % LOOKS.length], own2 = /^\/(editor|swarm)/.test(route) ? { 'x-workspace-key': v.key } : /^\/toolbox/.test(route) ? { 'x-toolbox-key': 'ABCDEFGHJKMNPQRSTVWXYZ0123456789' } : {};
        note(route, await v.ask('GET', route, undefined, { headers: { 'accept-encoding': 'gzip', ...own2 } }));
        // Every now and then somebody does something: signs in (an expensive hash), saves, likes a game.
        if (k % 20 === 0) { v.id ? note('login', await v.login(v.id)) : await v.join().then(() => {}, failed); } else if (k % 7 === 0) note('like', await v.ask('POST', '/games/like', { game: 'flappy', on: k % 2 === 0 }));
        await pause(600 + Math.random() * 800);
      }
    });
    return { go, rest: () => resting, figures() { const f = { questions: n, slowest: Object.fromEntries(Object.entries(took).map(([r, list]) => [r, few(list)]).sort((a, b) => b[1].p95 - a[1].p95).slice(0, 5).map(([r, x]) => [r, `${x.p50}/${x.p95}/${x.longest}`])), bad, ...wrongs() }; took = {}; bad = {}; n = 0; return f; } };
  },

  async world() {
    const { startBroker } = await own('tests/swarm/broker.mjs'), broker = await startBroker(Number(process.env.MIX_BROKER)), { fakeFetch } = await own('tests/swarm/fake-models.mjs'); let asked = 0;
    http.createServer((req, res) => {
      const body = []; req.on('data', (d) => body.push(d)); req.on('end', async () => {
        asked += 1;
        try { const a = await fakeFetch(req.headers['x-asked'] ?? '', { method: req.method, body: Buffer.concat(body).toString() }); res.writeHead(a.status, Object.fromEntries(a.headers)); if (a.body) for await (const d of a.body) res.write(d); res.end(); } catch (err) { failed(new Error(`${new URL(req.headers['x-asked']).hostname}: ${err.message}`)); res.writeHead(502); res.end(); }
      });
    }).listen(Number(process.env.MIX_WORLD), '127.0.0.1');
    let pc = null, pieces = 0; const go = () => { pc ??= card(S, { models: ['kernel-ridge', 'linear-regression', 'neural-network'], token: process.env.MIX_TOKEN, msPerPiece: real ? 230 : 30, msPerRun: 4000 }); }, speed = () => { if (pc) pc.msPerPiece = real ? 230 : 30; };
    return { ready: `broker ${broker.port}`, go, speed, figures() { const f = { asked, cardPieces: (pc?.pieces ?? 0) - pieces, ...(pc?.log.length && { card: pc.log.splice(0).slice(0, 4) }), ...wrongs() }; asked = 0; pieces = pc?.pieces ?? 0; return f; } };
  },
};

process.on('disconnect', () => process.exit(0));
// Whoever measures goes before whoever only makes work. Only root may go below 0 on Linux.
const MEASURES = ['asker', 'players'].includes(role); try { os.setPriority(process.platform === 'win32' ? (MEASURES ? -14 : 0) : MEASURES ? 0 : 5); } catch { /* then as it is */ }
try {
  const part = await parts[role]();
  process.on('message', async (word) => {
    try {
      if (word === 'go') { on = true; await part.go?.(); process.send({ gone: true }); }
      if (word === 'rest') { on = false; await part.rest?.(); process.send({ rested: true }); }
      const [what, how] = word.split(' ');
      if (what === 'connections') { connections(how === 'kept'); process.send({ set: true }); }
      if (what === 'speed') { real = how === 'real'; part.speed?.(); process.send({ set: true }); }
      if (word === 'figures') process.send({ figures: part.figures() });
    } catch (err) { process.send({ broken: `${role}: ${err.message}` }); }
  });
  connections(false); process.send({ ready: part.ready ?? true });
} catch (err) { process.send({ broken: `${role}: ${err.stack}` }); }
