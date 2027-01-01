// The API is ended in the middle, without a word. What it was doing is done by the next one, once, and nothing
// that was done already is done again.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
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
  const films = () => fs.readdirSync(path.join(S.home, 'data', 'combined-videos'));
  const half = await S.until('half of it is there', () => films().find((n) => n.endsWith('.mp4')));
  assert.match(half, /^\.half-/, 'and not under the name of the film');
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

test('after three attempts its visitor is told in plain words, it is not begun a fourth time, and one press starts it anew', async () => {
  S.hold('ffmpeg');
  const film = await S.join();
  for (let n = 1; n <= 3; n += 1) {
    await S.until(`attempt ${n}`, () => lines()[0]?.attempt === n && S.programs() > 0);
    await S.kill();
    await S.start();
  }
  const row = await S.until('told', () => { const r = one('SELECT * FROM combined_videos ORDER BY id DESC'); return r.status === 'failed' && r; });
  assert.match(row.error, /restarted several times.*send it again/);
  assert.equal(S.programs(), 0);
  await quiet();

  S.free('ffmpeg');
  const press = () => S.call('POST', `/combine/${film}/again`);
  const [a, b] = await Promise.all([press(), press()]);
  assert.deepEqual([a.http, b.http].sort(), [200, 409], JSON.stringify([a, b]));
  await S.until('made', () => one('SELECT * FROM combined_videos WHERE id = ?', row.id).status === 'completed');
  assert.equal(one('SELECT * FROM combined_videos WHERE id = ?', row.id).error, null);
  assert.match((await press()).message, /ready already/);
  assert.equal((await S.call('POST', '/combine/nothing/again')).http, 404);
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

test('a film whose video is gone says which one to add again', async () => {
  S.hold('ffmpeg');
  const film = await S.join(), row = () => one('SELECT * FROM combined_videos ORDER BY id DESC');
  await S.until('joining', () => S.programs() > 0);
  await S.kill();
  S.db.prepare("UPDATE combined_videos SET status = 'failed', error = 'x' WHERE id = ?").run(row().id);
  fs.rmSync(JSON.parse(row().sources)[0].url);
  S.free('ffmpeg');
  await S.start();
  const r = await S.call('POST', `/combine/${film}/again`);
  assert.deepEqual([r.http, r.code], [410, 'GONE']);
  assert.doesNotMatch(r.message, /data[\\/]/);
  assert.equal(row().status, 'failed');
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

test('restyling a picture: once it is painted it is only uploaded again, not painted and paid twice', async () => {
  const painted = S.out('gemini').length;
  S.hold('upload');
  const r = await S.call('POST', '/image-enhance', { imageUrl: 'https://example.com/a.png', prompt: 'make it dark', engine: 'cloud' });
  const { imageId } = r.data, kept = () => fs.readdirSync(path.join(S.home, 'data', 'open-pictures'));
  await S.until('on its way into the store', () => S.out('upload').some((u) => u.id === imageId));
  assert.deepEqual(kept(), [`${imageId}.json`]);
  await again();
  await S.until('made', () => one('SELECT * FROM enhanced_images WHERE imageId = ?', imageId).status === 'completed');
  assert.equal(S.out('gemini').length, painted + 1);
  await quiet();
  assert.deepEqual(kept(), []);
});

test('a picture and a room that are done already, but their line is still there: nothing is asked or sent again', async () => {
  const picture = one("SELECT * FROM enhanced_images WHERE status = 'completed'"), form = new FormData();
  form.append('video', new Blob([Buffer.alloc(4000, 3)], { type: 'video/mp4' }), 'my room.mp4');
  const { data: { jobId } } = await S.call('POST', '/room/analyze', form), room = () => one('SELECT * FROM room_jobs WHERE jobId = ?', jobId);
  await S.until('seen', () => room().status === 'analyzed');
  await quiet();
  const was = room(), out = S.out().length, file = path.join(S.home, 'data', 'room-uploads', 'room_0123456789ab.mp4');
  await S.kill();
  const add = S.db.prepare("INSERT INTO open_work VALUES (?, ?, ?, 1, ?)");
  add.run('picture', picture.imageId, null, Date.now());
  add.run('room', jobId, JSON.stringify({ file, originalName: 'my room.mp4' }), Date.now());
  fs.writeFileSync(file, 'its upload, which the last process did not get to remove');
  await S.start();
  await quiet();
  assert.equal(S.out().length, out);
  assert.deepEqual([one('SELECT * FROM enhanced_images WHERE imageId = ?', picture.imageId), room()], [picture, was]);
  await S.until('its upload is gone', () => !fs.existsSync(file));
});

test('the half of an upload does not stay on the disk for ever, and nothing that belongs to somebody goes with it', async () => {
  const data = (...p) => path.join(S.home, 'data', ...p), tmp = (...p) => path.join(S.home, 'tmp', ...p), uploads = data('combine-uploads'), half = (n) => `.half-${String(n).repeat(16)}`;
  const age = (at, minutes) => { const t = new Date(Date.now() - minutes * 60_000); fs.utimesSync(at, t, t); };
  const put = (at, minutes, text = 'some bytes') => { fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, text); age(at, minutes); return at; };
  let go = true;
  const head = '--x\r\nContent-Disposition: form-data; name="file"; filename="clip.mp4"\r\nContent-Type: video/mp4\r\n\r\n';
  const body = new ReadableStream({ start(c) { c.enqueue(Buffer.from(head)); }, async pull(c) { if (!go) { c.close(); return; } c.enqueue(Buffer.alloc(20_000, 1)); await sleep(50); } });
  const sent = fetch(`${S.base}/combine/upload`, { method: 'POST', body, duplex: 'half', headers: { 'content-type': 'multipart/form-data; boundary=x' } }).catch(() => 'cut');
  const mine = path.join(uploads, await S.until('half of it', () => fs.readdirSync(uploads).find((f) => f.startsWith('.half-'))));
  await S.kill();
  go = false;
  assert.equal(await sent, 'cut');

  const goes = [mine, put(data('edit-library', `${half('a')}.mp4`), 20), put(data('yt-downloads', half('b')), 20), put(tmp('edit_0123456789ab', 'clip-0.mp4'), 400), put(tmp('cinema-frame-a1B2c3', 'last.png'), 400), put(tmp('words-a1B2c3', 'sent'), 400)];
  const stays = [
    put(data('combined-videos', `${half('c')}.mp4`), 1),                     // written to a minute ago, maybe by an ffmpeg that is still there
    put(data('combine-uploads', '11111111-2222-3333-4444-555555555555.tmp'), 9000),      // the whole film of a visitor whose file was called clip.tmp
    put(data('yt-downloads', '7-How to edit.part.mp4'), 9000), put(data('yt-downloads', '8-notes.0a1b2c3d.tmp'), 9000),      // titles of videos
    put(data('edit-library', '.half-of-something.mp4'), 9000), put(data('another-folder', half('d')), 9000),
    put(tmp('edit_0123456789ac', 'clip-0.mp4'), 100), put(tmp('edit_of_somebody', 'clip-0.mp4'), 9000), put(tmp('room_0123456789ab'), 9000),
    put(tmp('sid-combine-77', 'src-0.mp4'), 1),
  ];
  age(mine, 20);
  for (const d of ['edit_0123456789ab', 'cinema-frame-a1B2c3', 'words-a1B2c3', 'edit_0123456789ac', 'edit_of_somebody', 'sid-combine-77']) age(tmp(d), 9000);      // the time of a folder says nothing about its files
  // Links to somewhere else, one with the name of a half, one with that of a folder, one inside a folder that goes.
  const far = put(path.join(S.home, 'elsewhere', 'film.mp4'), 9000), folder = path.dirname(far);
  fs.symlinkSync(folder, data('room-uploads', half('e')), 'junction'); fs.symlinkSync(folder, tmp('room_0123456789ac'), 'junction'); fs.symlinkSync(folder, tmp('edit_0123456789ab', 'link'), 'junction');
  fs.lutimesSync?.(tmp('edit_0123456789ab', 'link'), new Date(1e12), new Date(1e12)); age(tmp('edit_0123456789ab'), 9000);

  const from = S.logs['sid-be'].length;
  await S.start();
  await S.until('all that is left over', () => goes.every((f) => !fs.existsSync(f)));
  await sleep(300);
  assert.deepEqual(stays.filter((f) => !fs.existsSync(f)), []);
  assert.deepEqual([fs.readFileSync(far, 'utf8'), fs.existsSync(data('room-uploads', half('e'))), fs.existsSync(tmp('room_0123456789ac')), fs.existsSync(tmp('edit_0123456789ab'))], ['some bytes', true, true, false]);
  const said = S.logs['sid-be'].slice(from);
  for (const line of [/Removed from data\/combine-uploads .*: 1, [\d.]+ [kM]B/, /Removed from data\/edit-library .*: 1, 1 kB/, /Removed from the folder for work in between .*: 3, /]) assert.match(said, line);
  for (const f of [data('room-uploads', half('e')), tmp('room_0123456789ac')]) fs.rmSync(f, { recursive: true });
  for (const f of stays) fs.rmSync(f);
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
  assert.ok(fs.readdirSync(path.dirname(row(waits).filePath)).filter((f) => f.startsWith('.half-')).length <= 1, 'the one of the process that was killed goes later (leftovers.js)');
  await quiet();
});

test('a download that is deleted while it runs ends, and whoever has the number in its row lives on', async () => {
  S.hold('cobalt');
  const headers = { 'x-client-key': 'd'.repeat(32) }, stranger = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 120_000)'], { stdio: 'ignore' });
  // What others left behind may lie there. Noted before the order: its own half can be there before the answer is.
  const folder = path.join(S.home, 'data', 'yt-downloads'), halves = () => fs.readdirSync(folder).filter((f) => f.startsWith('.half-')), old = new Set(halves()), mine = () => halves().filter((f) => !old.has(f));
  let over = null;
  stranger.once('exit', (code, signal) => { over = signal ?? code; });
  try {
    const r = await S.call('POST', '/yt-dl', { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', format: 'mp3', quality: '192', worker: 'cobalt' }, { headers });
    const id = r.data.jobId;
    await S.until('half of it', () => one('SELECT progress FROM yt_jobs WHERE id = ?', id).progress >= 50);
    await S.until('its half', () => mine().length === 1);
    S.db.prepare('UPDATE yt_jobs SET pid = ? WHERE id = ?').run(stranger.pid, id);       // as in rows from the time when the server ran yt-dlp itself
    assert.equal((await S.call('DELETE', `/yt-dl/${id}`, undefined, { headers })).http, 200);
    await sleep(300);
    assert.equal(over, null, 'the stranger lives');
    await quiet();
    await S.until('its half is gone', () => mine().length === 0);
    S.free('cobalt');
    await sleep(500);
    assert.ok(!fs.readdirSync(folder).some((f) => f.startsWith(`${id}-`)), 'no file without a row');
  } finally { stranger.kill('SIGKILL'); }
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
