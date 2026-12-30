// The editor's store is over its limit for uploads: no new files, and nothing
// that is there suffers from it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { startStack, CHUNK } from './stack.mjs';
import { clip, project } from './local.mjs';
import { photo } from './clips.mjs';

const MB = 1024 ** 2; const settings = { EDITOR_UPLOADS_TOTAL_MB: '8' };
let S; let dir; let png; let large;
before(async () => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-clips-')); png = fs.readFileSync(photo(path.join(dir, 'p.png'), { w: 64, h: 64 })); large = fs.readFileSync(photo(path.join(dir, 'l.png'), { w: 300, h: 300, draw: () => [Math.random(), Math.random(), Math.random()] })); S = await startStack(settings); });
after(async () => { await S?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('a store over the limit takes no new files, and loses none', async () => {
  const me = S.person(); const m = (await me.upload(png)).data; const p = await me.save(project([[clip(m.id, { out: 0.2 })]]));
  const half = (await me.begin(large)).data.media; await me.chunk(half.id, large, 0);
  // Somebody else's 12 MB from the time before the limit
  S.db.prepare("INSERT INTO editor_media (mediaId, workspaceId, name, status, bytes, chunkBytes, createdAt, updatedAt) VALUES (?, 'someone', 'old.mp4', 'ready', ?, 65536, @now, @now)").run('a'.repeat(24), 12 * MB, { now: Date.now() });
  const old = S.folder('media', 'a'.repeat(24)); fs.mkdirSync(old, { recursive: true }); fs.writeFileSync(path.join(old, 'source.mp4'), 'x');

  const no = await S.person().begin(png); assert.deepEqual([no.http, no.code, no.message], [507, 'DISK_FULL', 'The editor is full right now, so it takes no new files. Your projects and finished videos are all still here.']);
  assert.equal((await me.call('GET', '/limits')).data.roomBytes, 0);

  // Everything else goes on: the upload that had begun, the project, its drawings, a copy, an export
  for (let i = 1; i < large.length / CHUNK; i += 1) assert.equal((await me.chunk(half.id, large, i)).http, 200);
  await me.call('POST', `/media/${half.id}/complete`); assert.equal((await me.settled(half.id)).data.status, 'ready');
  const open = await me.call('GET', `/projects/${p.id}`); assert.equal(open.http, 200);
  assert.equal((await me.call('PUT', `/projects/${p.id}`, { rev: open.data.rev, title: 'Still mine' })).http, 200);
  assert.equal((await me.call('PUT', `/projects/${p.id}/overlays/t`, png, { 'content-type': 'image/png' })).http, 200);
  assert.equal((await me.call('POST', `/projects/${p.id}/duplicate`)).http, 201);
  const r = await me.call('POST', `/projects/${p.id}/renders`, { height: 480, quality: 'small' }); assert.equal(r.http, 202); assert.equal((await me.finished(r.data.id)).status, 'done');

  const swept = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `import { sweep } from ${JSON.stringify(new URL('../../services/editor/sweep.js', import.meta.url).href)}; console.log('\\n' + JSON.stringify(await sweep()));`], { cwd: S.cwd, env: { ...process.env, ...settings, DOTENV_CONFIG_PATH: path.join(S.cwd, 'none.env') } }).toString().trim().split('\n').pop());
  assert.deepEqual(swept, { uploads: 0, media: 0, renders: 0, projects: 0, overlays: 0, folders: 0, repaired: 0 }); assert.ok(fs.existsSync(path.join(old, 'source.mp4')));
});
