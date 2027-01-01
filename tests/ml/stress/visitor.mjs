// People who train, without a page: every request of services/ml/README.md, the event stream, and a file in pieces.
//
//   const v = visitor(S)                     a guest with a key and an address of their own
//   await v.join()                           … who makes an account (the key comes along)
//   await v.post('/runs', { … })             { http, ok, code, message, data, retryAfterMs, took }; never throws for an answer
//   const r = await v.follow(run.id)         r.events, r.place, r.feed, await r.until(test), r.close()
//   await v.feed(run, file, { … })           sends what `run.feed` wants, as the page does. `speed`: bytes a second
import crypto from 'node:crypto';
import http from 'node:http';
import zlib from 'node:zlib';
import { sleep } from './stand.mjs';

export const PAGE = 'http://localhost:3170';
export const PASS = 'quiet otters swim';
const agentFor = (kept) => new http.Agent({ keepAlive: kept, maxSockets: Infinity, maxFreeSockets: 64 });
let agent = agentFor(true);
/** kept: the connections stay open and are used again. Otherwise every question has a new one, as nginx asks when its settings say nothing else. */
export const connections = (kept) => { agent = agentFor(kept); };
let people = 0;
export const address = () => { people += 1; return `10.${(people >> 16) & 255}.${(people >> 8) & 255}.${people & 255}`; };
export const newKey = () => crypto.randomBytes(24).toString('base64url');

/**
 * One request with every byte under our control. `body`: a Buffer, or (req) => … that writes by itself.
 * A connection that was idle for five seconds may be closed by the server just as it is used again. Browsers then ask once more, and so do we.
 */
export async function ask(S, method, path, options = {}) {
  const a = await once(S, method, path, options);
  return a.code === 'ECONNRESET' && a.reused && a.idle > 4000 && typeof options.body !== 'function' ? once(S, method, path, options) : a;
}
function once(S, method, path, { headers = {}, body, timeout = 120_000, raw = false } = {}) {
  return new Promise((done) => {
    const from = performance.now(), own = { ...headers };
    for (const k of Object.keys(own)) if (own[k] === null || own[k] === undefined) delete own[k];
    if (Buffer.isBuffer(body) && own['content-length'] === undefined && own['transfer-encoding'] === undefined) own['content-length'] = body.length;
    const req = http.request({ host: '127.0.0.1', port: S.port, method, path, headers: own, agent });
    let over = false, idle = 0;
    req.on('socket', (s) => { idle = s.usedAt ? Date.now() - s.usedAt : 0; });
    const end = (answer) => { if (over) return; over = true; if (req.socket) req.socket.usedAt = Date.now(); clearTimeout(timer); done({ took: performance.now() - from, ...answer }); };
    const timer = setTimeout(() => { req.destroy(); end({ http: 0, code: 'NO_ANSWER', message: `no answer in ${timeout} ms` }); }, timeout);
    req.on('error', (err) => end({ http: 0, code: err.code || 'CUT', message: err.message, reused: req.reusedSocket, idle }));
    req.on('response', (res) => {
      const parts = []; let first = 0;
      res.on('data', (d) => { first ||= performance.now() - from; parts.push(d); });
      res.on('error', () => {});
      res.on('close', () => {
        const bytes = Buffer.concat(parts); let json = null;
        if (!raw) try { json = JSON.parse(bytes); } catch { /* not JSON */ }
        end({ http: res.statusCode, ok: res.statusCode < 300, headers: res.headers, bytes, whole: res.complete, ...(json ?? {}), ...(json ? {} : { text: bytes.subarray(0, 300).toString() }) });
      });
    });
    if (typeof body === 'function') body(req); else req.end(body);
  });
}

export const crc = (bytes) => zlib.crc32(bytes).toString(16).padStart(8, '0');
/** As in the README. */
export function pack(head, X, y) {
  const text = new TextEncoder().encode(JSON.stringify(head)), at = (8 + text.length + 7) & ~7;
  const out = new Uint8Array(at + X.byteLength + (y?.byteLength ?? 0));
  out.set([77, 76, 80, 49]); new DataView(out.buffer).setUint32(4, text.length, true); out.set(text, 8);
  out.set(new Uint8Array(X.buffer, X.byteOffset, X.byteLength), at);
  if (y) out.set(new Uint8Array(y.buffer, y.byteOffset, y.byteLength), at + X.byteLength);
  return Buffer.from(out.buffer);
}

/** Chance from a seed, quick enough for files of gigabytes (mulberry32). */
export const chance = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/**
 * A file that nobody has to keep: every piece is made again from the seed. y = 2 + Σ (j + 1) x_j + noise, or a class.
 * `even`: numbers with many zeros at the end, so that gzip makes them small, as with a file of whole numbers.
 */
export function file({ rows = 200_000, d = 10, parts = 4, seed = 1, classes = null, even = false } = {}) {
  const per = Math.ceil(rows / parts), count = (part) => Math.min(per, rows - part * per);
  const numbers = (part) => {
    const n = count(part), X = new Float32Array(n * d), y = new Float32Array(n), r = chance(seed * 7919 + part);
    for (let i = 0; i < n; i++) {
      let s = 2;
      for (let j = 0; j < d; j++) { const v = even ? Math.floor(r() * 16) - 8 : r() * 2 - 1; X[i * d + j] = v; s += (j + 1) * v; }
      y[i] = classes ? (s > 2 ? 1 : 0) : s + (r() - 0.5) * 0.1;
    }
    return { n, X, y };
  };
  const spread = even ? Math.sqrt(21.25) : Math.sqrt(1 / 3), mid = even ? -0.5 : 0, all = (v) => Array.from({ length: d }, () => v), steps = (d * (d + 1)) / 2, squares = (d * (d + 1) * (2 * d + 1)) / 6;
  const sum = crypto.createHash('sha256').update(`seed ${seed} ${rows} ${d}`).digest('hex');
  return {
    rows, d, parts, seed, count, numbers,
    bytes: rows * (d + 1) * 4,
    data: {
      file: { print: { size: rows * (d + 1) * 9, modified: 1_798_000_000_000, sum }, rows, parts, bytes: rows * (d + 1) * 4, d, classes, columns: Array.from({ length: d }, (_, j) => ({ name: `c${j + 1}`, kind: 'number' })), target: 'y' },
      stats: { n: rows, mean: all(mid), scale: all(spread), min: all(even ? -8 : -1), max: all(even ? 7 : 1), 
        ...(classes ? { classes: [Math.ceil(rows / 2), Math.floor(rows / 2)] } : { target: { mean: 2 + mid * steps, scale: spread * Math.sqrt(squares), min: 2 - steps * (even ? 8 : 1), max: 2 + steps * (even ? 7 : 1) } }) },
    },
    /** { body, sum, headers } of one piece. */
    piece(pass, part, { gzip = true, head = {} } = {}) {
      const { n, X, y } = numbers(part), plain = pack({ n, d, type: 'f32', y: true, pass, part, of: parts, from: part * per, ...head }, X, y);
      const small = gzip ? zlib.gzipSync(plain, { level: 1 }) : null, packed = small && small.length < plain.length * 0.95;
      return { plain, body: packed ? small : plain, sum: crc(plain), headers: { 'x-piece-sum': crc(plain), ...(packed && { 'content-encoding': 'gzip' }) } };
    },
  };
}

/** Writes at so many bytes a second. */
export const slowly = (bytes, speed, { every = 50 } = {}) => (req) => {
  let sent = 0; const size = Math.max(1, Math.round((speed * every) / 1000));
  const step = () => { if (req.destroyed) return; req.write(bytes.subarray(sent, sent + size)); sent += size; if (sent >= bytes.length) req.end(); else setTimeout(step, every); };
  step();
};

export function visitor(S, more = {}) {
  const v = { key: newKey(), ip: address(), cookie: null, ...more };
  v.headers = (extra = {}) => ({ origin: PAGE, 'x-real-ip': v.ip, 'x-client-key': v.key, 'x-player': '1', ...(v.cookie && { cookie: `sid_player=${v.cookie}` }), ...extra });
  v.ask = async (method, path, body, { headers, type, ...rest } = {}) => {
    const binary = Buffer.isBuffer(body) || typeof body === 'function';
    const a = await ask(S, method, `/api${path}`, { headers: v.headers({ ...(method !== 'GET' && { 'content-type': type ?? (binary ? 'application/octet-stream' : 'application/json') }), ...headers }), body: binary ? body : body === undefined ? undefined : Buffer.from(JSON.stringify(body)), ...rest });
    const [, token, age] = /sid_player=([^;]*); Max-Age=(\d+)/.exec(String(a.headers?.['set-cookie'] ?? '')) ?? [];
    if (age !== undefined) v.cookie = age === '0' ? null : token;
    return a;
  };
  v.get = (path, o) => v.ask('GET', `/ml${path}`, undefined, o);
  v.post = (path, body = {}, o) => v.ask('POST', `/ml${path}`, body, o);
  v.patch = (path, body, o) => v.ask('PATCH', `/ml${path}`, body, o);
  v.remove = (path, o) => v.ask('DELETE', `/ml${path}`, undefined, o);
  v.put = (path, body, o) => v.ask('PUT', `/ml${path}`, body, o);
  v.join = async (id = `p${crypto.randomBytes(5).toString('hex')}`) => { v.id = id; const a = await v.ask('POST', '/player/join', { id, name: 'Ada', password: PASS }); if (a.http !== 201) throw new Error(`join: ${a.http} ${a.message}`); return v; };
  v.login = (id, password = PASS) => v.ask('POST', '/player/login', { id, password });
  v.run = (id) => v.get(`/runs/${id}`).then((a) => a.data?.run ?? null);
  /** A run that is taken, or an error with the sentence. */
  v.start = async (order) => { const a = await v.post('/runs', order); if (a.http !== 202) throw Object.assign(new Error(`${a.http} ${a.code}: ${a.message}`), { answer: a }); return a.data.run; };
  v.piece = (id, f, pass, part, { body, headers, speed, sum, ...rest } = {}) => {
    const p = body ? { body, headers: {}, sum: '' } : f.piece(pass, part, rest);
    const bytes = p.body, out = speed ? slowly(bytes, speed) : bytes;
    return v.put(`/runs/${id}/pieces/${pass}/${part}`, out, { headers: { ...p.headers, ...(speed && { 'content-length': bytes.length }), ...(sum !== undefined && { 'x-piece-sum': sum }), ...headers } });
  };

  /** The event stream, opened again by itself when it drops (until close() or the end of the run). */
  v.follow = (id, { after = 0, again = true } = {}) => {
    const r = { events: [], place: null, feed: null, over: null, last: after, drops: 0, closed: false, refused: null, req: null };
    const waiting = new Set(), wake = () => { for (const look of [...waiting]) look(); };
    const open = () => {
      if (S.ended && !r.closed) { r.closed = true; wake(); }                                       // the stand is taken down: nobody knocks any more
      if (r.closed || r.over) return;
      const req = http.request({ host: '127.0.0.1', port: S.port, path: `/api/ml/runs/${id}/events?after=${r.last}`, headers: v.headers(), agent: false });
      r.req = req; let text = '';
      const gone = () => { if (r.req !== req) return; r.req = null; wake(); if (!r.closed && !r.over && again && !r.refused) { r.drops += 1; setTimeout(open, 200 + Math.random() * 300); } };
      req.on('error', gone);
      req.on('response', (res) => {
        if (res.statusCode !== 200) { let b = ''; res.on('data', (d) => { b += d; }); res.on('end', () => { let j = {}; try { j = JSON.parse(b); } catch { /* */ } const a = { http: res.statusCode, ...j }; if (res.statusCode < 500 && res.statusCode !== 429) r.refused = a; r.said = a; gone(); wake(); }); return; }
        r.opened = true; wake();
        res.setEncoding('utf8');
        res.on('data', (d) => {
          text += d;
          for (let i; (i = text.indexOf('\n\n')) >= 0;) {
            const block = text.slice(0, i); text = text.slice(i + 2);
            const type = /^event: (.*)$/m.exec(block)?.[1], data = /^data: (.*)$/m.exec(block)?.[1];
            if (!type || !data) continue;
            const e = { ...JSON.parse(data), type, heard: Date.now() };
            if (type === 'run.place') r.place = e; else if (type === 'run.feed') r.feed = e; else {
              if (e.seq !== undefined) { if (r.last && e.seq !== r.last + 1) r.gaps = (r.gaps ?? 0) + 1; r.last = e.seq; }
              r.events.push(e);
              if (['run.done', 'run.failed', 'run.stopped'].includes(type)) r.over = e;
            }
            r.onEvent?.(e); wake();
          }
        });
        res.on('error', () => {}); res.on('close', gone);
      });
      req.end();
    };
    r.until = (test, ms = 60_000, what = '') => new Promise((done, fail) => {
      const look = () => { let x; try { x = test(r); } catch { x = false; } if (x) { stop(); done(x); } };
      const timer = setTimeout(() => { stop(); fail(new Error(`timed out after ${ms} ms: ${what || test} | last: ${JSON.stringify(r.events.at(-1))?.slice(0, 200)} place ${JSON.stringify(r.place)?.slice(0, 120)} feed ${JSON.stringify(r.feed)?.slice(0, 160)}`)); }, ms);
      const stop = () => { clearTimeout(timer); waiting.delete(look); };
      waiting.add(look); look();
    });
    r.ended = (ms) => r.until(() => r.over, ms, 'the end of the run');
    r.close = () => { r.closed = true; r.req?.destroy(); S.closing?.delete(r); wake(); };
    S.closing?.add(r);
    open();
    return r;
  };

  /**
   * Sends the pieces of a file while `r.feed` wants them, at most `most` at the same time. Gives { sent, bytes, answers, stop() }.
   * speed: bytes a second of this line, for all pieces together.
   */
  v.feed = (id, f, r, { most = 4, speed = 0, gzip = true, onAnswer } = {}) => {
    const s = { sent: 0, bytes: 0, answers: {}, stopped: false, silent: false, flying: new Map() };
    const pause = new Map();
    const look = () => {
      if (s.stopped || s.silent || r.over || !r.feed) return;
      for (const [pass, part] of r.feed.want ?? []) {
        const name = `${pass}/${part}`;
        if (s.flying.size >= most) break;
        if (s.flying.has(name) || (pause.get(name) ?? 0) > Date.now()) continue;
        s.flying.set(name, true);
        (async () => {
          const p = f.piece(pass, part, { gzip }), a = await v.put(`/runs/${id}/pieces/${pass}/${part}`, speed ? slowly(p.body, speed / Math.max(1, s.flying.size)) : p.body, { headers: { ...p.headers, 'content-length': p.body.length } });
          const word = a.ok ? (a.data?.taken ? 'taken' : 'have') : a.code ?? a.http;
          s.sent += 1; s.bytes += p.body.length; s.answers[word] = (s.answers[word] ?? 0) + 1; onAnswer?.(a, pass, part, word);
          // As the page does it (src/ml/data/send.js, answered): what was answered is no longer wanted, whatever the last message said.
          if (a.ok && r.feed) r.feed = { ...r.feed, want: (r.feed.want ?? []).filter(([p2, n]) => p2 !== pass || n !== part) };
          if (!a.ok) pause.set(name, Date.now() + Math.min(a.retryAfterMs ?? 500, 5000) * (1 + Math.random()));
          if (a.code === 'NOT_WANTED' && a.data?.feed) r.feed = a.data.feed;
        })().finally(() => { s.flying.delete(name); setImmediate(look); });
      }
    };
    const timer = setInterval(look, 100);
    const old = r.onEvent; r.onEvent = (e) => { old?.(e); look(); };
    s.stop = () => { s.stopped = true; clearInterval(timer); };
    r.until(() => r.over || r.closed, 2 ** 31 - 1).then(s.stop, s.stop);
    return s;
  };
  return v;
}

/** What people read, and how often: [[http code, sentence, times]] */
export function said(answers) {
  const all = new Map();
  for (const a of answers) { const name = a.ok ? `${a.http}` : `${a.http} ${a.code ?? ''} | ${a.message ?? a.text ?? ''}`; all.set(name, (all.get(name) ?? 0) + 1); }
  return [...all].sort((a, b) => b[1] - a[1]);
}
export { sleep };
