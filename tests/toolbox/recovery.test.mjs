// Deploys, crashes, the video editor going first, and the hourly clean-up.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { startStack, kill, quit, sleep } from './stack.mjs';
import { run, sound, video } from '../editor/clips.mjs';

let S; let dir; let long; let tone;
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'toolbox-clips-')); long = path.join(dir, 'long.mp4');
  run(['-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=60', '-c:v', 'libx264', '-preset', 'ultrafast', long]); tone = sound(path.join(dir, 'tone.wav'), 'sine=440:r=48000', 1);
  S = await startStack();
});
after(async () => { await S?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const SLOW = ['video-convert', { to: 'webm' }];
const begin = async (me, file, kind, options) => (await me.send(file, kind, options)).data.job.id;
const busy = (id) => S.until('at work', () => S.job(id)?.status === 'running' && S.job(id).progress > 0);
const queue = () => S.db.prepare('SELECT * FROM editor_jobs').all();
const expire = () => S.db.prepare('UPDATE editor_jobs SET leaseUntil = 0').run();       // instead of waiting half a minute
const LIST = process.platform === 'win32' ? ['powershell', ['-NoProfile', '-Command', "(Get-CimInstance Win32_Process -Filter \"name='ffmpeg.exe'\").CommandLine"]] : ['ps', ['-eo', 'args']];
const ffmpegs = (id) => spawnSync(...LIST, { encoding: 'utf8' }).stdout.split('\n').filter((l) => l.includes(id)).length;

test('a deploy in the middle hands the job back, and it is done afterwards', async () => {
  const me = S.visitor(); const id = await begin(me, long, 'video-rotate', { turn: 90 }); await busy(id);
  const stopping = Date.now(); await quit(S.worker); assert.ok(Date.now() - stopping < 6000, 'gone before PM2 loses patience');
  const { job } = (await me.call('GET', `/jobs/${id}`)).data; assert.deepEqual([job.status, job.progress, job.position, queue()[0].attempt], ['queued', 0, 1, 0]); assert.equal((await me.call('GET', '/limits')).data.workerOnline, false);
  await S.startWorker(); assert.equal((await me.ended(id)).status, 'done'); assert.deepEqual(S.files(id), ['out.mp4']); assert.deepEqual(queue(), []);
});

test('after a crash the job is picked up again, and gives up in the end', async () => {
  const me = S.visitor(); const id = await begin(me, long, 'video-rotate', { turn: 90 }); await busy(id); await Promise.all([kill(S.worker), kill(S.api)]); expire();
  await S.startApi(); await S.startWorker(); assert.equal((await me.ended(id)).status, 'done');
  const bad = await begin(me, long, ...SLOW); await busy(bad); await kill(S.worker); S.db.prepare('UPDATE editor_jobs SET attempt = 3, leaseUntil = 0 WHERE refId = ?').run(bad); await S.startWorker();
  const r = await me.ended(bad); assert.equal(r.status, 'failed'); assert.match(r.error, /try again/); assert.deepEqual(queue(), []); await S.until('files gone', () => S.files(bad) === null);
});

test('deleting a job stops it at once and leaves nothing', async () => {
  const me = S.visitor(); const id = await begin(me, long, ...SLOW); const next = await begin(me, tone, 'audio-convert', { to: 'mp3' }); await busy(id); assert.ok(ffmpegs(id) > 0);
  await me.call('DELETE', `/jobs/${id}`); assert.equal((await me.ended(next)).status, 'done'); await S.until('files gone', () => S.files(id) === null); assert.equal(S.job(id), undefined); await sleep(300); assert.equal(S.files(id), null); assert.equal(ffmpegs(id), 0);
  // Everything at once: work, waiting and running jobs, results
  assert.equal((await me.call('PUT', '/work/piece-000001', { tool: 't', data: 1 })).http, 200); const a = await begin(me, long, ...SLOW); const b = await begin(me, tone, 'audio-convert', { to: 'mp3' }); await busy(a); assert.equal((await me.call('DELETE', '/work')).http, 200);
  assert.deepEqual([(await me.call('GET', '/work')).data.items, (await me.call('GET', '/jobs')).data.items], [[], []]); for (const x of [a, b, next]) await S.until('files gone', () => S.files(x) === null); assert.deepEqual(queue(), []);
});

test('the video editor goes first', async () => {
  const me = S.visitor(); const person = S.person(); const clip = fs.readFileSync(video(path.join(dir, 'clip.mp4'), { w: 160, h: 90, seconds: 2 }));
  // Both wait for the worker, the tool job for longer
  await quit(S.worker); const job = await begin(me, tone, 'audio-convert', { to: 'mp3' }); const media = (await person.upload(clip, { wait: false }).catch(() => null)) || null;
  const mediaId = S.db.prepare("SELECT refId FROM editor_jobs WHERE lane = 'media'").pluck().get(); assert.ok(mediaId, JSON.stringify(media));
  const order = []; const timer = setInterval(() => { for (const j of queue()) if (j.status === 'running' && order.at(-1) !== j.lane) order.push(j.lane); }, 5);
  await S.startWorker(); assert.equal((await me.ended(job)).status, 'done'); clearInterval(timer);
  assert.ok(S.job(job).finishedAt >= S.row('media', mediaId).updatedAt, 'after the upload was ready'); assert.equal(order[0], 'media', order.join());
  // The rule itself, for work that waits as well as for work that runs
  await quit(S.worker); const later = await begin(me, tone, 'audio-convert', { to: 'mp3' });
  const add = S.db.prepare("INSERT INTO editor_jobs (lane, kind, refId, createdAt, status, leaseUntil) VALUES (?, 'render', 'none', ?, ?, ?)"); const code = `const { claim } = await import(${JSON.stringify(new URL('../../services/editor/jobs.js', import.meta.url).href)}); console.log('GOT ' + claim('toolbox', 'test')?.refId);`;
  const claimed = () => /GOT (\w+)/.exec(spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: S.cwd, encoding: 'utf8' }).stdout)[1];
  for (const [status, lease] of [['queued', 0], ['running', Date.now() + 60_000], ['queued', Date.now() + 60_000]]) { add.run('render', Date.now(), status, lease); assert.equal(claimed(), 'undefined', status); assert.equal((await me.call('GET', `/jobs/${later}`)).data.job.position, 2, 'the editor is before it'); S.db.prepare("DELETE FROM editor_jobs WHERE refId = 'none'").run(); }
  assert.equal(claimed(), later); assert.equal(claimed(), 'undefined', 'one at a time'); await me.call('DELETE', `/jobs/${later}`); await S.startWorker();
});

test('the API dies during an upload', async () => {
  const me = S.visitor(); const buf = fs.readFileSync(tone); const req = http.request({ port: S.port, method: 'POST', path: '/api/toolbox/jobs?kind=audio-convert&options={"to":"mp3"}', headers: { 'x-toolbox-key': me.key, 'x-real-ip': me.ip, 'content-length': buf.length } }); req.on('error', () => {}); req.write(buf.subarray(0, 50_000));
  const id = await S.until('begun', () => S.db.prepare("SELECT jobId FROM toolbox_jobs WHERE status = 'uploading'").pluck().get()); await kill(S.api); await S.startApi();
  assert.deepEqual((await me.call('GET', '/jobs')).data.items, []); assert.deepEqual(S.files(id), ['source']);
  // It holds a place only until it has been quiet for two minutes, and the sweeper takes the rest
  assert.equal(sweep().uploads, 0); S.db.prepare('UPDATE toolbox_jobs SET aliveUntil = ? WHERE jobId = ?').run(Date.now() - 1, id); assert.equal(sweep().uploads, 1); assert.equal(S.files(id), null); assert.equal(S.job(id), undefined);
});

/** The real sweep, in a process next to the server. */
function sweep() {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `const { sweep } = await import(${JSON.stringify(new URL('../../services/toolbox/sweep.js', import.meta.url).href)}); console.log('DONE ' + JSON.stringify(await sweep()));`], { cwd: S.cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); return JSON.parse(/DONE (.*)/.exec(r.stdout)[1]);
}

test('the hourly clean-up', async () => {
  const me = S.visitor(); const HOUR = 3_600_000; const now = Date.now(); const folder = (name) => path.join(S.cwd, 'data', 'toolbox', name);
  const [old, fresh] = [await me.run(tone, 'audio-convert', { to: 'mp3' }), await me.run(tone, 'audio-convert', { to: 'mp3' })]; await me.call('PUT', '/work/piece-old-0001', { tool: 't', data: 1 }); await me.call('PUT', '/work/piece-new-0001', { tool: 't', data: 2 });
  S.db.prepare('UPDATE toolbox_jobs SET finishedAt = ? WHERE jobId = ?').run(now - 24 * HOUR - 1000, old.id); S.db.prepare("UPDATE toolbox_work SET updatedAt = ? WHERE workId = 'piece-old-0001'").run(now - 90 * 24 * HOUR - 1000);
  // Over is over, also before the sweeper comes
  assert.deepEqual((await me.call('GET', '/jobs')).data.items.map((j) => j.id), [fresh.id]); assert.equal((await fetch(S.root + old.url)).status, 404);
  const [lost, young] = ['e'.repeat(24), 'd'.repeat(24)]; for (const name of [lost, young]) fs.mkdirSync(folder(name)); fs.writeFileSync(path.join(folder(lost), 'source'), 'x'); fs.utimesSync(folder(lost), 1, 1);
  fs.writeFileSync(path.join(folder(fresh.id), 'source'), 'left by a crash');
  assert.deepEqual(sweep(), { work: 1, uploads: 0, jobs: 1, folders: 1 });
  assert.deepEqual([S.files(old.id), S.files(lost), S.files(young), S.files(fresh.id)], [null, null, [], ['out.mp3']]); assert.deepEqual((await me.call('GET', '/work')).data.items.map((w) => w.id), ['piece-new-0001']); assert.equal((await fetch(S.root + fresh.url)).status, 200);
  assert.deepEqual(sweep(), { work: 0, uploads: 0, jobs: 0, folders: 0 });
});
