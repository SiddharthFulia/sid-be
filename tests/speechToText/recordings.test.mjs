// What may be sent in, and what becomes of it before it leaves this server.
import { DAY, asked, count, names, stt, wav } from './around.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { FFMPEG, FFPROBE } from '../../services/editor/config.js';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sid-be-tests-sound-'));
test.after(() => fs.rmSync(folder, { recursive: true, force: true }));
process.env.TMPDIR = process.env.TEMP = folder;            // what is left over there is from here
const run = promisify(execFile);
const ffmpeg = async (...args) => (await run(FFMPEG, ['-hide_banner', '-v', 'error', '-nostdin', '-y', ...args], { maxBuffer: 1e8, encoding: 'buffer' })).stdout;
const TONE = ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=12:sample_rate=48000'], FILM = ['-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=10:duration=12'];
const made = async (name, ...args) => { const at = path.join(folder, name); await ffmpeg(...args, at); return fs.readFileSync(at); };
const streams = async (bytes) => {
  const at = path.join(folder, 'got'); fs.writeFileSync(at, bytes);
  const { streams: all, format } = JSON.parse((await run(FFPROBE, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', at])).stdout);
  return [all.map((s) => `${s.codec_name} ${s.channels}`).join(), Math.round(format.duration)];
};
const left = () => fs.readdirSync(folder).filter((n) => /^words-/.test(n));

// The browser writes into a pipe and never goes back, so the file does not say how long it is.
const SENT = {
  'what Chrome records, without a length': ['audio/webm;codecs=opus', () => ffmpeg(...TONE, '-c:a', 'libopus', '-f', 'webm', '-live', '1', 'pipe:1')],
  'an M4A with its index at the end': ['audio/x-m4a', () => made('a.m4a', ...TONE, '-c:a', 'aac')],
  'a film of a phone': ['video/quicktime', () => made('a.mov', ...FILM, ...TONE, '-c:v', 'mpeg4', '-c:a', 'aac', '-metadata', 'location=+48.1+011.5/')],
  'an MP3 in stereo, with a cover': ['audio/mpeg', async () => {
    await made('plain.mp3', ...TONE, '-ac', '2'); await made('cover.png', '-f', 'lavfi', '-i', 'color=red:size=64x64:duration=1', '-frames:v', '1');
    return made('a.mp3', '-i', path.join(folder, 'plain.mp3'), '-i', path.join(folder, 'cover.png'), '-map', '0:a', '-map', '1:v', '-c', 'copy', '-disposition:v', 'attached_pic');
  }],
  'a file whose type is a lie': ['image/png', () => made('a.flac', ...TONE)],
};
for (const [what, [type, make]] of Object.entries(SENT)) test(what, async () => {
  const r = await stt(await make(), { type });
  assert.equal(r.http, 200, r.message);
  assert.equal(names(), 'groq');
  assert.deepEqual(await streams(asked[0].file), ['mp3 1', 12], 'only its sound is passed on');
  assert.ok(asked[0].file.length < 60_000); assert.ok(!asked[0].file.includes('+48.1'), 'not where it was filmed');
  assert.ok(Math.abs(count('listen:groq:seconds', DAY) - 12) <= 1, `${count('listen:groq:seconds', DAY)} seconds`);
  assert.equal(r.data.mime, type.split(';')[0]);
  assert.deepEqual(left(), []);
});

test('no sound in it: nobody is asked', async () => {
  const silent = await made('b.mp4', ...FILM, '-c:v', 'mpeg4'), picture = await made('b.png', '-f', 'lavfi', '-i', 'color=red:size=16x16:rate=1:duration=1', '-frames:v', '1'), list = Buffer.from('#EXTM3U\n#EXT-X-TARGETDURATION:9\n#EXTINF:9,\nfile:///etc/passwd\n');
  for (const bytes of [silent, picture, list, Buffer.from('a letter, and not a song'), Buffer.concat([Buffer.from('ID3'), Buffer.alloc(3000, 7)]), wav(0)]) {
    const r = await stt(bytes, { type: 'audio/mpeg' });
    assert.deepEqual([r.http, r.code, r.message], [400, 'NOT_SOUND', 'No sound could be read from that file. An MP3, WAV, M4A or MP4 works.']);
  }
  assert.deepEqual([names(), left(), count('listen:groq', DAY)], ['', [], 0]);
});

test('half an hour is the most', async () => {
  const r = await stt(wav(1802, 4000));
  assert.deepEqual([r.http, r.code, r.message, names()], [400, 'TOO_LONG', 'That recording is too long. 30 minutes is the most.', '']);
  assert.equal((await stt(wav(1799, 4000))).data.provider, 'groq');
  assert.ok(asked[0].file.length < 8e6);
});
