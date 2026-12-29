// Files made to do harm: they must be refused or fail with a plain message, open
// no other file, call no other server, and leave the service running.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { startStack, errorOf } from './stack.mjs';
import { clip, project } from './local.mjs';
import { video, photo, sound, run } from './clips.mjs';

let S; let dir; let secret; let trap; const hits = []; let good;
const f = (name) => path.join(dir, name);
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-clips-'));
  secret = video(f('secret.mp4'), { w: 64, h: 64, seconds: 1 }); good = fs.readFileSync(secret);
  trap = http.createServer((req, res) => { hits.push(req.url); res.end(good); }); await new Promise((r) => { trap.listen(0, '127.0.0.1', r); });
  S = await startStack();
});
after(async () => { await S?.close(); trap.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const calm = async (me) => { const m = await me.upload(good); assert.equal(m.data.status, 'ready'); assert.deepEqual(hits, []); assert.ok(!/OUTSIDE CALL/.test(S.api.log + S.worker.log)); };
const pad = (text) => Buffer.from(text.padEnd(5000, '\n'));

test('playlists, scripts, SVG and other text are refused with the first chunk', async () => {
  const me = S.person(); const web = `http://127.0.0.1:${trap.address().port}`; const local = secret.replace(/\\/g, '/');
  const files = {
    'HLS to a local file': `#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:1.0,\nfile://${local}\n#EXT-X-ENDLIST\n`, 'HLS to the web': `#EXTM3U\n#EXTINF:1.0,\n${web}/a.ts\n#EXT-X-ENDLIST\n`, 'HLS with a mark in front': `\ufeff#EXTM3U\n#EXTINF:1.0,\n${web}/b.ts\n`,
    'HLS through concat': `#EXTM3U\n#EXTINF:1,\nconcat:${web}/c.ts|file:///etc/passwd\n`, 'concat script': `ffconcat version 1.0\nfile '${local}'\n`, DASH: `<?xml version="1.0"?><MPD><BaseURL>${web}/d.mp4</BaseURL></MPD>`,
    SVG: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><image xlink:href="${web}/e.png"/></svg>`, HTML: `<html><img src="${web}/f">`, SDP: `v=0\no=- 0 0 IN IP4 127.0.0.1\nm=video ${trap.address().port} RTP/AVP 96\n`, 'image list': '%d.png\n', script: '#!/bin/sh\nid\n',
  };
  for (const [name, text] of Object.entries(files)) for (const as of ['clip.mp4', 'list.m3u8']) assert.deepEqual(errorOf(await me.upload(pad(text), { name: as })), [415, 'UNSUPPORTED'], name);
  for (const b of [Buffer.alloc(5000), Buffer.from('MZ'.padEnd(5000, '\0')), Buffer.from('%PDF-1.7'.padEnd(5000)), Buffer.from('PK\x03\x04'.padEnd(5000)), Buffer.from([1])]) assert.deepEqual(errorOf(await me.upload(b)), [415, 'UNSUPPORTED']);
  const heic = Buffer.alloc(5000); heic.write('\0\0\0\x18ftypheic', 'latin1'); const r = await me.upload(heic); assert.deepEqual(errorOf(r), [415, 'UNSUPPORTED']); assert.match(r.message, /JPEG/);
  assert.equal((await me.call('GET', '/media')).data.length, 0); assert.deepEqual(fs.readdirSync(path.join(S.cwd, 'data', 'editor', 'media')), []);
  await calm(me);
});

test('a playlist dressed up as a video stays a broken video', async () => {
  const me = S.person(); const list = `\n#EXTM3U\n#EXTINF:1.0,\nfile://${secret.replace(/\\/g, '/')}\n#EXTINF:1.0,\nhttp://127.0.0.1:${trap.address().port}/x.ts\n`;
  const heads = { mp4: Buffer.from('\0\0\0\x18ftypmp42\0\0\0\0mp42isom', 'latin1'), mkv: Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), png: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), jpg: Buffer.from([0xff, 0xd8, 0xff, 0xe0]), avi: Buffer.from('RIFF\0\0\0\0AVI ', 'latin1'), ogg: Buffer.from('OggS'), mp3: Buffer.from('ID3'), gif: Buffer.from('GIF89a') };
  for (const [name, head] of Object.entries(heads)) {
    const m = await me.upload(Buffer.concat([head, pad(list)])); assert.equal(m.http, 200, name); assert.equal(m.data.status, 'failed', name);
    assert.ok(m.data.error.length > 10 && !/ffmpeg|ffprobe|[\\/]|Error/.test(m.data.error), `${name}: ${m.data.error}`); assert.ok(Object.values(m.data.urls).every((u) => !u));
  }
  await calm(me);
});

test('cut off and scrambled files', async () => {
  const me = S.person(); const png = fs.readFileSync(photo(f('p.png'), { w: 300, h: 200 }));
  for (const b of [good.subarray(0, 3000), png.subarray(0, 60), Buffer.concat([good.subarray(0, 40), Buffer.alloc(20000, 7)])]) assert.equal((await me.upload(b)).data.status, 'failed');
  // Damage in the middle: played as far as it goes, or refused, but never a hang
  const hurt = Buffer.from(good); for (let i = 2000; i < hurt.length; i += 97) hurt[i] ^= 0x55; assert.ok(['ready', 'failed'].includes((await me.upload(hurt)).data.status));
  await calm(me);
});

function bomb(w, h) {
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]); const out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 1;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.alloc(4e6), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

test('too many pixels, frames or hours', async () => {
  const me = S.person(); const failed = async (file, text) => { const started = Date.now(); const { data } = await me.upload(file); assert.equal(data.status, 'failed'); assert.match(data.error, text); assert.ok(Date.now() - started < 15_000); };
  await failed(bomb(100_000, 100_000), /100000 x 100000.*64 megapixels/); await failed(bomb(16_000, 16_000), /megapixels/); await failed(bomb(40_000, 10), /megapixels/);
  await failed(video(f('fast.mp4'), { w: 64, h: 64, fps: 1000, seconds: 0.2, tone: 0 }), /1000 frames per second.*240/);
  run(['-f', 'lavfi', '-i', 'color=black:s=64x64:r=1/600:d=36000', '-c:v', 'libx264', f('long.mp4')]); await failed(f('long.mp4'), /600 minutes.*30 minutes/);
  run(['-f', 'lavfi', '-i', 'color=black:s=5000x400:r=5:d=0.4', '-c:v', 'libx264', '-preset', 'ultrafast', f('wide.mp4')]); await failed(f('wide.mp4'), /5000 x 400.*4K/);
  run(['-f', 'lavfi', '-i', 'color=black:s=1920x1080:r=1/60:d=1700', '-c:v', 'libx264', '-preset', 'ultrafast', '-g', '1', f('slow.mp4')]);
  assert.equal((await me.upload(f('slow.mp4'))).data.status, 'ready');
  await failed(sound(f('hours.mp3'), 'anullsrc=r=8000:cl=mono', 4000, ['-b:a', '8k']), /minutes/);
  // A small PNG that unpacks to the largest allowed size stays inside the limits
  const { data } = await me.upload(bomb(8000, 8000)); assert.ok(['ready', 'failed'].includes(data.status));
  await calm(me);
});

test('files that hide something: other streams, pictures as cover, playlists inside', async () => {
  const me = S.person(); photo(f('cover.jpg'), { w: 200, h: 200 }); sound(f('s.m4a'), 'sine=300:r=48000', 1);
  run(['-i', f('s.m4a'), '-i', f('cover.jpg'), '-map', '0:a', '-map', '1:v', '-c:a', 'copy', '-c:v', 'mjpeg', '-disposition:v:0', 'attached_pic', f('song.m4a')]);
  const song = (await me.upload(f('song.m4a'))).data; assert.deepEqual([song.status, song.kind, song.width], ['ready', 'audio', null]);
  // Subtitles and attachments are not carried along
  fs.writeFileSync(f('t.srt'), '1\n00:00:00,000 --> 00:00:01,000\n<script>x</script>\n'); run(['-i', f('secret.mp4'), '-i', f('t.srt'), '-map', '0', '-map', '1', '-c', 'copy', '-c:s', 'srt', '-metadata', 'title=secret', '-attach', f('t.srt'), '-metadata:s:t', 'mimetype=text/plain', f('sub.mkv')]);
  const m = (await me.upload(f('sub.mkv'))).data; assert.equal(m.status, 'ready'); const proxy = Buffer.from(await (await fetch(S.root + m.urls.proxy)).arrayBuffer()); assert.ok(!proxy.includes('script') && !proxy.includes('secret'));
  // A codec that is not on our list gets a message that helps
  run(['-f', 'lavfi', '-i', 'testsrc=s=64x64:d=0.5', '-c:v', 'flv1', f('odd.mkv')]);
  const odd = (await me.upload(f('odd.mkv'))).data; assert.equal(odd.status, 'failed'); assert.match(odd.error, /"flv".*not support/);
  await calm(me);
});

test('text of a person never reaches ffmpeg', async () => {
  const me = S.person(); const m = (await me.upload(good, { name: "x';movie=secret.mp4[a].mp4" })).data;
  const doc = project([[clip(m.id, { out: 0.5, id: 'c1', label: "drawtext=textfile=/etc/passwd,'%{eif:1}'", color: { hue: 0.2 }, anim: { in: 'a;b' } })]], { note: '[0:v]null[out];movie=x' });
  const p = await me.save(doc, "$(id) `id` ;[a]movie='x'"); const r = await me.finished((await me.call('POST', `/projects/${p.id}/renders`, { height: 480 })).data.id); assert.equal(r.status, 'done', r.error);
  for (const body of [{ format: 'mp4 -i /etc/passwd' }, { format: 'constructor' }, { height: '720;x' }, { height: 4320 }, { quality: '../x' }, { range: { from: 'a', to: 2 } }, { range: { from: 2, to: 1 } }, { range: { from: -1, to: 1 } }, { range: 'x' }]) assert.deepEqual(errorOf(await me.call('POST', `/projects/${p.id}/renders`, body)), [400, 'VALIDATION'], JSON.stringify(body));
  await calm(me);
});
