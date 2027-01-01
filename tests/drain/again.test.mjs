// The API is ended in the middle, without a word. What it was doing is done by the next one, once, and nothing
// that was done already is done again.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sleep, startSmall } from './small.mjs';

let S;
const HELD = ['ffmpeg', 'gemini', 'cobalt', 'fetch', 'look', 'upload'];
before(async () => { S = await startSmall({ port: 4173, broker: false }); await S.start(); });
beforeEach(async () => { for (const what of HELD) S.free(what); if (S.children['sid-be'].exitCode !== null || S.children['sid-be'].signalCode) await S.start(); });
after(() => S?.close());

const one = (sql, ...values) => S.db.prepare(sql).get(...values);
const lines = () => S.db.prepare('SELECT kind, ref, attempt FROM open_work').all();
const again = async () => { await S.kill(); for (const what of HELD) S.free(what); await S.start(); };
const quiet = () => S.until('no line is left', () => lines().length === 0);

test('joining videos: half a film is never shown, and the next process makes the whole one', async () => {
  S.hold('ffmpeg');
  await S.join();
  await S.until('joining', () => S.programs() > 0);
  const before = one('SELECT * FROM combined_videos');
  assert.equal(before.outputPath, null);
  await again();
  const now = await S.until('made', () => { const r = one('SELECT * FROM combined_videos'); return r.status === 'completed' && r; });
  assert.equal(now.id, before.id);
  assert.equal(fs.readFileSync(now.outputPath, 'utf8'), 'first half, second half');
  await quiet();
});

test('joining videos: done already, but the line is still there. It is not made again', async () => {
  const { id, completedAt } = one('SELECT * FROM combined_videos'), count = S.out('ffmpeg').length;
  await S.kill();
  S.db.prepare("INSERT INTO open_work VALUES ('combine', ?, NULL, 1, ?)").run(String(id), Date.now());
  await S.start();
  await quiet();
  assert.equal(S.out('ffmpeg').length, count);
  assert.equal(one('SELECT * FROM combined_videos').completedAt, completedAt);
});

test('after three attempts its visitor is told in plain words, and it is not begun a fourth time', async () => {
  S.hold('ffmpeg');
  await S.join();
  for (let n = 1; n <= 3; n += 1) {
    await S.until(`attempt ${n}`, () => lines()[0]?.attempt === n && S.programs() > 0);
    await S.kill();
    await S.start();
  }
  const row = await S.until('told', () => { const r = one('SELECT * FROM combined_videos ORDER BY id DESC'); return r.status === 'failed' && r; });
  assert.match(row.error, /restarted several times.*send it again/);
  assert.equal(S.programs(), 0);
  await quiet();
});

test('rows of a version without lines: today\'s is made, one from last week is ended in plain words', async () => {
  const { sources } = one('SELECT * FROM combined_videos ORDER BY id DESC'), add = S.db.prepare("INSERT INTO combined_videos (sources, title, status, progress, createdAt) VALUES (?, 'x', 'processing', 40, ?)");
  await S.kill();
  const [young, old] = [new Date(), new Date(Date.now() - 7 * 86_400_000)].map((d) => add.run(sources, d.toISOString()).lastInsertRowid);
  await S.start();
  await S.until('made', () => one('SELECT * FROM combined_videos WHERE id = ?', young).status === 'completed');
  const was = one('SELECT * FROM combined_videos WHERE id = ?', old);
  assert.equal(was.status, 'failed');
  assert.match(was.error, /restarted.*send it again/);
  await quiet();
});

test('restyling a picture: asked again, and the result has one place in the store', async () => {
  S.hold('gemini');
  const r = await S.call('POST', '/image-enhance', { imageUrl: 'https://example.com/a.png', prompt: 'make it bright', engine: 'cloud' });
  assert.equal(r.http, 200, JSON.stringify(r));
  const { imageId } = one('SELECT * FROM enhanced_images ORDER BY createdAt DESC');
  await S.until('asked', () => S.out('gemini').length === 1);
  await again();
  await S.until('made', () => one('SELECT * FROM enhanced_images WHERE imageId = ?', imageId).status === 'completed');
  assert.equal(S.out('gemini').length, 2);
  assert.deepEqual(S.out('upload').filter((u) => u.id === imageId).length, 1);
  await quiet();
});

test('the video of a room: the upload is still there, and its copy in the store is not sent twice', async () => {
  S.hold('look');
  const form = new FormData(); form.append('video', new Blob([Buffer.alloc(4000, 3)], { type: 'video/mp4' }), 'my room.mp4');
  const r = await S.call('POST', '/room/analyze', form);
  assert.equal(r.http, 200, JSON.stringify(r));
  const { jobId } = r.data, row = () => one('SELECT * FROM room_jobs WHERE jobId = ?', jobId);
  await S.until('looking', () => row().sourceVideoUrl && /Detecting/.test(row().progressMessage));
  await again();
  await S.until('seen', () => row().status !== 'analyzing');
  assert.equal(row().status, 'analyzed', JSON.stringify(row()));
  assert.equal(S.out('upload').filter((u) => u.id === jobId).length, 1);
  await quiet();
  await S.until('the upload is gone', () => fs.readdirSync(path.join(S.home, 'data', 'room-uploads')).length === 0);
});

test('the video of a room whose upload is gone: told, not waited for for ever', async () => {
  S.hold('look');
  const form = new FormData(); form.append('video', new Blob([Buffer.alloc(4000, 3)], { type: 'video/mp4' }), 'my room.mp4');
  const { data: { jobId } } = await S.call('POST', '/room/analyze', form), row = () => one('SELECT * FROM room_jobs WHERE jobId = ?', jobId);
  await S.until('looking', () => /Detecting/.test(row().progressMessage));
  await S.kill();
  for (const f of fs.readdirSync(path.join(S.home, 'data', 'room-uploads'))) fs.rmSync(path.join(S.home, 'data', 'room-uploads', f));
  await S.start();
  await S.until('told', () => row().status === 'failed');
  assert.doesNotMatch(row().error, /upload is gone|ENOENT|data[\\/]/);
});

test('a download begins again, and one that the PC has stays with the PC', async () => {
  S.hold('cobalt');
  const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', headers = { 'x-client-key': 'k'.repeat(32) };
  const r = await S.call('POST', '/yt-dl', { url, format: 'mp3', quality: '192', worker: 'cobalt' }, { headers });
  assert.equal(r.http, 200, JSON.stringify(r));
  const row = (id) => one('SELECT * FROM yt_jobs WHERE id = ?', id);
  await S.until('half of it', () => row(r.data.jobId).progress >= 50);
  const pc = S.db.prepare("INSERT INTO yt_jobs (url, format, quality, status, progress, worker, createdAt) VALUES (?, 'mp4', '720', 'processing', 30, 'home', ?)").run(url, new Date().toISOString()).lastInsertRowid;
  const waits = S.db.prepare("INSERT INTO yt_jobs (url, format, quality, status, progress, worker, createdAt) VALUES (?, 'mp3', '192', 'queued', 0, 'cobalt', ?)").run(url, new Date().toISOString()).lastInsertRowid;
  await again();
  await S.until('both', () => [r.data.jobId, waits].every((id) => row(id).status === 'completed'));
  assert.equal(row(r.data.jobId).fileSize, 100_000);
  assert.equal(fs.statSync(row(r.data.jobId).filePath).size, 100_000);
  assert.deepEqual([row(pc).status, row(pc).progress], ['processing', 30]);
  assert.deepEqual(fs.readdirSync(path.dirname(row(waits).filePath)).filter((f) => f.endsWith('.tmp')), []);
  await quiet();
});

// ── Films of the cinema ─────────────────────────────────────────

let films = 0;
async function film(shots) {
  const projectId = `cin_${films += 1}`, owner = await S.owner();
  S.db.prepare("INSERT INTO cinema_projects (projectId, status, masterPrompt, shotCount, shotPrompts, shotJobIds, durationPerShot, aspectRatio, resolution, vault, createdAt) VALUES (?, 'planned', 'a fox', ?, ?, '[]', 5, '16:9', '720p', 1, ?)")
    .run(projectId, shots, JSON.stringify(Array.from({ length: shots }, (_, i) => `shot ${i + 1}`)), new Date().toISOString());
  const { data: { renderId } } = await S.call('POST', `/cinema/${projectId}/render`, {}, owner);
  const first = await S.call('POST', '/ai-video/generate', { prompt: 'shot 1 of a fox', provider: 'optimized' }, owner), jobId = first.data?.jobId ?? first.data?.videoId;
  assert.ok(jobId, JSON.stringify(first));
  await S.call('PATCH', `/cinema/render/${renderId}`, { status: 'rendering', shotJobIds: [jobId, ...Array(shots - 1).fill(null)] }, owner);
  const row = () => { const r = one('SELECT * FROM cinema_renders WHERE renderId = ?', renderId); return { ...r, shotJobIds: JSON.parse(r.shotJobIds) }; };
  /** The PC hands in a shot. */
  const shot = async (id) => { const r = await S.call('POST', '/gpu-worker/job-complete', { jobId: id, videoUrl: `https://res.cloudinary.com/test/${id}.mp4`, caption: 'x' }, S.worker); assert.equal(r.http, 200, JSON.stringify(r)); };
  return { renderId, projectId, row, shot };
}
const jobs = () => one('SELECT count(*) AS n FROM jobs').n;

test('a film between two shots: the next shot is ordered once', async () => {
  const f = await film(2), [a] = f.row().shotJobIds;
  S.hold('ffmpeg');
  await f.shot(a);
  await S.until('looking at the last picture', () => S.programs() > 0);
  const count = jobs();
  await again();
  const next = await S.until('ordered', () => f.row().shotJobIds[1]);
  await quiet();
  assert.equal(jobs(), count + 1);
  assert.equal(one('SELECT * FROM jobs WHERE videoId = ?', next).status, 'queued');

  // Ordered already, but the line is still there
  await S.kill();
  S.db.prepare("INSERT INTO open_work VALUES ('film', ?, ?, 1, ?)").run(`${f.renderId}:${a}`, JSON.stringify({ renderId: f.renderId, videoId: a, next: null, combine: null }), Date.now());
  await S.start();
  await quiet();
  assert.equal(jobs(), count + 1);
  assert.equal(f.row().shotJobIds[1], next);

  // The last shot: joined once, by the attempt that lives
  S.hold('ffmpeg');
  await f.shot(next);
  await S.until('joining', () => f.row().combineJobId && S.programs() > 0);
  const { combineJobId } = f.row(), made = one('SELECT count(*) AS n FROM combined_videos').n;
  await again();
  await S.until('done', () => f.row().status === 'completed');
  assert.equal(f.row().combineJobId, combineJobId);
  assert.equal(one('SELECT count(*) AS n FROM combined_videos').n, made);
  assert.equal(one('SELECT * FROM cinema_projects WHERE projectId = ?', f.projectId).status, 'completed');
  await quiet();
});

test('a film that stood still because the server went away between a shot and its film goes on', async () => {
  const f = await film(3), [a] = f.row().shotJobIds;
  await S.kill();
  // The shot is written down, its film doesn't know of it
  S.db.prepare("INSERT INTO videos (videoId, publicId, videoUrl, prompt, provider, createdAt) VALUES (?, ?, ?, 'x', 'local', ?)").run(a, a, `https://res.cloudinary.com/test/${a}.mp4`, new Date().toISOString());
  S.db.prepare('DELETE FROM jobs WHERE videoId = ?').run(a);
  await S.start();
  await S.until('ordered', () => f.row().shotJobIds[1]);
  await quiet();
});

test('a film that was cancelled while the server was away is left alone', async () => {
  const f = await film(2), [a] = f.row().shotJobIds;
  S.hold('ffmpeg');
  await f.shot(a);
  await S.until('looking at the last picture', () => S.programs() > 0);
  await S.kill();
  S.db.prepare("UPDATE cinema_renders SET status = 'cancelled' WHERE renderId = ?").run(f.renderId);
  S.free('ffmpeg');
  const count = jobs();
  await S.start();
  await quiet();
  await sleep(300);
  assert.equal(jobs(), count);
  assert.equal(f.row().shotJobIds[1], null);
});
