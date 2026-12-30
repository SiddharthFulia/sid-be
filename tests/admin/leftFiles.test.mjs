// Jobs that fail leave nothing behind, and the hourly sweep takes only what is ours and old.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

// The temporary folder of the system, one of our own.
const TEMP = path.resolve('temp'); fs.mkdirSync(TEMP);
for (const name of ['TMPDIR', 'TEMP', 'TMP']) process.env[name] = TEMP;

const { combineVideos } = await import('../../services/ffmpeg/combine.js');
const { analyzeRoom } = await import('../../services/aiVideo/roomPipeline.js');
const { sweepLeftFiles } = await import('../../services/cron/leftFiles.js');
const { keepEnd, trimLogs } = await import('../../services/cron/pm2Logs.js');
const { default: edit } = await import('../../routes/edit/index.js');

const HOUR = 3_600_000; const MB = 1024 * 1024;
const left = () => fs.readdirSync(TEMP);
const put = (file, hours = 0, text = 'x') => {
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text);
  const at = (Date.now() - hours * HOUR) / 1000; fs.utimesSync(file, at, at); return file;
};

test('joining videos that cannot be read leaves nothing', async () => {
  const [a, b] = ['a.mp4', 'b.mp4'].map((n) => put(path.resolve(n)));
  await assert.rejects(combineVideos(1, [a, path.resolve('gone.mp4')]), /not found/);
  await assert.rejects(combineVideos(2, [a, b]));
  await assert.rejects(combineVideos(3, ['http://127.0.0.1:1/a.mp4', b]));
  assert.deepEqual([left(), fs.readdirSync(path.resolve('data/combined-videos'))], [[], []]);
  assert.ok(fs.existsSync(a), 'the sources stay');
});

test('a room video that cannot be read leaves nothing', async () => {
  await assert.rejects(analyzeRoom(path.resolve('a.mp4')));
  assert.deepEqual(left(), []);
});

test('cutting videos removes every upload of the request', async () => {
  const app = express(); app.use(edit); app.use((err, _req, res, _next) => res.status(400).json({ message: err.message }));
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  after(() => server.close());
  const send = async (files, fields = {}) => {
    const body = new FormData();
    for (const [name, file] of files) body.append(name, new Blob(['no video'], { type: 'video/mp4' }), file);
    for (const [k, v] of Object.entries(fields)) body.append(k, v);
    const res = await fetch(`http://127.0.0.1:${server.address().port}/edit/process`, { method: 'POST', body });
    await res.arrayBuffer(); return res.status;
  };
  const parts = JSON.stringify([{ duration: 2 }, { duration: 2 }]);
  assert.equal(await send([['clips', 'same.mp4'], ['clips', 'same.mp4'], ['music', 'song.mp3']], { segments: parts }), 500);
  assert.equal(await send([['music', 'song.mp3']]), 400);
  assert.equal(await send([['clips', 'one.mp4'], ['other', 'two.mp4']]), 400);
  assert.deepEqual(left(), []);
  assert.deepEqual(fs.readdirSync(path.resolve('data/edit-library')), []);
});

test('the sweep takes old working files of this site and nothing else', () => {
  const temp = (n) => path.join(TEMP, n); const data = (n) => path.resolve('data', n);
  const old = [
    put(temp('sid-combine-12/src-0.mp4'), 30), put(temp('edit_0123456789ab/clips.mp4'), 30), put(temp('room_0123456789ab/frame_01.jpg'), 30), put(temp('cinema-mp4-aB3dE6/in.mp4'), 30),
    put(data('yt-downloads/7-Song.mp4.tmp'), 30), put(data('room-uploads/room_0123456789ab.mov'), 30),
  ];
  for (const f of old.slice(0, 4)) { const at = Date.now() / 1000 - 30 * 3600; fs.utimesSync(path.dirname(f), at, at); }
  const stay = [
    put(temp('sid-combine-13/src-0.mp4'), 2), put(temp('systemd-private-1/x'), 300), put(temp('edit_notes/clips.mp4'), 300), put(temp('sid-combine-14'), 300),
    put(data('yt-downloads/7-Song.mp4'), 300), put(data('yt-downloads/8-Song.mp4.tmp'), 2), put(data('room-uploads/holiday.mov'), 300), put(data('combined-videos/3.mp4'), 300), put(data('combine-uploads/a.mp4'), 300),
  ];
  // An old folder in which a job still writes
  const busy = put(temp('sid-combine-15/src-1.mp4'), 1); const past = Date.now() / 1000 - 40 * 3600; fs.utimesSync(path.dirname(busy), past, past);
  assert.equal(sweepLeftFiles(), old.length);
  assert.deepEqual(old.filter((f) => fs.existsSync(f)), []);
  assert.deepEqual([...stay, busy].filter((f) => !fs.existsSync(f)), []);
  assert.equal(sweepLeftFiles(), 0);
});

test('a log that has grown too large keeps its last lines, also when more comes in', () => {
  const folder = path.resolve('logs');
  const line = (i) => `${String(i).padStart(9, '0')} something happened\n`;
  const lines = (n) => Array.from({ length: n }, (_, i) => line(i)).join('');
  const large = put(path.join(folder, 'sid-be-out.log'), 0, lines(200_000));       // about 6 MB
  const small = put(path.join(folder, 'sid-be-error.log'), 0, lines(100));
  const others = put(path.join(folder, 'work-out.log'), 0, lines(200_000));
  // PM2 holds it open for appending
  const pm2 = fs.openSync(large, 'a');
  const before = fs.statSync(large).size;
  const cut = trimLogs({ folder, most: 5 * MB, keep: 2 * MB });
  fs.writeSync(pm2, line(200_000)); fs.closeSync(pm2);
  const now = fs.readFileSync(large, 'utf8').trimEnd().split('\n').map(Number.parseFloat);
  assert.deepEqual(cut.map((c) => c.name), ['sid-be-out.log']);
  assert.ok(fs.statSync(large).size <= 2 * MB + 100 && before - cut[0].bytes > 1.9 * MB);
  assert.equal(now.at(-1), 200_000);
  assert.deepEqual(now, Array.from({ length: now.length }, (_, i) => 200_001 - now.length + i), 'no line is missing, broken or doubled');
  assert.deepEqual([fs.statSync(small).size, fs.statSync(others).size], [lines(100).length, before]);
  assert.deepEqual(trimLogs({ folder, most: 5 * MB, keep: 2 * MB }), []);
  assert.deepEqual(trimLogs({ folder: path.join(folder, 'none') }), []);
  assert.equal(keepEnd(small, MB), 0, 'a short file loses nothing');
  assert.equal(fs.readFileSync(small, 'utf8'), lines(100));
});
