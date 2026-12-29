// Every kind of job with small files, and what really came out.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { startStack } from './stack.mjs';
import { framesOf, loudness, pitch, probe, recorded, run, samplesOf, sound, turned, video } from '../editor/clips.mjs';

let S; let dir; let clip; let tone;
const f = (name) => path.join(dir, name);
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'toolbox-clips-'));
  clip = video(f('clip.mp4'), { w: 320, h: 180, seconds: 4 });
  tone = sound(f('tone.wav'), 'sine=440:r=48000', 4);
  S = await startStack({ TOOLBOX_JOBS_PER_DAY: '1000' });
});
after(async () => { await S?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let count = 0;
/** Runs a job, checks what every result must have and gives { job, file, v, a, seconds }. */
async function made(source, kind, options, ext, me = S.visitor()) {
  const job = await me.run(source, kind, options);
  assert.equal(job.status, 'done', `${kind} ${JSON.stringify(options)}: ${job.error || job.message}`);
  assert.deepEqual([job.progress, job.position, job.error], [1, 0, null]);
  assert.equal(job.outName, `${path.basename(source).replace(/\.\w+$/, '')}.${ext}`);
  const file = await me.save(job, f(`out-${++count}.${ext}`));
  assert.equal(fs.statSync(file).size, job.outBytes);
  assert.deepEqual(S.files(job.id), [`out.${ext}`], 'only the result is kept');
  const { streams, format } = probe(file);
  const seconds = Number(format.duration) || 0;
  if (ext !== 'gif') assert.ok(Math.abs(seconds - job.seconds) < 0.1, `${job.seconds} s, really ${seconds} s`);
  return { job, file, seconds, v: streams.find((s) => s.codec_type === 'video'), a: streams.find((s) => s.codec_type === 'audio'), tags: format.tags || {}, streams };
}
const near = (value, wanted, slack, what = '') => assert.ok(Math.abs(value - wanted) <= slack, `${what} ${value}, not ${wanted}`);
/** Average colour of a corner, 0..255: left/right, top/bottom. */
const corner = (frame, w, h, right, bottom) => { const x = right ? w - 12 : 11; const y = bottom ? h - 12 : 11; const i = (y * w + x) * 3; return [...frame.subarray(i, i + 3)]; };
// Four corners of different colours: red, green, blue, white
const FOUR = (u, v) => (v < 0.5 ? (u < 0.5 ? [1, 0, 0] : [0, 1, 0]) : u < 0.5 ? [0, 0, 1] : [1, 1, 1]);
const name = ([r, g, b]) => (r > 150 && g > 150 && b > 150 ? 'white' : r > 150 ? 'red' : g > 150 ? 'green' : b > 150 ? 'blue' : `${r},${g},${b}`);
const corners = (file, w, h) => { const [frame] = Object.values(framesOf(file, [3])); return [[0, 0], [1, 0], [0, 1], [1, 1]].map(([r, b]) => name(corner(frame, w, h, r, b))).join(' '); };

test('video-convert to every format, from every format', async () => {
  const codecs = { mp4: ['h264', 'aac', /mp4/], mov: ['h264', 'aac', /mov/], mkv: ['h264', 'aac', /matroska/], webm: ['vp9', 'opus', /webm/] };
  for (const [to, [video, audio, format]] of Object.entries(codecs)) {
    const r = await made(clip, 'video-convert', { to }, to);
    assert.deepEqual([r.v.codec_name, r.a.codec_name, r.v.width, r.v.height, r.v.pix_fmt, r.v.nb_read_frames], [video, audio, 320, 180, 'yuv420p', '120'], to);
    near(r.seconds, 4, 0.1, to); const type = (await fetch(S.root + r.job.url)).headers.get('content-type'); assert.match(type, /^video\//); assert.match(probe(r.file).format.format_name, format);
  }
  const more = { 'a.webm': ['-c:v', 'libvpx', '-b:v', '500k'], 'a.avi': ['-c:v', 'mpeg4', '-q:v', '3'], 'a.ts': ['-c:v', 'libx264'], 'a.mpg': ['-c:v', 'mpeg2video', '-q:v', '3', '-c:a', 'mp2'], 'a.mkv': ['-c:v', 'libx265', '-x265-params', 'log-level=error'], 'a.mov': ['-c:v', 'libx264', '-pix_fmt', 'yuv444p'] };
  for (const [file, codec] of Object.entries(more)) {
    const r = await made(video(f(file), { w: 160, h: 120, seconds: 2, codec }), 'video-convert', { to: 'mp4' }, 'mp4');
    assert.deepEqual([r.v.codec_name, r.v.pix_fmt, r.v.width, r.v.height, r.a.codec_name], ['h264', 'yuv420p', 160, 120, 'aac'], file); near(r.seconds, 2, 0.15, file);
  }
});

test('an ordinary MP4 picture is moved, not encoded again', async () => {
  const frames = (file) => run(['-i', file, '-map', '0:v', '-f', 'framemd5', '-']).toString().replace(/^#.*$/gm, '').split(',').filter((_, i) => i % 5 === 0).join();
  for (const [kind, options, ext] of [['video-convert', { to: 'mov' }, 'mov'], ['video-mute', {}, 'mp4']]) assert.equal(frames((await made(clip, kind, options, ext)).file), frames(clip), kind);
});

test('video-compress by level and height', async () => {
  const big = video(f('big.mp4'), { w: 640, h: 360, seconds: 3, codec: ['-c:v', 'libx264', '-crf', '4', '-preset', 'ultrafast'] }); const sizes = [];
  for (const level of ['small', 'medium', 'high']) { const r = await made(big, 'video-compress', { level }, 'mp4'); assert.deepEqual([r.v.width, r.v.height, r.v.nb_read_frames], [640, 360, '90']); sizes.push(r.job.outBytes); }
  assert.ok(sizes[0] < sizes[1] && sizes[1] < sizes[2] && sizes[2] < fs.statSync(big).size * 0.9, `${sizes}, from ${fs.statSync(big).size}`);
  const upright = video(f('upright.mp4'), { w: 480, h: 640, seconds: 1 });
  let r = await made(upright, 'video-compress', { level: 'medium', height: 360 }, 'mp4'); assert.deepEqual([r.v.width, r.v.height], [360, 480], 'the shorter side counts');
  r = await made(big, 'video-compress', { level: 'small', height: 1080 }, 'mp4'); assert.deepEqual([r.v.width, r.v.height], [640, 360], 'never larger than it was');
});

test('video-compress to a size', async () => {
  // Noise doesn't compress, so the size has to be forced
  const noise = f('noise.mp4'); run(['-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=12', '-f', 'lavfi', '-i', 'sine=300:r=48000:d=12', '-vf', 'noise=alls=40:allf=t', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '30', '-c:a', 'aac', noise]);
  assert.ok(fs.statSync(noise).size > 20e6);
  for (const targetMb of [1, 5]) {
    const r = await made(noise, 'video-compress', { targetMb }, 'mp4'); const mb = r.job.outBytes / 1e6;
    assert.ok(mb <= targetMb && mb > targetMb * 0.75, `${mb} MB for ${targetMb}`); near(r.seconds, 12, 0.1); assert.ok(r.a); assert.ok(r.v.height <= 720);
  }
  run(['-f', 'lavfi', '-i', 'color=gray:s=64x64:r=5:d=1000', '-c:v', 'libx264', f('long.mp4')]);
  const no = await S.visitor().run(f('long.mp4'), 'video-compress', { targetMb: 1 }); assert.equal(no.status, 'failed'); assert.match(no.error, /1 MB is too small for 16.7 minutes.*at least 11 MB/);
});

test('video-trim is exact to the frame, also without an index', async () => {
  // The frame number is in the brightness: frame n is n * 2
  const counter = (n) => [n / 128, n / 128, n / 128]; const draw = (_u, _v, n) => counter(n);
  for (const file of ['n.mp4', 'n.mkv', 'n.ts', 'n.avi']) {
    const source = video(f(file), { w: 64, h: 64, seconds: 4, draw, codec: file === 'n.avi' ? ['-c:v', 'mpeg4', '-q:v', '1'] : ['-c:v', 'libx264', '-crf', '4', '-g', '50'] });
    const r = await made(source, 'video-trim', { from: 1.5, to: 3 }, 'mp4');
    near(r.seconds, 1.5, 0.07, file); near(Number(r.v.nb_read_frames), 45, 1, file);
    const got = framesOf(r.file, [0, 20]); near(got[0][3000] / 2, 45, 1.5, `${file} first frame`); near(got[20][3000] / 2, 65, 1.5, `${file} frame 20`);
    assert.ok(loudness(samplesOf(r.file), 0.2, 1.3) > 0.03, `${file} has sound`);
  }
  assert.ok(Math.abs((await made(clip, 'video-trim', { from: 3, to: 100 }, 'mp4')).seconds - 1) < 0.07, 'the end is the end');
  const late = await S.visitor().run(clip, 'video-trim', { from: 9, to: 10 }); assert.equal(late.status, 'failed'); assert.match(late.error, /4 seconds long.*nothing at 9/);
});

test('video-crop, resize and rotate, also for a video that lies on its side', async () => {
  const flat = video(f('four.mp4'), { w: 320, h: 180, seconds: 1, draw: FOUR }); const seen = async (source, kind, options) => { const r = await made(source, kind, options, 'mp4'); return [`${r.v.width}x${r.v.height}`, corners(r.file, r.v.width, r.v.height)]; };
  assert.deepEqual(await seen(flat, 'video-crop', { x: 160, y: 0, w: 100, h: 60 }), ['100x60', 'green green green green']);
  assert.deepEqual(await seen(flat, 'video-crop', { x: 100, y: 50, w: 121, h: 81 }), ['120x80', 'red green blue white']);
  assert.deepEqual(await seen(flat, 'video-resize', { width: 200 }), ['200x112', 'red green blue white']);
  assert.deepEqual(await seen(flat, 'video-resize', { height: 360 }), ['640x360', 'red green blue white']);
  assert.deepEqual(await seen(flat, 'video-resize', { width: 100, height: 100 }), ['100x100', 'red green blue white']);
  assert.deepEqual(await seen(flat, 'video-rotate', { turn: 90 }), ['180x320', 'blue red white green']);
  assert.deepEqual(await seen(flat, 'video-rotate', { turn: 180 }), ['320x180', 'white blue green red']);
  assert.deepEqual(await seen(flat, 'video-rotate', { turn: 270 }), ['180x320', 'green white red blue']);
  assert.deepEqual(await seen(flat, 'video-rotate', { turn: 0, flip: 'h' }), ['320x180', 'green red white blue']);
  assert.deepEqual(await seen(flat, 'video-rotate', { turn: 90, flip: 'v' }), ['180x320', 'white green blue red']);
  // A phone stores the picture lying down and writes "turn me" next to it
  for (const [turn, upright, look] of [[90, '180x320', 'blue red white green'], [180, '320x180', 'white blue green red'], [270, '180x320', 'green white red blue']]) {
    const phone = turned(flat, f(`phone${turn}.mp4`), turn, 320, 180);
    for (const [kind, options, ext] of [['video-convert', { to: 'mp4' }, 'mp4'], ['video-convert', { to: 'mkv' }, 'mkv'], ['video-convert', { to: 'webm' }, 'webm'], ['video-mute', {}, 'mp4']].slice(turn === 90 ? 0 : 3)) {
      const r = await made(phone, kind, options, ext); assert.deepEqual([`${r.v.width}x${r.v.height}`, corners(r.file, r.v.width, r.v.height)], [upright, look], `${turn} ${ext}`);
      assert.ok(!r.v.side_data_list?.some((d) => d.rotation) && !r.v.tags?.rotate, 'no turn is left in the file');
    }
  }
  assert.deepEqual(await seen(f('phone90.mp4'), 'video-crop', { x: 0, y: 0, w: 80, h: 100 }), ['80x100', 'blue blue blue blue'], 'measured on the upright picture');
  const over = await S.visitor().run(flat, 'video-crop', { x: 300, y: 0, w: 100, h: 60 }); assert.equal(over.status, 'failed'); assert.match(over.error, /edge.*320 x 180/);
  const thin = await S.visitor().run(flat, 'video-resize', { height: 3840 }); assert.equal(thin.status, 'failed'); assert.match(thin.error, /6826 x 3840/);
});

test('video-speed with and without its pitch', async () => {
  for (const [speed, keepPitch, seconds, hz] of [[2, true, 2, 440], [2, false, 2, 880], [0.5, true, 8, 440], [0.5, false, 8, 220], [4, true, 1, 440], [0.25, false, 16, 110]]) {
    const r = await made(clip, 'video-speed', { speed, keepPitch }, 'mp4'); near(r.seconds, seconds, 0.15, `speed ${speed}`);
    const s = samplesOf(r.file); near(pitch(s, seconds * 0.25, seconds * 0.75), hz, hz * 0.03, `speed ${speed} ${keepPitch}`);
    const [a, b] = r.v.avg_frame_rate.split('/').map(Number); assert.ok(a / b <= 60.5, r.v.avg_frame_rate);
  }
});

test('video-mute, and videos without sound', async () => {
  assert.equal((await made(clip, 'video-mute', {}, 'mp4')).a, undefined);
  const silent = video(f('silent.mp4'), { w: 64, h: 64, seconds: 1, tone: 0 });
  assert.match((await S.visitor().run(silent, 'video-mute')).error, /no sound/); assert.match((await S.visitor().run(silent, 'audio-extract', { to: 'mp3' })).error, /no sound/);
  for (const [kind, options] of [['video-trim', { from: 0, to: 0.5 }], ['video-speed', { speed: 2, keepPitch: true }]]) assert.equal((await made(silent, kind, options, 'mp4')).a, undefined, kind);
  assert.match((await S.visitor().run(tone, 'video-convert', { to: 'mp4' })).error, /no picture/);
});

test('video-gif', async () => {
  const r = await made(clip, 'video-gif', { from: 1, to: 3, width: 200, fps: 10 }, 'gif'); assert.deepEqual([r.v.codec_name, r.v.width, r.v.height, r.v.nb_read_frames], ['gif', 200, 112, '20']); assert.equal(r.job.seconds, 2);
  assert.match(fs.readFileSync(r.file).toString('latin1', 0, 1000), /NETSCAPE2\.0/, 'it loops');
  const small = await made(clip, 'video-gif', { width: 960, fps: 5 }, 'gif'); assert.deepEqual([small.v.width, small.v.nb_read_frames], [320, '20'], 'never wider than the video');
  const ts = video(f('g.ts'), { w: 160, h: 120, seconds: 3, codec: ['-c:v', 'libx264'] }); assert.equal((await made(ts, 'video-gif', { from: 1, to: 2, width: 160, fps: 10 }, 'gif')).v.nb_read_frames, '10');
  run(['-f', 'lavfi', '-i', 'testsrc=s=64x64:r=5:d=40', '-c:v', 'libx264', f('forty.mp4')]); assert.match((await S.visitor().run(f('forty.mp4'), 'video-gif', { width: 160, fps: 5 })).error, /30 seconds/);
  // And back
  const flat = video(f('four2.mp4'), { w: 160, h: 90, seconds: 1, draw: FOUR }); run(['-i', flat, '-r', '10', f('four.gif')]);
  const back = await made(f('four.gif'), 'video-convert', { to: 'mp4' }, 'mp4'); near(back.seconds, 1.1, 0.15, 'one second, and the last picture stays a little'); assert.equal(corners(back.file, 160, 90), 'red green blue white');
});

const SOUNDS = { mp3: ['mp3', /^audio\/mpeg/], wav: ['pcm_s16le', /^audio\/wav/], m4a: ['aac', /^audio\/mp4/], ogg: ['vorbis', /^audio\/ogg/], flac: ['flac', /^audio\/flac/] };
test('audio-extract and audio-convert', async () => {
  for (const [to, [codec, type]] of Object.entries(SOUNDS)) {
    const r = to === 'flac' ? await made(tone, 'audio-convert', { to }, to) : await made(clip, 'audio-extract', { to }, to);
    assert.deepEqual([r.a.codec_name, r.a.sample_rate, r.v], [codec, '48000', undefined], to); near(r.seconds, 4, 0.1, to);
    const s = samplesOf(r.file); near(pitch(s, 1, 3), 440, 3, to); near(20 * Math.log10(loudness(s, 1, 3) / loudness(samplesOf(to === 'flac' ? tone : clip), 1, 3)), 0, 0.6, `${to} dB`);
    assert.match((await fetch(S.root + r.job.url)).headers.get('content-type'), type);
  }
  const music = sound(f('music.flac'), 'anoisesrc=c=pink:r=44100:a=0.4', 4, ['-ac', '2']); const mono = sound(f('mono.mp3'), 'sine=440:r=22050', 3, ['-ac', '1']);
  for (const to of ['mp3', 'm4a', 'ogg']) for (const [source, kbps] of [[music, 64], [music, 320], [mono, 320], [mono, 64]]) {
    const r = await made(source, 'audio-convert', { to, kbps }, to); assert.equal(r.a.channels, source === music ? 2 : 1); assert.equal(r.a.sample_rate, source === music ? '44100' : '48000');
    if (source === music) near((r.job.outBytes * 8) / r.seconds / 1000, kbps, kbps * 0.3, `${to} at ${kbps}`);
  }
  // More channels than two become two
  assert.equal((await made(sound(f('six.wav'), 'anoisesrc=r=48000:a=0.1', 1, ['-ac', '6']), 'audio-convert', { to: 'mp3' }, 'mp3')).a.channels, 2);
});

test('audio-tempo changes speed and pitch apart from each other', async () => {
  for (const [tempo, semitones] of [[1.5, 0], [0.5, 0], [1, 12], [1, -12], [2, 7], [0.5, -5], [0.75, 3.5]]) {
    const r = await made(tone, 'audio-tempo', { tempo, semitones }, 'wav'); const long = 4 / tempo; near(r.seconds, long, 0.12, `tempo ${tempo}`);
    const hz = 440 * 2 ** (semitones / 12); near(pitch(samplesOf(r.file), long * 0.25, long * 0.75), hz, hz * 0.02, `${semitones} semitones`);
  }
  const mp3 = sound(f('t.mp3'), 'sine=440:r=44100', 2); assert.equal((await made(mp3, 'audio-tempo', { tempo: 1.25, semitones: 0 }, 'mp3')).a.codec_name, 'mp3');
});

test('audio-normalize', async () => {
  const measured = (file) => { const r = spawnSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }); return Number(/I:\s+(-?[\d.]+) LUFS(?![\s\S]*I:\s+-?[\d.]+ LUFS)/.exec(r.stderr)[1]); };
  const quiet = sound(f('quiet.wav'), 'anoisesrc=c=pink:r=44100:a=0.05', 8); const loud = sound(f('loud.wav'), 'anoisesrc=c=pink:r=48000:a=0.9', 8);
  for (const [source, lufs, to] of [[quiet, -16, 'mp3'], [quiet, -23, 'wav'], [loud, -14, 'm4a'], [loud, -30, 'flac'], [quiet, -14, 'ogg']]) near(measured((await made(source, 'audio-normalize', { lufs, to }, to)).file), lufs, 1, `${to} at ${lufs}`);
  const short = sound(f('short.wav'), 'sine=440:r=48000', 1); near(measured((await made(short, 'audio-normalize', { lufs: -20, to: 'wav' }, 'wav')).file), -20, 1.5, 'one second');
  const silence = sound(f('silence.wav'), 'anullsrc=r=48000:cl=mono', 2); assert.match((await S.visitor().run(silence, 'audio-normalize', { lufs: -16, to: 'mp3' })).error, /silent/);
});

test('half a file is not a success, a scratch is', async () => {
  const whole = f('whole.mp4'); run(['-i', clip, '-c', 'copy', '-movflags', '+faststart', whole]); const b = fs.readFileSync(whole); fs.writeFileSync(f('half.mp4'), b.subarray(0, b.length / 2));
  for (const [kind, options] of [['video-convert', { to: 'webm' }], ['video-mute', {}], ['audio-extract', { to: 'mp3' }], ['video-gif', { width: 160, fps: 5 }], ['video-trim', { from: 0, to: 4 }], ['video-compress', { targetMb: 1 }]]) { const j = await S.visitor().run(f('half.mp4'), kind, options); assert.equal(j.status, 'failed', kind); assert.match(j.error, /damaged or incomplete/, kind); }
  near((await made(f('half.mp4'), 'video-trim', { from: 0, to: 1 }, 'mp4')).seconds, 1, 0.07, 'the part that is there');
  const middle = Math.floor(b.length / 2); fs.writeFileSync(f('scratch.mp4'), Buffer.concat([b.subarray(0, middle), Buffer.alloc(40, 0x5a), b.subarray(middle + 40)])); near((await made(f('scratch.mp4'), 'video-convert', { to: 'webm' }, 'webm')).seconds, 4, 0.1);
});

test('nothing private is carried along, and subtitles and covers stay out', async () => {
  fs.writeFileSync(f('t.srt'), '1\n00:00:00,000 --> 00:00:01,000\nsecret words\n');
  run(['-i', clip, '-i', f('t.srt'), '-map', '0', '-map', '1', '-c', 'copy', '-c:s', 'mov_text', '-metadata', 'title=secret title', '-metadata', 'location=+52.5-13.4/', f('tagged.mp4')]);
  for (const [kind, options, ext] of [['video-convert', { to: 'mkv' }, 'mkv'], ['video-mute', {}, 'mp4'], ['audio-extract', { to: 'mp3' }, 'mp3']]) { const r = await made(f('tagged.mp4'), kind, options, ext); assert.equal(r.streams.length, kind === 'video-convert' ? 2 : 1); assert.ok(!/secret|52\.5/.test(fs.readFileSync(r.file, 'latin1')), kind); }
});

test('a recording made in a browser, which says neither its length nor its speed', async () => {
  const live = recorded(f('live.webm')); const { streams, format } = probe(live); assert.deepEqual([format.duration, streams[0].r_frame_rate], [undefined, '1000/1']);
  const whole = await made(live, 'video-convert', { to: 'mp4' }, 'mp4'); near(whole.seconds, 3, 0.1); near(Number(whole.v.nb_read_frames), 90, 2); near((await made(live, 'video-trim', { from: 1, to: 2 }, 'mp4')).seconds, 1, 0.1); near((await made(live, 'audio-extract', { to: 'mp3' }, 'mp3')).seconds, 3, 0.1);
});
