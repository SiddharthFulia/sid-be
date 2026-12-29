// Deploys, crashes and clicks in the middle of things.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startStack, kill, quit, sleep, errorOf } from './stack.mjs';
import { clip, drawing, project, videoSource } from './local.mjs';
import { video, photo, probe, framesOf } from './clips.mjs';
import { compare } from './reference.mjs';
import { compile } from '../../services/editor/spec.js';

let S; let dir; let file; let png;
const DAY = 86_400_000;
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-clips-'));
  file = video(path.join(dir, 'clip.mp4'), { w: 320, h: 180, seconds: 6 }); png = fs.readFileSync(photo(path.join(dir, 't.png'), { w: 200, h: 60 }));
  S = await startStack();
});
after(async () => { await S?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

// Eight pieces of 48 frames that take a while each
const slow = (id) => project([[clip(id, { out: 6, reverse: true, color: { blur: 0.3, grain: 0.3, vignette: 0.4 }, look: 'warm' }), clip(id, { start: 6, out: 6, reverse: true, color: { blur: 0.3, grain: 0.3 } })]]);
const pieces = (id) => { try { return fs.readdirSync(path.join(S.folder('renders', id), 'work')).filter((n) => /^piece-/.test(n)); } catch { return []; } };
const begin = async (me, doc, body = { height: 1080 }) => { const p = await me.save(doc); const r = await me.call('POST', `/projects/${p.id}/renders`, body); assert.equal(r.http, 202, r.message); return { p, id: r.data.id }; };
const whole = async (r, id) => {
  assert.equal(r.status, 'done', r.error); const out = path.join(dir, `${r.id}.mp4`); fs.writeFileSync(out, Buffer.from(await (await fetch(S.root + r.url)).arrayBuffer()));
  const v = probe(out).streams.find((s) => s.codec_type === 'video'); assert.equal(v.nb_read_frames, '360'); assert.ok(Math.abs(v.duration - 12) < 0.05);
  // The frames around the cut are the right ones: the first clip is without grain only in brightness order, so look at the frame counter in blue
  const plain = project([[clip(id, { out: 6, reverse: true }), clip(id, { start: 6, out: 6, reverse: true })]]); const tl = compile(plain, { [id]: { kind: 'video', width: 320, height: 180, durationSec: 6, hasAudio: true } });
  const got = framesOf(out, [180, 227, 228, 359]); for (const n of [180, 227, 228, 359]) assert.ok(compare(tl, n, got[n], 1920, 1080, { [id]: videoSource(30, 6) }, { step: 61 }).mean < 12, `frame ${n}`);
};

test('a deploy in the middle of an export: it goes on with the next piece', async () => {
  const me = S.person(); const m = (await me.upload(file)).data; const { id } = await begin(me, slow(m.id));
  await S.until('two pieces', () => pieces(id).length >= 2);
  const stopping = Date.now(); await quit(S.worker); assert.ok(Date.now() - stopping < 6000, 'gone before PM2 loses patience');
  const job = S.db.prepare('SELECT * FROM editor_jobs WHERE refId = ?').get(id); assert.deepEqual([job.status, job.attempt, job.owner], ['queued', 0, null]); assert.equal(S.row('renders', id).status, 'queued');
  const work = path.join(S.folder('renders', id), 'work'); const kept = pieces(id).map((n) => [n, fs.statSync(path.join(work, n)).mtimeMs]);
  assert.equal((await me.call('GET', '/limits')).data.workerOnline, false);
  await S.startWorker(); await S.until('more pieces', () => pieces(id).length > kept.length);
  for (const [n, at] of kept) assert.equal(fs.statSync(path.join(work, n)).mtimeMs, at, `${n} was not made twice`);
  const r = await me.finished(id); await whole(r, m.id);
  assert.ok(!fs.existsSync(work)); assert.deepEqual([S.row('renders', id).doc, S.row('renders', id).ipHash], [null, null]);
});

test('worker and API killed in the middle: the next worker takes over', async () => {
  const me = S.person(); const m = (await me.upload(file)).data; const { id } = await begin(me, slow(m.id));
  await S.until('a piece', () => pieces(id).length >= 1); await Promise.all([kill(S.worker), kill(S.api)]);
  await S.startApi(); await S.startWorker(); assert.equal((await me.call('GET', `/renders/${id}`)).data.status, 'running');
  await sleep(500); assert.equal(S.db.prepare('SELECT attempt FROM editor_jobs WHERE refId = ?').get(id).attempt, 1, 'the lease still holds');
  S.db.prepare('UPDATE editor_jobs SET leaseUntil = 0 WHERE refId = ?').run(id);      // half a minute later
  await whole(await me.finished(id), m.id);
});

test('a file being prepared survives a restart', async () => {
  const me = S.person(); await quit(S.worker); const buf = fs.readFileSync(file); const { id } = (await me.begin(buf)).data.media;
  for (let i = 0; i * 65536 < buf.length; i += 1) await me.chunk(id, buf, i);
  assert.equal((await me.call('POST', `/media/${id}/complete`)).data.status, 'processing');
  // Even if the server stopped before it wrote the job down or gave the file its name
  S.db.prepare('DELETE FROM editor_jobs').run(); fs.renameSync(path.join(S.folder('media', id), 'source.mp4'), path.join(S.folder('media', id), 'upload.part')); S.db.prepare('UPDATE editor_media SET updatedAt = 1 WHERE mediaId = ?').run(id);
  await S.startWorker(); assert.equal((await me.settled(id)).data.status, 'ready');
});

test('a big upload waits for the small ones', async () => {
  const me = S.person(); await quit(S.worker); const ids = [];
  for (const buf of [fs.readFileSync(file), png]) { const { id } = (await me.begin(buf)).data.media; ids.push(id); for (let i = 0; i * 65536 < buf.length; i += 1) await me.chunk(id, buf, i); assert.equal((await me.call('POST', `/media/${id}/complete`)).data.status, 'processing'); }
  S.db.prepare('UPDATE editor_media SET bytes = 200000000 WHERE mediaId = ?').run(ids[0]);
  await S.startWorker(); for (const id of ids) assert.equal((await me.settled(id)).data.status, 'ready');
  assert.ok(S.row('media', ids[1]).updatedAt < S.row('media', ids[0]).updatedAt, 'the picture came later but was ready first');
});

test('stop and delete, waiting and running', async () => {
  const me = S.person(); const m = (await me.upload(file)).data; const a = await begin(me, slow(m.id)); const b = await begin(me, slow(m.id));
  await S.until('running', () => pieces(a.id).length >= 1);
  assert.equal((await me.call('GET', `/renders/${b.id}`)).data.position, 2);
  const waiting = await me.call('POST', `/renders/${b.id}/stop`); assert.equal(waiting.data.status, 'stopped'); assert.ok(!fs.existsSync(S.folder('renders', b.id)));
  await me.call('POST', `/renders/${a.id}/stop`); const r = await me.finished(a.id, 8000); assert.equal(r.status, 'stopped'); assert.equal(r.url, null); await S.until('clean', () => !fs.existsSync(S.folder('renders', a.id)));
  assert.equal(S.db.prepare('SELECT COUNT(*) AS n FROM editor_jobs').get().n, 0);
  // The project goes while its export runs, with everything in it
  const c = await begin(me, slow(m.id)); await S.until('running', () => pieces(c.id).length >= 1); assert.equal((await me.call('DELETE', `/projects/${c.p.id}`)).http, 200);
  await S.until('clean', () => !fs.existsSync(S.folder('renders', c.id))); await sleep(1500); assert.ok(!fs.existsSync(S.folder('renders', c.id)) && !S.row('renders', c.id));
  // The worker is free again
  const n = (await me.upload(file)).data; const d = await begin(me, project([[clip(n.id, { out: 0.3 })]]), { height: 480 }); assert.equal((await me.finished(d.id)).status, 'done');
});

test('two exports, from one workspace and from two, one after the other', async () => {
  const [me, other] = [S.person(), S.person()]; const [m, n] = [(await me.upload(file)).data, (await other.upload(file)).data]; const doc = (id) => project([[clip(id, { out: 6, color: { blur: 0.2 } })]]);
  const p = await me.save(doc(m.id)); const both = await Promise.all([1, 2].map(() => me.call('POST', `/projects/${p.id}/renders`, { height: 480 }))); const third = await begin(other, doc(n.id), { height: 480 });
  let most = 0; const ids = [...both.map((r) => r.data.id), third.id]; const list = ids.map(() => '?').join(',');
  await S.until('all three', () => { const rows = S.db.prepare(`SELECT status FROM editor_renders WHERE renderId IN (${list})`).all(...ids).map((r) => r.status); most = Math.max(most, rows.filter((s) => s === 'running').length); return rows.every((s) => s === 'done'); }, 60_000);
  assert.equal(most, 1);
  // A new upload doesn't wait for an export
  const busy = await begin(me, slow(m.id)); await S.until('running', () => pieces(busy.id).length >= 1); assert.equal((await other.upload(png)).data.status, 'ready'); assert.equal((await me.call('GET', `/renders/${busy.id}`)).data.status, 'running'); await me.call('DELETE', `/renders/${busy.id}`);
});

test('an export shows the project as it was when it was asked for', async () => {
  const me = S.person(); const m = (await me.upload(file)).data; await quit(S.worker);
  const p = await me.save(project([[clip(m.id, { out: 1 })], [drawing('t')]])); const put = (b) => me.call('PUT', `/projects/${p.id}/overlays/t`, b, { 'content-type': 'image/png' }); await put(png);
  const r = await me.call('POST', `/projects/${p.id}/renders`, { height: 480 }); await me.call('PUT', `/projects/${p.id}`, { rev: 1, doc: project([[clip(m.id, { out: 5 })]]) });
  await put(fs.readFileSync(photo(path.join(dir, 'other.png'), { w: 50, h: 50 })));
  const gone = await begin(me, project([[clip(m.id, { out: 1 })]]), { height: 480 }); const again = await me.call('POST', `/projects/${p.id}/renders`, {}); assert.deepEqual(errorOf(again), [429, 'TOO_MANY_RENDERS']);
  await S.startWorker(); assert.equal((await me.finished(r.data.id)).durationSec, 1); assert.equal((await me.finished(gone.id)).status, 'done');
  // A file deleted while the export waits: a plain message
  await quit(S.worker); const lost = await begin(me, project([[clip(m.id, { out: 1 })]]), { height: 480 }); await me.call('DELETE', `/media/${m.id}?force=1`); await S.startWorker();
  const f = await me.finished(lost.id); assert.equal(f.status, 'failed'); assert.match(f.error, /was deleted/);
});

test('work that keeps failing ends with a message', async () => {
  const me = S.person(); const m = (await me.upload(file)).data; const { id } = await begin(me, slow(m.id)); await S.until('running', () => pieces(id).length >= 1); await kill(S.worker);
  S.db.prepare('UPDATE editor_jobs SET attempt = 3, leaseUntil = 0 WHERE refId = ?').run(id); await S.startWorker();
  const r = await me.finished(id); assert.equal(r.status, 'failed'); assert.match(r.error, /try again/); assert.equal(S.db.prepare('SELECT COUNT(*) AS n FROM editor_jobs').get().n, 0); await S.until('files gone', () => !fs.existsSync(S.folder('renders', id)));
});

test('the hourly clean-up', async () => {
  const me = S.person(); const buf = fs.readFileSync(file); const now = Date.now();
  const half = (await me.begin(buf)).data.media.id; await me.chunk(half, buf, 0); const fresh = (await me.begin(buf, { name: 'fresh' })).data.media.id;
  const [used, unused] = [(await me.upload(file)).data.id, (await me.upload(png)).data.id]; const { p, id } = await begin(me, project([[clip(used, { out: 0.3 })]]), { height: 480 }); await me.finished(id);
  await me.call('PUT', `/projects/${p.id}/overlays/nobody`, png, { 'content-type': 'image/png' });
  const old = await me.save(project([[]]), 'old'); const orphan = S.folder('renders', 'e'.repeat(24)); fs.mkdirSync(orphan, { recursive: true }); fs.utimesSync(orphan, 1, 1);
  const age = (table, key, value, column, days) => S.db.prepare(`UPDATE editor_${table} SET ${column} = ? WHERE ${key} = ?`).run(now - days * DAY, value);
  age('media', 'mediaId', half, 'updatedAt', 1.1); age('media', 'mediaId', unused, 'updatedAt', 31); age('media', 'mediaId', used, 'updatedAt', 31); age('renders', 'renderId', id, 'finishedAt', 7.1); age('projects', 'projectId', old.id, 'touchedAt', 31); age('overlays', 'key', 'nobody', 'createdAt', 2);

  // The real sweep, in a process next to the server
  const { spawnSync } = await import('node:child_process'); const sweep = new URL('../../services/editor/sweep.js', import.meta.url).href;
  const run = () => { const r = spawnSync(process.execPath, ['--input-type=module', '-e', `const { sweep } = await import(${JSON.stringify(sweep)}); console.log('DONE ' + JSON.stringify(await sweep()));`], { cwd: S.cwd, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return JSON.parse(/DONE (.*)/.exec(r.stdout)[1]); };
  assert.deepEqual(run(), { uploads: 1, media: 1, renders: 1, projects: 1, overlays: 1, folders: 1, repaired: 0 });
  assert.deepEqual([half, unused, fresh, used].map((x) => !!S.row('media', x)), [false, false, true, true]); assert.ok(!S.row('renders', id) && !S.row('projects', old.id) && S.row('projects', p.id)); assert.ok(!fs.existsSync(orphan) && !fs.existsSync(S.folder('media', half)));
  assert.ok(Object.values(run()).every((n) => n === 0));
  // Opening a project counts as using it
  age('projects', 'projectId', p.id, 'touchedAt', 29); await me.call('GET', `/projects/${p.id}`); assert.ok(S.row('projects', p.id).touchedAt >= now);
});
