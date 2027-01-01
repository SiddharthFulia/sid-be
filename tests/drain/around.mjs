// Loaded before every process of the server in these tests (`node --import`). The code of the server
// stays as it is, what lies around it is made up: the broker and the picture store (tests/swarm), all
// other computers, ffmpeg, and signals, which Windows can't deliver.
//
// The test says how long something takes by putting a file into <folder of the server>/hold: as long
// as `hold/ffmpeg` is there, an ffmpeg goes on and on. The same for hold/gemini, hold/upload and others.

import childProcess from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { registerHooks, syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { endWhenAsked } from '../endItself.mjs';
import { fakeFetch } from '../swarm/fake-models.mjs';

const swap = { amqplib: '../swarm/fake-amqplib.mjs', cloudinary: './store.mjs' };
registerHooks({ resolve: (name, context, next) => (swap[name] ? { url: new URL(swap[name], import.meta.url).href, shortCircuit: true } : next(name, context)) });

const home = process.env.DRAIN_HOME;
endWhenAsked(home);
const held = async (what) => { while (fs.existsSync(path.join(home, 'hold', what))) await new Promise((r) => { setTimeout(r, 30); }); };
globalThis.held = held;
/** What went out of the house, one line each. */
globalThis.wentOut = (what, more = {}) => fs.appendFileSync(path.join(home, 'out.jsonl'), `${JSON.stringify({ what, ...more })}\n`);

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC', 'base64');
const real = globalThis.fetch;
globalThis.fetch = async (to, init = {}) => {
  const url = new URL(String(to?.url ?? to));
  if (/^(127\.0\.0\.1|localhost)$/.test(url.hostname) && !/detect-objects/.test(url.pathname)) return real(to, init);
  if (/detect-objects/.test(url.pathname)) { await held('look'); return json({ success: true, objects: [], status: true, data: { objects: [] } }); }
  if (/generativelanguage/.test(url.hostname)) {
    globalThis.wentOut('gemini'); await held('gemini');
    return json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: PNG.toString('base64') } }] } }] });
  }
  if (/cobalt/.test(url.hostname)) {
    if (init.method === 'POST') { globalThis.wentOut('cobalt'); return json({ status: 'tunnel', url: 'https://cobalt.test/file', filename: 'A song.mp3' }); }
    return new Response(new ReadableStream({ async start(c) { c.enqueue(Buffer.alloc(50_000)); await held('cobalt'); c.enqueue(Buffer.alloc(50_000)); c.close(); } }), { headers: { 'content-length': '100000' } });
  }
  if (/\.mp4$/.test(url.pathname)) { globalThis.wentOut('fetch', { url: url.href }); await held('fetch'); return new Response(Buffer.alloc(20_000, 1), { headers: { 'content-type': 'video/mp4' } }); }
  return fakeFetch(to, init);
};

// Addresses a visitor gave are opened with node:https (services/swarm/safeFetch.js): a picture or a film, from a small server in here.
let inside = null;
const files = () => inside ??= new Promise((r) => {
  const server = http.createServer(async (req, res) => {
    globalThis.wentOut('fetch', { url: req.headers['x-outside'] });
    await held('fetch');
    res.writeHead(200, { 'content-type': /\.mp4/.test(req.headers['x-outside']) ? 'video/mp4' : 'image/png' }).end(PNG);
  }).listen(0, '127.0.0.1', () => { server.unref(); r(server.address().port); });
});
const get = http.get;
for (const mod of [http, https]) {
  const was = mod.get;
  mod.get = (url, options, done) => {
    if (!url?.hostname || url.hostname === '127.0.0.1') return was(url, options, done);
    const both = new EventEmitter();
    files().then((port) => get({ host: '127.0.0.1', port, agent: false, headers: { 'x-outside': url.href } }, done).on('error', (err) => both.emit('error', err)));
    return both;
  };
}

// ffmpeg and ffprobe: a program of these tests (film.mjs) with the same arguments. Everything else is started as it is.
const spawn = childProcess.spawn;
childProcess.spawn = (cmd, args = [], options) => {
  const all = [cmd, ...(Array.isArray(args) ? args : [])], at = all.findIndex((a) => /(^|[\\/])ff(mpeg|probe)(\.exe)?$/.test(a));
  if (at < 0 || at > 15) return spawn(cmd, args, options);
  return spawn(process.execPath, [fileURLToPath(new URL('./film.mjs', import.meta.url)), ...all.slice(at)], { ...options, env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, DRAIN_HOME: home } });
};
syncBuiltinESMExports();

process.on('message', async (m) => {
  if (m?.signal) process.emit(m.signal, m.signal);
  // What the button for a restart by force does in the API before the script begins.
  if (m?.affected) process.send({ affected: await (await import('../../services/care/restart.js')).affected(m.affected) });
});
