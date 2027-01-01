// The world outside the server, on one port of this computer: models that talk and draw, the
// place where pictures and videos are kept, files of visitors, the sandbox for programs, the
// messenger. preload.mjs sends every request here. Each answer takes as long as it would in
// life, more or less, and is written down: what was paid or sent twice shows in the list.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC', 'base64');
export const PICTURE = `data:image/png;base64,${PNG.toString('base64')}`;
/** Every mark an order was given stands in its words, so a request can be told apart later: mark-ab12-7 */
export const MARK = /mark-[a-z0-9]+-\d+/g;
/** A mark that is found again. A seed like "linux-s1" has a hyphen of its own, and nothing with it would ever be counted. */
export function markOf(tag, n) {
  const mark = `mark-${String(tag).toLowerCase().replace(/[^a-z0-9]/g, '')}-${n}`;
  if (mark.match(MARK)?.[0] !== mark) throw new Error(`The mark ${mark} can't be found again, so nothing would be counted.`);
  return mark;
}

/** Short films made once: 14 s, and 13 s of a kind that an MP4 can't hold as it is (joining them takes a few seconds), and one shot of a film. */
export function makeClips(folder) {
  fs.mkdirSync(folder, { recursive: true });
  const make = (name, size, fps, seconds, tone, ext = 'mp4') => {
    const file = path.join(folder, `${name}.${ext}`), part = path.join(folder, `part-${process.pid}-${name}.${ext}`);
    if (fs.existsSync(file)) return file;
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=s=${size}:r=${fps}:d=${seconds}`, '-f', 'lavfi', '-i', `sine=${tone}:r=44100:d=${seconds}`, ...(ext === 'mp4' ? ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '30', '-c:a', 'aac', '-movflags', '+faststart'] : ['-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '2M', '-c:a', 'libvorbis']), '-pix_fmt', 'yuv420p', '-shortest', part]);
    if (r.status !== 0) throw new Error(`ffmpeg: ${r.error?.message ?? r.stderr}`);
    try { fs.renameSync(part, file); } catch { fs.rmSync(part, { force: true }); }          // another lane was faster
    return file;
  };
  return { one: make('one', '1280x720', 30, 14, 300), two: make('two', '960x540', 25, 13, 500), other: make('other', '1280x720', 30, 13, 500, 'webm'), shot: make('shot', '640x360', 24, 4, 400) };
}

export async function startOutside({ port = 0, clips, slow = 1 }) {
  const list = [], kept = new Map();
  const files = Object.fromEntries(Object.entries(clips).map(([name, file]) => [path.basename(file), fs.readFileSync(file)]));
  const typeOf = (b) => (b.subarray(4, 8).toString() === 'ftyp' ? 'video/mp4' : b[0] === 0x89 ? 'image/png' : b[0] === 0xff ? 'image/jpeg' : 'application/octet-stream');
  const keep = (bytes, name) => { const id = `${name || 'file'}-${createHash('sha256').update(bytes).digest('hex').slice(0, 12)}`; kept.set(id, bytes); return `https://res.cloudinary.com/test/${id}`; };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.headers['x-outside'] || 'http://nobody.test/'), parts = [];
    try { for await (const d of req) parts.push(d); } catch { return; }                       // the server was stopped while it sent
    const body = Buffer.concat(parts), words = body.length < 2e6 ? body.toString('utf8') : '';
    const marks = [...new Set([...words.matchAll(MARK), ...url.href.matchAll(MARK)].map(([m]) => m))];
    const seen = { at: Date.now(), app: req.headers['x-app'], what: url.host, path: url.pathname, marks, bytes: body.length, whole: false };
    list.push(seen);
    const json = async (after, data, status = 200) => { await sleep(after * slow); if (res.destroyed) return; seen.whole = true; seen.done = Date.now(); res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
    /** A file the way a line of a few megabytes a second brings it. */
    const file = async (bytes, ms = 900) => {
      res.writeHead(200, { 'content-type': typeOf(bytes), 'content-length': bytes.length });
      const size = Math.max(1, Math.ceil(bytes.length / 20));
      for (let at = 0; at < bytes.length && !res.destroyed; at += size) { res.write(bytes.subarray(at, at + size)); await sleep((ms * slow) / 20); }
      if (!res.destroyed) { seen.whole = true; seen.done = Date.now(); res.end(); }
    };
    try {
      if (url.host === 'res.cloudinary.com' || url.host === 'files.test') {
        const name = url.pathname.split('/').pop(), bytes = files[name] ?? kept.get(name);
        if (!bytes) return await json(0, { error: 'not here' }, 404);
        return await file(bytes, name === 'one.mp4' ? 2000 : 700);
      }
      if (url.host === 'api.cloudinary.com') {
        if (url.pathname === '/destroy') return await json(100, {});
        seen.what = 'upload'; seen.id = url.searchParams.get('id') || '';
        const secure_url = keep(body, seen.id.replace(/[^\w-]/g, '')); seen.sum = secure_url.split('/').pop();
        return await json(600, { secure_url, url: secure_url, public_id: seen.id || secure_url.split('/').pop(), bytes: body.length, width: 8, height: 8, format: 'png', duration: 4 });
      }
      if (/generativelanguage/.test(url.host)) { seen.what = 'drawing'; return await json(2200, { candidates: [{ content: { parts: [{ text: 'Done' }, { inlineData: { mimeType: 'image/png', data: PNG.toString('base64') } }] } }], usageMetadata: {} }); }
      if (/chat\/completions/.test(url.pathname)) {
        seen.what = 'talk';
        const answer = /interior designer/.test(words) ? { roomType: 'Living room', toneNotes: ['Warm', 'Calm', 'Low light'], missing: [{ label: 'Floor lamp', why: 'Warmer light' }, { label: 'Plant', why: 'Softer corners' }, { label: 'Rug', why: 'Less echo' }] } : {};
        return await json(1200, { model: 'test', choices: [{ message: { role: 'assistant', content: JSON.stringify(answer) }, finish_reason: 'stop' }], usage: { total_tokens: 50 } });
      }
      if (url.host === 'told.test') { seen.what = 'talk'; return await json(0, {}); }
      if (url.host === 'emkc.org') { seen.what = 'program'; return await json(1800, { ran: true, stdout: '42\n', stderr: '' }); }
      if (url.host === 'face.test') return await json(350, { detections: [{ label: 'chair', confidence: 0.9, conf: 0.9, bbox: [10, 10, 200, 200] }], objects: [], status: 'ok' });
      if (url.host === 'api.telegram.org') { seen.what = 'message'; return await json(200, { ok: true }); }
      if (url.host === 'api.cobalt.tools') return await json(400, { status: 'tunnel', url: 'https://files.test/one.mp4', filename: 'Song.mp4' });
      return await json(50, { error: 'nobody here' }, 404);
    } catch { res.destroy(); }
    return undefined;
  });
  server.keepAliveTimeout = 2000;
  await new Promise((done, no) => { server.once('error', no).listen(port, '127.0.0.1', done); });
  return {
    port: server.address().port, list, keep,
    /** How often something was asked for with this mark. */
    /** Answers that reached the server whole. One whose line was cut by the end of the server is in `asked` only. */
    count: (what, mark) => list.filter((s) => s.what === what && s.marks.includes(mark) && s.whole).length,
    asked: (what, mark) => list.filter((s) => s.what === what && s.marks.includes(mark)).length,
    close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }),
  };
}
