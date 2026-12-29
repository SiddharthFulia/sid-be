import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startStack, errorOf } from './stack.mjs';
import { clip, drawing, project } from './local.mjs';
import { video, photo } from './clips.mjs';

let S; let dir; let file; let png;
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-clips-'));
  file = video(path.join(dir, 'clip.mp4'), { w: 160, h: 90, seconds: 1 });
  png = fs.readFileSync(photo(path.join(dir, 'text.png'), { w: 200, h: 60, alpha: (u) => u }));
  S = await startStack();
});
after(async () => { await S?.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const asPng = { 'content-type': 'image/png' };

test('make, open, save, rename, copy, list, delete', async () => {
  const me = S.person(); const m = (await me.upload(file)).data;
  const doc = project([[clip(m.id)], [drawing('hello', { link: 'kept', userKeys: { a: 1 } })]], { ui: { zoom: 3 }, bin: [m.id] });
  const p = await me.save(doc, '  A   title\u202e with\nodd things ');
  assert.equal(p.title, 'A title with odd things'); assert.equal(p.rev, 1); assert.deepEqual(p.doc, JSON.parse(JSON.stringify(doc)));
  assert.equal((await me.call('PUT', `/projects/${p.id}/overlays/hello`, png, asPng)).data.width, 200);
  const saved = await me.call('PUT', `/projects/${p.id}`, { rev: 1, doc: { ...doc, fps: 25 } }); assert.deepEqual([saved.http, saved.data.rev], [200, 2]);
  assert.equal((await me.call('PUT', `/projects/${p.id}`, { rev: 2, title: 'Renamed' })).data.rev, 3);
  const open = (await me.call('GET', `/projects/${p.id}`)).data;
  assert.deepEqual([open.title, open.rev, open.doc.fps, open.doc.ui.zoom, open.media.map((x) => x.id), open.overlays.map((o) => [o.key, o.width, o.height])], ['Renamed', 3, 25, 3, [m.id], [['hello', 200, 60]]]);
  assert.deepEqual(Buffer.from(await (await fetch(S.root + open.overlays[0].url)).arrayBuffer()), png);

  const copy = (await me.call('POST', `/projects/${p.id}/duplicate`)).data; assert.equal(copy.title, 'Renamed (copy)'); assert.notEqual(copy.id, p.id); assert.equal(copy.overlays.length, 1);
  const list = (await me.call('GET', '/projects')).data; assert.deepEqual(new Set(list.map((x) => x.id)), new Set([p.id, copy.id])); assert.ok(list[0].posterUrl && list[0].durationSec === 1);

  // Deleting one keeps the file the other still uses; deleting both takes it along
  assert.equal((await me.call('DELETE', `/projects/${p.id}`)).data.files, 0); assert.ok(!fs.existsSync(S.folder('projects', p.id)));
  const rest = (await me.call('GET', `/projects/${copy.id}`)).data; assert.equal(rest.media.length, 1); assert.equal((await fetch(S.root + rest.media[0].urls.proxy)).status, 200); assert.equal((await fetch(S.root + rest.overlays[0].url)).status, 200);
  assert.equal((await me.call('DELETE', `/projects/${copy.id}`)).data.files, 1); assert.ok(!fs.existsSync(S.folder('media', m.id)));
  assert.equal((await me.call('GET', `/media/${m.id}`)).http, 404);
  assert.equal((await fetch(S.root + open.overlays[0].url)).status, 404);
});

test('saving over a newer version is refused, also when two save at once', async () => {
  const me = S.person(); const p = await me.save(project([[]]));
  assert.equal((await me.call('PUT', `/projects/${p.id}`, { rev: 1, title: 'one' })).http, 200);
  const old = await me.call('PUT', `/projects/${p.id}`, { rev: 1, title: 'two' }); assert.deepEqual([...errorOf(old), old.data.rev, old.data.updatedAt > 0], [409, 'STALE', 2, true]);
  const both = await Promise.all(Array.from({ length: 6 }, (_, i) => me.call('PUT', `/projects/${p.id}`, { rev: 2, title: `racer ${i}` })));
  assert.equal(both.filter((r) => r.http === 200).length, 1); assert.equal(both.filter((r) => r.code === 'STALE').length, 5);
  assert.equal((await me.call('GET', `/projects/${p.id}`)).data.rev, 3);
  for (const rev of [undefined, '3', 1.5, null]) assert.deepEqual(errorOf(await me.call('PUT', `/projects/${p.id}`, { rev, title: 'x' })), [400, 'VALIDATION']);
});

test('a file in use is not deleted by accident', async () => {
  const me = S.person(); const m = (await me.upload(file)).data; const p = await me.save(project([[clip(m.id)]]), 'Holiday');
  const no = await me.call('DELETE', `/media/${m.id}`); assert.deepEqual(errorOf(no), [409, 'IN_USE']); assert.match(no.message, /Holiday/); assert.equal(no.data.projects[0].id, p.id);
  assert.equal((await me.call('DELETE', `/media/${m.id}?force=1`)).http, 200);
  assert.equal((await me.call('GET', `/projects/${p.id}`)).data.media.length, 0);
  assert.deepEqual(errorOf(await me.call('POST', `/projects/${p.id}/renders`, {})), [409, 'MEDIA_MISSING']);
});

test('what makes no sense is not saved', async () => {
  const me = S.person(); const ok = project([[clip('a'.repeat(24))]]);
  const bad = (change) => { const d = structuredClone(ok); change(d); return d; }; const c = (d) => d.tracks[0].clips[0];
  const cases = [[], 'x', 5, {}, bad((d) => { d.width = 1e9; }), bad((d) => { d.fps = 1000; }), bad((d) => { d.background.color = 'red;movie=x'; }), bad((d) => { c(d).speed = 0; }), bad((d) => { c(d).out = '1'; }), bad((d) => { c(d).x = 1e99; }),
    bad((d) => { c(d).look = "none'[a];movie=/etc/passwd"; }), bad((d) => { c(d).blend = 'all_expr'; }), bad((d) => { c(d).mediaId = '../../etc'; }), bad((d) => { c(d).transition = { type: 'constructor', duration: 1 }; }), bad((d) => { c(d).look = '__proto__'; }),
    bad((d) => { c(d).chroma = { on: true, color: '#00ff0' }; }), bad((d) => { c(d).keys = { x: [{ t: 0, v: 'random(1)' }] }; }), bad((d) => { d.tracks = Array.from({ length: 50 }, (_, i) => ({ id: `t${i}`, kind: 'visual', clips: [] })); }), bad((d) => { d.tracks[0].clips = Array.from({ length: 600 }, () => clip('a'.repeat(24))); })];
  for (const doc of cases) { const r = await me.call('POST', '/projects', { title: 'x', doc }); assert.deepEqual(errorOf(r), [400, 'VALIDATION'], JSON.stringify(doc)?.slice(0, 200)); }
  assert.deepEqual(errorOf(await me.call('POST', '/projects', { doc: { ...ok, junk: 'x'.repeat(1.2e6) } })), [413, 'TOO_LARGE']);
  assert.equal((await me.call('POST', '/projects', Buffer.from('{"title":'), { 'content-type': 'application/json' })).http, 400);
  assert.equal((await me.call('GET', '/projects')).data.length, 0);
});

test('drawings are PNG pictures and nothing else', async () => {
  const me = S.person(); const p = await me.save(project([[drawing('t')]])); const put = (key, body, type = asPng) => me.call('PUT', `/projects/${p.id}/overlays/${key}`, body, type);
  for (const body of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><image href="file:///etc/passwd"/></svg>'), Buffer.from('#EXTM3U\n'), fs.readFileSync(file), png.subarray(0, 20), Buffer.concat([png.subarray(0, 8), Buffer.alloc(40)])]) assert.deepEqual(errorOf(await put('t', body)), [415, 'NOT_PNG']);
  assert.deepEqual(errorOf(await put('t', png, { 'content-type': 'image/svg+xml' })), [415, 'NOT_PNG']);
  const huge = Buffer.from(png); huge.writeUInt32BE(100000, 16); huge.writeUInt32BE(100000, 20); assert.deepEqual(errorOf(await put('t', huge)), [415, 'NOT_PNG']);
  assert.deepEqual(errorOf(await put('t', Buffer.concat([png, Buffer.alloc(4.1 * 1024 * 1024)]))), [413, 'TOO_LARGE']);
  for (const key of ['..%2f..%2fx', '%2e%2e', 'a%00b', 'a%20b', 'x'.repeat(65), '%F0%9F%92%A5', 'a.png', '%']) assert.ok([400, 404].includes((await put(key, png)).http), key);
  assert.deepEqual(errorOf(await me.call('POST', `/projects/${p.id}/renders`, {})), [409, 'OVERLAY_MISSING']);
  assert.equal((await put('t', png)).http, 200); assert.equal((await put('t', png)).http, 200);
  assert.equal(fs.readdirSync(S.folder('projects', p.id)).length, 1); assert.match(fs.readdirSync(S.folder('projects', p.id))[0], /^[a-f0-9]{24}\.png$/);
});

test('nobody sees, changes or deletes what belongs to another workspace', async () => {
  const me = S.person(); const stranger = S.person();
  const m = (await me.upload(file)).data; const p = await me.save(project([[clip(m.id)], [drawing('t')]])); await me.call('PUT', `/projects/${p.id}/overlays/t`, png, asPng);
  const r = (await me.call('POST', `/projects/${p.id}/renders`, { height: 480 })).data; await me.finished(r.id);
  const open = (await me.begin(Buffer.alloc(100))).data.media.id;

  const none = 'f'.repeat(24);
  const routes = [
    ['GET', '/media/:m'], ['PUT', '/media/:u/chunks/0', Buffer.alloc(100)], ['POST', '/media/:u/complete'], ['POST', '/media/:m/clean'], ['DELETE', '/media/:m?force=1'],
    ['GET', '/projects/:p'], ['PUT', '/projects/:p', { rev: 1, title: 'mine now' }], ['POST', '/projects/:p/duplicate'], ['PUT', '/projects/:p/overlays/t', png], ['POST', '/projects/:p/renders', {}], ['DELETE', '/projects/:p'],
    ['GET', '/renders/:r'], ['POST', '/renders/:r/stop'], ['DELETE', '/renders/:r'],
  ];
  // A new route with an id has to be added here as well
  const source = fs.readFileSync(new URL('../../routes/editor/index.js', import.meta.url), 'utf8');
  const known = [...source.matchAll(/editor\.(get|post|put|delete)\('([^']*:[^']*)'/g)].filter(([, , url]) => !url.startsWith('/files')).map(([, method, url]) => `${method.toUpperCase()} ${url.replace(/:\w+/g, '*')}`).sort();
  assert.deepEqual(routes.map(([method, url]) => `${method} ${url.split('?')[0].replace(/:\w+|\/0$|\/t$/g, (x) => (x[0] === '/' ? '/*' : '*'))}`).sort(), known);

  const fill = (url, ids) => url.replace(/:([mupr])\b/, (_, k) => ids[k]);
  for (const [method, url, body] of routes) {
    const type = Buffer.isBuffer(body) ? { 'content-type': url.includes('overlays') ? 'image/png' : 'application/octet-stream' } : {};
    const theirs = await stranger.call(method, fill(url, { m: m.id, u: open, p: p.id, r: r.id }), body, type);
    const missing = await stranger.call(method, fill(url, { m: none, u: none, p: none, r: none }), body, type);
    assert.equal(theirs.http, 404, `${method} ${url}`);
    assert.deepEqual([theirs.http, theirs.code, theirs.message, theirs.data], [missing.http, missing.code, missing.message, missing.data], `${method} ${url} tells them apart`);
    for (const id of ['..', '%2e%2e%2f%2e%2e', '../../x', `${m.id}%00`, `${m.id}%2f..`, "' OR 1=1 --", '%'].map((x) => x.replace(/ /g, '%20'))) assert.ok([400, 404].includes((await stranger.call(method, fill(url, { m: id, u: id, p: id, r: id }), body, type)).http), `${method} ${url} with ${id}`);
  }
  for (const list of ['/media', '/projects', '/renders']) assert.deepEqual((await stranger.call('GET', list)).data, []);

  // A project of a stranger that names my file gets nothing from it
  const thief = await stranger.save(project([[clip(m.id)]], { bin: [m.id] })); assert.deepEqual(thief.media, []); assert.ok(!JSON.stringify(thief).includes('/files/'));
  assert.deepEqual(errorOf(await stranger.call('POST', `/projects/${thief.id}/renders`, {})), [409, 'MEDIA_MISSING']);

  // Everything of mine is still there, and a key is needed at all
  const mine = (await me.call('GET', `/projects/${p.id}`)).data; assert.deepEqual([mine.rev, mine.media.length, mine.overlays.length, mine.renders[0].status], [1, 1, 1, 'done']);
  const all = (await me.call('GET', '/renders')).data; assert.deepEqual([all.length, all[0].id, all[0].projectTitle, !!all[0].posterUrl], [1, r.id, 'Test', true]);
  for (const key of ['', 'short', `${'x'.repeat(40)}!`]) assert.deepEqual(errorOf(await S.person({ key }).call('GET', '/projects')), [400, 'WORKSPACE_KEY']);
  // The key itself is stored nowhere
  for (const { name } of S.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'editor%'").all()) assert.ok(!JSON.stringify(S.db.prepare(`SELECT * FROM ${name}`).all()).includes(me.key));
});

test('the name of a download is safe everywhere', async () => {
  const me = S.person(); const m = (await me.upload(file)).data;
  for (const [title, want] of [['../../a/b:c*?"<>|.exe', /^attachment; filename="a b c .exe.mp4"; /], ['x"\r\nSet-Cookie: a=b', /^attachment; filename="x Set-Cookie a b.mp4"; /], ['\u0939\u093f\u0928\u094d\u0926\u0940 \u{1F4A5}', /^attachment; filename="video\.mp4"; filename\*=UTF-8''%E0/], ['...', /filename="(Untitled project|video)\.mp4"/]]) {
    const p = await me.save(project([[clip(m.id, { out: 0.2 })]]), title); const r = await me.finished((await me.call('POST', `/projects/${p.id}/renders`, { height: 480, quality: 'small' })).data.id); assert.equal(r.status, 'done', r.error);
    const got = await fetch(`${S.root}${r.url}&download=1`); assert.equal(got.status, 200); assert.match(got.headers.get('content-disposition'), want); assert.equal(got.headers.get('content-type'), 'video/mp4'); assert.equal(got.headers.get('set-cookie'), null);
    const { data } = await me.call('DELETE', `/projects/${p.id}`); assert.equal(data.renders, 1); assert.equal((await fetch(S.root + r.url)).status, 404);
    if (!(await me.call('GET', `/media/${m.id}`)).data) Object.assign(m, (await me.upload(file)).data);
  }
});
