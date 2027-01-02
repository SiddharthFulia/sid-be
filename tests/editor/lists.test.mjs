// A full workspace has hundreds of files, and each comes with links that have to be signed. Nobody else waits for that.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { db } = await import('../../services/editor/schema.js');
const { inTurns } = await import('../../services/editor/links.js');
const { listMedia, mediaShape } = await import('../../services/editor/media.js');
const { allRenders, renderShape } = await import('../../services/editor/renders.js');
const { openProject } = await import('../../services/editor/projects.js');

const ME = 'a'.repeat(40), FILES = 300, EXPORTS = 200, id = (n) => String(n).padStart(24, '0'), at = Date.now();
db.transaction(() => {
  const file = db.prepare(`INSERT INTO editor_media (mediaId, workspaceId, name, kind, status, bytes, chunkBytes, format, hasAudio, info, createdAt, updatedAt) VALUES (?, ?, 'a.mp4', 'video', 'ready', 9, 9, 'mp4', 1, '{"strip":{"n":1}}', ?, ?)`);
  for (let i = 0; i < FILES; i++) file.run(id(i), ME, at - i, at);
  db.prepare(`INSERT INTO editor_projects (projectId, workspaceId, title, rev, doc, width, height, posterMediaId, createdAt, updatedAt, touchedAt) VALUES (?, ?, 'One', 1, '{}', 9, 9, ?, ?, ?, ?)`).run(id(1), ME, id(0), at, at, at);
  for (let i = 0; i < FILES; i++) db.prepare('INSERT INTO editor_project_media (projectId, mediaId) VALUES (?, ?)').run(id(1), id(i));
  const made = db.prepare(`INSERT INTO editor_renders (renderId, workspaceId, projectId, status, title, format, height, quality, fromSec, toSec, createdAt, finishedAt) VALUES (?, ?, ?, 'done', 'One', 'mp4', 9, 'good', 0, 1, ?, ?)`);
  for (let i = 0; i < EXPORTS; i++) made.run(id(i), ME, id(1), at - i, at);
})();

/** What came out, and how often somebody else had a turn meanwhile. */
async function beside(what) {
  let turns = 0, over = false;
  const next = () => { if (!over) { turns++; setImmediate(next); } };
  setImmediate(next);
  const value = await what(); over = true;
  return { value, turns };
}

test('after 5 ms the others have a turn, and the order stays', async () => {
  const slow = (n) => { const until = performance.now() + 3; while (performance.now() < until); return n * 2; };
  const { value, turns } = await beside(() => inTurns([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], slow));
  assert.deepEqual(value, [2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
  assert.ok(turns >= 3, `${turns} turns`);
  await assert.rejects(inTurns([1], () => { throw new Error('no'); }), { message: 'no' });
  assert.deepEqual(await inTurns([], slow), []);
});

test('files, exports and a project: the same as before, and others are answered meanwhile', async () => {
  const files = await beside(() => listMedia(ME)), exports = await beside(() => allRenders(ME)), project = await beside(() => openProject(ME, id(1)));
  const rows = db.prepare('SELECT * FROM editor_media WHERE workspaceId = ? ORDER BY createdAt DESC').all(ME), done = db.prepare('SELECT * FROM editor_renders WHERE workspaceId = ? ORDER BY createdAt DESC').all(ME);
  assert.deepEqual([files.value.length, files.value[0].id, Object.values(files.value[0].urls).filter(Boolean).length], [FILES, id(0), 5]);
  assert.equal(JSON.stringify(files.value) === JSON.stringify(rows.map(mediaShape)), true);
  assert.equal(JSON.stringify(exports.value.map(({ projectTitle, posterUrl, ...r }) => r)) === JSON.stringify(done.map(renderShape)), true);
  assert.deepEqual([exports.value[0].projectTitle, exports.value[0].posterUrl.startsWith(`/api/editor/files/m/${id(0)}/poster?t=`)], ['One', true]);
  assert.equal(JSON.stringify(project.value.media) === JSON.stringify(rows.reverse().map(mediaShape)), true);
  assert.deepEqual(Object.keys(project.value), ['id', 'title', 'rev', 'doc', 'createdAt', 'updatedAt', 'media', 'overlays', 'renders']);
  for (const [name, { turns }] of Object.entries({ files, exports, project })) assert.ok(turns > 0, `${name}: nobody had a turn`);
});
