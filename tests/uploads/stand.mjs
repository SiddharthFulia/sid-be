// The real server on an empty folder (tests/editor/stack.mjs), with an invented
// amount of free disk, and visitors who send files to it.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { startStack } from '../editor/stack.mjs';

export { sleep } from '../editor/stack.mjs';
export const MB = 1024 ** 2;
export const GB = 1024 ** 3;
export const FLOOR = 3 * GB;
export const WORKER = { authorization: 'Bearer test-worker' };

const LINE = 'form-of-a-test';
/** The body of a form: [[field, file name, bytes]], and plain fields. */
export function form(files, fields = {}) {
  const parts = Object.entries(fields).map(([name, value]) => Buffer.from(`--${LINE}\r\ncontent-disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`));
  for (const [name, file, bytes, type = 'video/mp4'] of files) parts.push(Buffer.from(`--${LINE}\r\ncontent-disposition: form-data; name="${name}"; filename="${file}"\r\ncontent-type: ${type}\r\n\r\n`), bytes, Buffer.from('\r\n'));
  return Buffer.concat([...parts, Buffer.from(`--${LINE}--\r\n`)]);
}
export const film = (mb) => randomBytes(Math.round(mb * MB));

const WHERE = ['data/edit-library', 'data/combine-uploads', 'data/combined-videos', 'data/realism-library', 'data/room-uploads', 'data/yt-downloads', 'uploads', 'tmp'];

export async function startStand(settings = {}) {
  const S = await startStack({
    GPU_WORKER_TOKEN: 'test-worker', TEMP: 'tmp', TMPDIR: 'tmp', ...settings,
    PATH: [process.env.FFMPEG_PATH, process.env.FFPROBE_PATH].filter(Boolean).map((file) => path.dirname(file)).concat(process.env.PATH).join(path.delimiter),
  });
  fs.mkdirSync(path.join(S.cwd, 'tmp'), { recursive: true });

  /** Opens an upload and leaves it to the test how fast the body goes out. */
  S.begin = (url, body, { announce = true, headers = {} } = {}) => {
    const req = http.request(`${S.root}/api${url}`, { method: 'POST', agent: false, headers: { 'content-type': `multipart/form-data; boundary=${LINE}`, ...(announce && { 'content-length': body.length }), ...headers } });
    const answer = new Promise((done, fail) => {
      req.on('error', fail);
      req.on('response', (res) => { let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => { let said; try { said = JSON.parse(text); } catch { said = { text }; } done({ ...said, http: res.statusCode }); }); });
    });
    answer.catch(() => {});
    return { req, answer, part: (from, to) => new Promise((done) => { req.write(body.subarray(from, to), done); }), end: (from = 0) => { req.end(body.subarray(from)); return answer; } };
  };
  S.send = (url, body, options) => S.begin(url, body, options).end();
  S.post = async (url, body = {}, headers = {}) => { const res = await fetch(`${S.root}/api${url}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); return { ...await res.json(), http: res.status }; };
  S.get = async (url) => { const res = await fetch(`${S.root}/api${url}`); return { ...await res.json(), http: res.status }; };

  /** What visitors' files take: { path: bytes }. */
  S.disk = () => {
    const found = {};
    const look = (dir) => { for (const e of fs.readdirSync(path.join(S.cwd, dir), { withFileTypes: true })) { const at = `${dir}/${e.name}`; if (e.isDirectory()) look(at); else found[at] = fs.statSync(path.join(S.cwd, at)).size; } };
    for (const dir of WHERE) if (fs.existsSync(path.join(S.cwd, dir))) look(dir);
    return found;
  };
  /** Waits until a part of an upload lies on the disk. One that is over before that never gets there, so it says at once how it ended. */
  S.lands = (up, before) => {
    const over = (how) => { throw new Error(`the upload was over before a part of it was on the disk: ${how}`); };
    return Promise.race([S.until('a part on the disk', () => Object.keys(S.disk()).length > Object.keys(before).length), up.answer.then((r) => over(JSON.stringify(r)), (err) => over(`${err.code} ${err.message}`))]);
  };
  /** Says how much is free from now on, and waits until the server knows. */
  S.free = (bytes) => new Promise((done) => { S.api.once('message', done); S.api.send({ freeBytes: bytes }); });
  return S;
}
