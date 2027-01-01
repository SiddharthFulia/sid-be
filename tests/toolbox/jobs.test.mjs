// Jobs over HTTP: the contract, uploads that go wrong, limits, and other people.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import { startStack, errorOf, sleep } from './stack.mjs';
import { video, sound } from '../editor/clips.mjs';
import { KINDS } from '../../services/toolbox/kinds.js';

let S; let dir; let clip; let bytes; let tone;
const MB = 1024 ** 2; const GB = 1024 ** 3;
const SETTINGS = { TOOLBOX_MAX_FILE_MB: '4', TOOLBOX_MAX_RESULT_MB: '3', TOOLBOX_MAX_OWNER_MB: '9', TOOLBOX_JOBS_PER_DAY: '6', TOOLBOX_IP_CALLS_PER_MINUTE: '3000' };
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'toolbox-clips-'));
  clip = video(path.join(dir, 'clip.mp4'), { w: 160, h: 90, seconds: 2 }); bytes = fs.readFileSync(clip); tone = fs.readFileSync(sound(path.join(dir, 'tone.wav'), 'sine=440:r=48000', 1));
  S = await startStack(SETTINGS);
});
after(async () => { await S?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const folders = () => { try { return fs.readdirSync(path.join(S.cwd, 'data', 'toolbox')); } catch { return []; } };
// Sound at the front, so it is taken for one, and as much as the test needs
const padded = (mb) => Buffer.concat([tone, Buffer.alloc(Math.round(mb * MB) - tone.length)]);

test('what a job looks like from the upload to the download', async () => {
  const me = S.visitor(); const { http: status, data: { job } } = await me.send(bytes, 'video-convert', { to: 'webm' }, 'Föhn & Räder.final.mp4', { 'content-type': 'video/mp4' });
  assert.equal(status, 202); assert.deepEqual(Object.keys(job).sort(), ['createdAt', 'error', 'expiresAt', 'id', 'kind', 'name', 'outBytes', 'outName', 'position', 'progress', 'seconds', 'status', 'url'].sort());
  assert.deepEqual([job.kind, job.name, job.outName, job.outBytes, job.url, job.expiresAt], ['video-convert', 'Föhn & Räder.final.mp4', null, null, null, null]); assert.ok(['queued', 'running'].includes(job.status));
  const done = await me.ended(job.id); assert.equal(done.outName, 'Föhn Räder.final.webm'); assert.ok(done.outBytes > 500 && Math.abs(done.seconds - 2) < 0.1); assert.ok(Math.abs(done.expiresAt - Date.now() - 86_400_000) < 60_000);
  assert.deepEqual((await me.call('GET', '/jobs')).data.items, [done]);
  const plain = await fetch(S.root + done.url); assert.equal(plain.headers.get('content-disposition'), null); assert.equal(plain.headers.get('content-type'), 'video/webm'); assert.equal(plain.headers.get('access-control-allow-origin'), '*'); assert.equal(plain.headers.get('x-content-type-options'), 'nosniff');
  const load = await fetch(`${S.root}${done.url}&download=1`); assert.equal(load.headers.get('content-disposition'), "attachment; filename=\"Fohn Rader.final.webm\"; filename*=UTF-8''F%C3%B6hn%20R%C3%A4der.final.webm"); const file = Buffer.from(await load.arrayBuffer()); assert.equal(file.length, done.outBytes);
  const part = await fetch(S.root + done.url, { headers: { range: 'bytes=10-19' } }); assert.equal(part.status, 206); assert.deepEqual(Buffer.from(await part.arrayBuffer()), file.subarray(10, 20));
  assert.equal((await me.call('DELETE', `/jobs/${job.id}`)).http, 200); assert.equal((await fetch(S.root + done.url)).status, 404); assert.equal(S.files(job.id), null); assert.deepEqual(errorOf(await me.call('GET', `/jobs/${job.id}`)), [404, 'NOT_FOUND']);
});

test('a job can be followed while it waits and works', async () => {
  const { run } = await import('../editor/clips.mjs'); const long = path.join(dir, 'minute.mp4'); run(['-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=30:d=60', '-c:v', 'libx264', '-preset', 'fast', '-crf', '40', long]);
  const me = S.visitor(); const first = (await me.send(long, 'video-rotate', { turn: 90 })).data.job; const second = (await me.send(tone, 'audio-convert', { to: 'mp3' })).data.job;
  assert.deepEqual((await me.call('GET', '/jobs')).data.items.map((j) => j.id), [second.id, first.id]);
  const steps = []; const waiting = [];
  assert.equal((await me.ended(first.id, (j) => { steps.push([j.status, j.progress]); if (j.status === 'running') waiting.push(me.call('GET', `/jobs/${second.id}`)); })).status, 'done');
  const running = steps.filter(([status, p]) => status === 'running' && p > 0 && p < 1).map(([, p]) => p); assert.ok(running.length >= 2, JSON.stringify(steps)); assert.deepEqual(running, running.toSorted((a, b) => a - b), 'progress only goes up');
  const { data } = await waiting[0]; assert.deepEqual([data.job.status, data.job.position], ['queued', 2], 'one at a time, and one is before it'); assert.equal((await me.ended(second.id)).status, 'done');
});

test('GET /limits', async () => {
  const { data } = await S.visitor().call('GET', '/limits');
  assert.deepEqual(data, { maxBytes: 4 * MB, maxSeconds: 1200, roomBytes: 4 * MB, resultHours: 24, jobsPerDay: 6, jobsLeft: 6, jobsAtOnce: 3, workerOnline: true, kinds: Object.keys(KINDS), workItems: 200, workItemBytes: 256 * 1024, workBytes: 10 * MB, workKeepDays: 90 });
  assert.equal(data.kinds.length, 13);
});

test('options that are not in the contract never start anything', async () => {
  const me = S.visitor(); const before = folders().length;
  const bad = [
    ['video-convert', {}], ['video-convert', { to: 'avi' }], ['video-convert', { to: 'mp4 -i /etc/passwd' }], ['video-convert', { to: ['mp4'] }], ['video-convert', { to: 'mp4', crf: 1 }], ['video-convert', { to: 'toString' }], ['video-convert', { to: 'mp4', constructor: 1 }],
    ['video-compress', {}], ['video-compress', { level: 'tiny' }], ['video-compress', { level: 'small', targetMb: 5 }], ['video-compress', { targetMb: 5, height: 720 }], ['video-compress', { height: 720 }], ['video-compress', { level: 'small', height: 700 }], ['video-compress', { level: 'small', height: '720' }], ['video-compress', { targetMb: 0.5 }], ['video-compress', { targetMb: 191 }],
    ['video-trim', { from: 1 }], ['video-trim', { from: 2, to: 1 }], ['video-trim', { from: 1, to: 1 }], ['video-trim', { from: -1, to: 1 }], ['video-trim', { from: '0', to: 1 }], ['video-trim', { from: 0, to: null }], ['video-trim', { from: 0, to: 1e9 }],
    ['video-crop', { x: 0, y: 0, w: 100 }], ['video-crop', { x: 0.5, y: 0, w: 100, h: 100 }], ['video-crop', { x: 0, y: 0, w: 2, h: 100 }], ['video-crop', { x: 0, y: 0, w: '100,drawtext=textfile=/etc/passwd', h: 100 }],
    ['video-resize', {}], ['video-resize', { width: 0 }], ['video-resize', { width: 99999 }], ['video-rotate', { turn: 45 }], ['video-rotate', { turn: 0 }], ['video-rotate', { flip: 'h' }], ['video-rotate', { turn: 90, flip: 'x' }],
    ['video-speed', { speed: 2 }], ['video-speed', { speed: 5, keepPitch: true }], ['video-speed', { speed: 2, keepPitch: 'yes' }], ['video-mute', { x: 1 }], ['video-gif', { fps: 10 }], ['video-gif', { width: 320, fps: 60 }], ['video-gif', { width: 320, fps: 10, from: 0, to: 31 }],
    ['audio-extract', { to: 'flac' }], ['audio-convert', { to: 'mp3', kbps: 32 }], ['audio-convert', { to: 'mp3', kbps: 128.5 }], ['audio-tempo', { tempo: 1 }], ['audio-tempo', { tempo: 3, semitones: 0 }], ['audio-normalize', { lufs: 0, to: 'mp3' }], ['audio-normalize', { lufs: -14 }], ['audio-normalize', { lufs: '-14:print_format=json', to: 'mp3' }],
    ['constructor', {}], ['__proto__', {}], ['', {}], ['video-convert;ls', { to: 'mp4' }],
  ];
  for (const [kind, options] of bad) { const r = await me.send(bytes, kind, options); assert.deepEqual(errorOf(r), [400, 'VALIDATION'], `${kind} ${JSON.stringify(options)}`); assert.ok(r.message.length > 15); }
  for (const options of ['', '[]', 'null', '1', '{', '"x"']) assert.deepEqual(errorOf(await me.call('POST', `/jobs?kind=video-mute&options=${encodeURIComponent(options)}`, bytes)), [400, 'VALIDATION'], options);
  assert.deepEqual(errorOf(await me.call('POST', '/jobs', bytes)), [400, 'VALIDATION']); assert.deepEqual(errorOf(await me.call('POST', '/jobs?kind=video-mute&kind=video-gif', bytes)), [400, 'VALIDATION']);
  assert.equal(folders().length, before); assert.equal((await me.call('GET', '/limits')).data.jobsLeft, 6, 'and none of it counts');
});

test('files that are no video or sound, whatever they are called', async () => {
  const web = 'http://127.0.0.1:9/x.ts'; const local = clip.replace(/\\/g, '/'); const long = (text) => Buffer.from(text.padEnd(20_000, '\n')); const before = folders().length;
  const files = [long(`#EXTM3U\n#EXTINF:1.0,\nfile://${local}\n`), long(`#EXTM3U\n#EXTINF:1.0,\n${web}\n`), long(`ffconcat version 1.0\nfile '${local}'\n`), long(`<?xml version="1.0"?><MPD><BaseURL>${web}</BaseURL></MPD>`), long('<svg xmlns="http://www.w3.org/2000/svg"/>'), long('{"json": true}'), long('a=b&c=d'), long('#!/bin/sh'), Buffer.alloc(20_000), Buffer.from('x'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.alloc(100)])];
  for (const file of files) for (const type of ['video/mp4', 'application/json', 'application/x-www-form-urlencoded']) { const r = await S.visitor().send(file, 'video-convert', { to: 'mp4' }, 'a.mp4', { 'content-type': type }); assert.deepEqual(errorOf(r), [415, 'UNSUPPORTED'], `${file.toString('latin1', 0, 20)} ${type}`); }
  assert.deepEqual(errorOf(await S.visitor().call('POST', '/jobs?kind=video-mute')), [415, 'UNSUPPORTED'], 'no file at all');
  // Four megabytes that are refused after the first few: the answer still arrives
  assert.deepEqual(errorOf(await S.visitor().send(Buffer.alloc(4 * MB, 'x'), 'video-mute')), [415, 'UNSUPPORTED']);
  const me = S.visitor(); await me.send(files[0], 'video-mute'); assert.equal((await me.call('GET', '/limits')).data.jobsLeft, 6, 'none of the jobs of the day');
  assert.equal(folders().length, before); assert.equal(S.db.prepare("SELECT COUNT(*) FROM toolbox_jobs WHERE status = 'uploading'").pluck().get(), 0);
});

test('playlists dressed up as videos, and damaged files, end with a plain message', async () => {
  let asked = 0; const trap = http.createServer((_req, res) => { asked += 1; res.end(bytes); }); await new Promise((r) => { trap.listen(0, '127.0.0.1', r); });
  const list = `\n#EXTM3U\n#EXTINF:1.0,\nfile://${clip.replace(/\\/g, '/')}\n#EXTINF:1.0,\nhttp://127.0.0.1:${trap.address().port}/x.ts\n`.padEnd(5000, '\n');
  const heads = [Buffer.from('\0\0\0\x18ftypmp42\0\0\0\0mp42isom', 'latin1'), Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from('RIFF\0\0\0\0AVI ', 'latin1'), Buffer.from('OggS'), Buffer.from('ID3'), Buffer.from('GIF89a')];
  const files = [...heads.map((h) => Buffer.concat([h, Buffer.from(list)])), bytes.subarray(0, 3000), Buffer.concat([bytes.subarray(0, 40), randomBytes(20_000)])];
  for (const file of files) { const me = S.visitor(); const j = await me.run(file, 'video-convert', { to: 'mp4' }); assert.equal(j.status, 'failed'); assert.ok(j.error.length > 10 && !/ffmpeg|ffprobe|[\\/]|Error/.test(j.error), j.error); assert.equal(j.url, null); await S.until('nothing is left of it', () => S.files(j.id) === null); }
  trap.close(); assert.equal(asked, 0); assert.ok(!/OUTSIDE CALL/.test(S.api.log + S.worker.log));
});

test('too large, cut off, or without a length', async () => {
  const before = folders().length; const me = S.visitor();
  const no = await me.send(padded(4.01), 'audio-extract', { to: 'mp3' }); assert.deepEqual(errorOf(no), [413, 'TOO_LARGE']); assert.match(no.message, /4 MB/); assert.equal((await me.call('GET', '/limits')).data.jobsLeft, 6);
  // Nobody says how much is coming: counted while it comes
  const flow = (buffer) => Readable.from((function* parts() { for (let i = 0; i < buffer.length; i += 65536) yield buffer.subarray(i, i + 65536); }()));
  assert.deepEqual(errorOf(await S.visitor().call('POST', '/jobs?kind=audio-extract&options={"to":"mp3"}', flow(padded(6)))), [413, 'TOO_LARGE']);
  const fine = S.visitor(); const r = await fine.call('POST', '/jobs?kind=audio-extract&options={"to":"mp3"}', flow(tone)); assert.equal(r.http, 202, r.message); assert.equal((await fine.ended(r.data.job.id)).status, 'done');
  // Half a file, then the connection breaks
  const cut = S.visitor();
  await new Promise((done) => { const req = http.request({ port: S.port, method: 'POST', path: '/api/toolbox/jobs?kind=video-mute', headers: { 'x-toolbox-key': cut.key, 'x-real-ip': cut.ip, 'content-length': bytes.length } }); req.on('error', done); req.on('close', done); req.write(bytes.subarray(0, bytes.length / 2)); S.until('begun', () => S.db.prepare("SELECT COUNT(*) FROM toolbox_jobs WHERE status = 'uploading'").pluck().get() === 1).then(() => { assert.equal(folders().length, before + 2); req.destroy(); }); });
  await S.until('cleaned up', () => S.db.prepare("SELECT COUNT(*) FROM toolbox_jobs WHERE status = 'uploading'").pluck().get() === 0); await S.until('folder gone', () => folders().length === before + 1);
  assert.deepEqual((await cut.call('GET', '/jobs')).data.items, []);
});

test('somebody else can not see, stop, change or fetch a job', async () => {
  const me = S.visitor(); const j = await me.run(tone, 'audio-convert', { to: 'mp3' }); const other = S.visitor({ ip: me.ip });
  for (const method of ['GET', 'DELETE']) assert.deepEqual(errorOf(await other.call(method, `/jobs/${j.id}`)), [404, 'NOT_FOUND'], method);
  assert.deepEqual((await other.call('GET', '/jobs')).data.items, []); assert.equal((await other.call('DELETE', '/work')).http, 200); assert.equal((await me.call('GET', `/jobs/${j.id}`)).data.job.status, 'done');
  // Only the signed link opens the file, and only this one
  const url = S.root + j.url; const u = new URL(url); const t = u.searchParams.get('t'); assert.ok(!decodeURIComponent(j.url).includes(me.key));
  const mine = await S.visitor().run(tone, 'audio-convert', { to: 'mp3' });
  for (const bad of [u.origin + u.pathname, `${u.origin}${u.pathname}?t=${t.slice(0, -4)}abcd`, url.replace(j.id, mine.id), url.replace(j.id, 'a'.repeat(24)), url.replace(j.id, '..%2f..%2fsid.db'), url.replace(j.id, `${j.id}%00`), url.replace('/toolbox/files/', '/editor/files/r/').replace('?', '/file?')]) assert.ok([403, 404].includes((await fetch(bad)).status), bad);
  for (const id of ['..%2f..', '%2e%2e%2fsid.db', "x' OR 1=1 --", 'a'.repeat(24), '1']) for (const method of ['GET', 'DELETE']) assert.equal((await me.call(method, `/jobs/${id}`)).http, 404, id);
});

test('names are shown, never used', async () => {
  for (const name of ['../../../etc/passwd', '..\\..\\x.mp4', 'a\u0000b\r\nSet-Cookie: x', '<img src=x onerror=alert(1)>.wav', "'; rm -rf / #", '-i', '%00', '💥'.repeat(200), '.', '']) {
    const me = S.visitor(); const j = await me.run(tone, 'audio-convert', { to: 'mp3' }, name); assert.equal(j.status, 'done', j.error || j.message);
    for (let n = 0; n < 100 && S.files(j.id).length > 1; n += 1) await new Promise((r) => { setTimeout(r, 20); });      // what was sent goes right after the job is done
    assert.deepEqual(S.files(j.id), ['out.mp3']);
    assert.ok(j.name.length >= 1 && j.name.length <= 200 && !/[\u0000-\u001f]/.test(j.name) && j.outName.endsWith('.mp3') && !/[\\/<>]/.test(j.outName), j.outName);       // eslint-disable-line no-control-regex
    const r = await fetch(`${S.root}${j.url}&download=1`); assert.equal(r.status, 200); assert.equal(r.headers.get('set-cookie'), null); assert.match(r.headers.get('content-disposition'), /^attachment; filename="[^"\\\r\n]*"; filename\*=UTF-8''[\w.%~!$&+^`|-]*$/);
  }
});

test('jobs at once and per day, for the key and for the address', async () => {
  const T = await startStack({ ...SETTINGS, worker: false, TOOLBOX_JOB_QUEUE: '6' });
  try {
    const ip = '203.0.113.60'; const me = T.visitor({ ip }); const go = (who) => who.send(tone, 'audio-convert', { to: 'mp3' }); const ids = [];
    for (let n = 1; n <= 3; n += 1) { const r = await go(me); assert.deepEqual([r.data.job.status, r.data.job.position], ['queued', n]); ids.push(r.data.job.id); }
    assert.deepEqual(errorOf(await go(me)), [429, 'TOO_MANY_JOBS']);
    const second = T.visitor({ ip }); assert.equal((await go(second)).http, 202); assert.deepEqual(errorOf(await go(second)), [429, 'TOO_MANY_JOBS'], 'four for the address');
    assert.deepEqual(errorOf(await go(T.visitor({ ip }))), [429, 'TOO_MANY_JOBS']);
    // A deleted one makes room and takes its place in the queue with it
    await me.call('DELETE', `/jobs/${ids[0]}`); assert.equal((await me.call('GET', `/jobs/${ids[1]}`)).data.job.position, 1); assert.equal((await go(me)).http, 202);
    assert.equal((await go(T.visitor())).http, 202); assert.equal((await go(T.visitor())).http, 202); assert.deepEqual(errorOf(await go(T.visitor())), [503, 'BUSY']);
    // Six a day: five were counted for this address
    await me.call('DELETE', '/work'); assert.equal((await me.call('GET', '/jobs')).data.items.length, 0); assert.equal((await go(me)).http, 202); await me.call('DELETE', '/work');
    for (const who of [me, second, T.visitor({ ip })]) { const no = await go(who); assert.deepEqual(errorOf(no), [429, 'JOBS_USED']); assert.ok(no.retryAfterMs > 0); assert.equal((await who.call('GET', '/limits')).data.jobsLeft, 0); }
    assert.equal((await T.visitor().call('GET', '/limits')).data.workerOnline, false);
  } finally { await T.close(); }
});

test('room for a visitor, for everybody, and on the disk', async () => {
  const T = await startStack({ ...SETTINGS, worker: false, TOOLBOX_MAX_TOTAL_MB: '22', TOOLBOX_JOBS_PER_DAY: '100' });
  try {
    const go = (who, mb) => who.send(padded(mb), 'audio-convert', { to: 'mp3' }); const room = async (who) => (await who.call('GET', '/limits')).data.roomBytes;
    const me = T.visitor(); await go(me, 4); await go(me, 3); assert.equal(await room(me), 2 * MB); const no = await go(me, 2.5); assert.deepEqual(errorOf(no), [413, 'FILES_FULL']); assert.match(no.message, /7 MB of 9 MB/);
    assert.deepEqual(errorOf(await go(T.visitor({ ip: me.ip }), 2.5)), [413, 'FILES_FULL'], 'a new key does not help');
    // 22 MB for everybody, of which 3 are kept for the result that is being made
    let last; let n = 0; for (; n < 10; n += 1) { last = await go(T.visitor(), 3); if (last.http !== 202) break; } assert.equal(n, 4); assert.deepEqual(errorOf(last), [507, 'DISK_FULL']); assert.equal(await room(T.visitor()), 0);
    await me.call('DELETE', '/work'); assert.equal((await go(T.visitor(), 3)).http, 202); assert.equal(await room(me), 4 * MB);
    // The disk: nothing below the line of the editor
    T.api.send({ freeBytes: 3 * GB + 4 * MB }); await T.until('little room', async () => (await room(me)) === MB); assert.deepEqual(errorOf(await go(me, 2)), [507, 'DISK_FULL']); assert.equal((await go(me, 0.9)).http, 202);
    T.api.send({ freeBytes: 2 * GB }); await T.until('no room', async () => (await room(me)) === 0); assert.deepEqual(errorOf(await go(me, 0.1)), [507, 'DISK_FULL']);
  } finally { await T.close(); }
});

test('files that are too long or too much work', async () => {
  const { run } = await import('../editor/clips.mjs'); const f = (name) => path.join(dir, name); const T = await startStack({ TOOLBOX_MAX_MINUTES: '1' });
  try {
    const failed = async (file, kind, options, message) => { const j = await T.visitor().run(file, kind, options); assert.equal(j.status, 'failed', j.message); assert.match(j.error, message); };
    await failed(sound(f('long.mp3'), 'sine=440:r=8000', 130, ['-b:a', '8k']), 'audio-convert', { to: 'wav' }, /2 minutes long.*limit is 1 minutes/);
    await failed(sound(f('ok.mp3'), 'sine=440:r=8000', 50, ['-b:a', '8k']), 'audio-tempo', { tempo: 0.5, semitones: 0 }, /1.7 minutes long.*1 minutes/);
    // Says nothing about its length, but is too long
    fs.writeFileSync(f('live.webm'), run(['-f', 'lavfi', '-i', 'anullsrc=r=48000', '-t', '90', '-c:a', 'libopus', '-b:a', '8k', '-f', 'webm', '-'])); await failed(f('live.webm'), 'audio-convert', { to: 'mp3' }, /2 minutes long/);
    run(['-f', 'lavfi', '-i', 'color=black:s=160x90:r=240:d=58', '-c:v', 'libx264', '-preset', 'ultrafast', f('heavy.mp4')]); await failed(f('heavy.mp4'), 'video-resize', { width: 3840 }, /busy for about \d+ minutes, and 15 is the most/);
  } finally { await T.close(); }
});

test('the time a job needs, against the jobs that were timed on the server', async () => {
  const { secondsFor } = await import('../../services/toolbox/recipes.js'); const full = 1920 * 1080 * 30 * 60;
  const near = (got, measured) => assert.ok(got >= measured && got < measured * 1.25, `${got} for ${measured}`);
  near(secondsFor('small', full * 5, full * 5), 230); near(secondsFor('webm', full * 5, full * 5), 271); near(secondsFor('passes', full * 5, 854 * 480 * 30 * 300), 210);
  near(secondsFor('best', full * 2, full * 2), 130); near(secondsFor('best', full * 2, 1280 * 720 * 30 * 120), 77);
});

test('an hour of server time per day and address', async () => {
  const T = await startStack({ TOOLBOX_IP_WORK_MINUTES_PER_DAY: '1' });
  try {
    const ip = '203.0.113.80'; const me = T.visitor({ ip }); const go = (who) => who.run(tone, 'audio-convert', { to: 'mp3' });
    const first = await go(me); assert.equal(first.status, 'done');
    const used = () => T.db.prepare("SELECT bucket, count FROM swarm_rate WHERE bucket LIKE 'toolbox:work-seconds:ip:' || ? || ':%'").get(T.job(first.id).ipHash);
    await T.until('the time is counted', async () => used()?.count >= 1);
    // A failed job counts too
    const before = used().count; assert.equal((await me.run(Buffer.from('RIFF____WAVEnothing'), 'audio-convert', { to: 'mp3' }, 'x.wav')).status, 'failed'); await T.until('the failed one too', async () => used().count > before);
    T.db.prepare('UPDATE swarm_rate SET count = 60 WHERE bucket = ?').run(used().bucket);
    for (const who of [me, T.visitor({ ip })]) { const no = await go(who); assert.deepEqual(errorOf(no), [429, 'WORK_USED']); assert.match(no.message, /1 minutes today/); assert.ok(no.retryAfterMs > 0); assert.equal((await who.call('GET', '/limits')).data.jobsLeft, 0); }
    assert.equal((await go(T.visitor())).status, 'done', 'another address goes on');
  } finally { await T.close(); }
});

test('requests per minute and address', async () => {
  const T = await startStack({ worker: false, TOOLBOX_IP_CALLS_PER_MINUTE: '50' });
  try { const got = await Promise.all(Array.from({ length: 60 }, () => T.visitor({ ip: '203.0.113.70' }).call('GET', '/jobs'))); assert.equal(got.filter((r) => r.http === 200).length, 50); assert.ok(got.filter((r) => r.http !== 200).every((r) => r.code === 'RATE_MINUTE')); } finally { await T.close(); }
  await sleep(1);
});
