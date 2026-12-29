// The media and render code without HTTP: files go in, exports come out, all in
// a folder of its own. Used by the tests that look at pixels and sound.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chart } from './reference.mjs';

export async function startLocal() {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-test-'));
  const back = process.cwd();
  process.chdir(cwd);
  process.env.DOTENV_CONFIG_PATH = path.join(cwd, 'none.env');
  const load = (name) => import(`../../services/editor/${name}.js`);
  const [spec, { db }, storage, sniff, media, renders, prepare, render] = await Promise.all(['spec', 'schema', 'storage', 'sniff', 'media', 'renders', 'prepare', 'render'].map(load));
  const options = { check() {}, progress() {}, timeoutMs: 120_000 };

  const local = { cwd, spec, db, options, storage, media, renders, prepare, renderProject: render.renderProject };
  local.file = (name) => path.join(cwd, name);
  /** Brings a file in the way an upload does and gets it ready. */
  local.add = async (file) => {
    const id = storage.newId(); const now = Date.now();
    storage.makeDir(storage.mediaDir(id));
    const fd = fs.openSync(file, 'r'); const head = Buffer.alloc(8192); const n = fs.readSync(fd, head, 0, 8192, 0); fs.closeSync(fd);
    db.prepare("INSERT INTO editor_media (mediaId, workspaceId, name, status, bytes, chunkBytes, format, createdAt, updatedAt) VALUES (?, 'w', ?, 'processing', ?, 1, ?, ?, ?)").run(id, path.basename(file), fs.statSync(file).size, sniff.sniff(head.subarray(0, n)), now, now);
    const row = db.prepare('SELECT * FROM editor_media WHERE mediaId = ?').get(id);
    fs.copyFileSync(file, media.sourcePath(row));
    await prepare.prepareMedia(row, options);
    return id;
  };
  local.row = (id) => db.prepare('SELECT * FROM editor_media WHERE mediaId = ?').get(id);
  local.timeline = (doc) => spec.compile(doc, renders.mediaFacts('w', doc.tracks.flatMap((t) => t.clips.map((c) => c.mediaId)).filter(Boolean)));
  local.prepareRender = (doc, { format = 'mp4', height = 480, quality = 'best', from = 0, to, overlays = {} } = {}) => {
    const wrong = spec.checkDoc(doc); if (wrong.length) throw new Error(JSON.stringify(wrong));
    const id = storage.newId(); const project = storage.newId();
    db.prepare("INSERT INTO editor_projects (projectId, workspaceId, title, rev, doc, width, height, createdAt, updatedAt, touchedAt) VALUES (?, 'w', 't', 1, '{}', 1, 1, 1, 1, 1)").run(project);
    const work = storage.makeDir(path.join(storage.renderDir(id), 'work')); const files = {};
    for (const [key, file] of Object.entries(overlays)) { files[key] = `${storage.newId()}.png`; fs.copyFileSync(file, path.join(work, files[key])); }
    db.prepare("INSERT INTO editor_renders (renderId, workspaceId, projectId, status, title, doc, drawings, format, height, quality, fromSec, toSec, createdAt) VALUES (?, 'w', ?, 'running', 't', ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, project, JSON.stringify(doc), JSON.stringify(files), format, height, quality, from, to ?? local.timeline(doc).seconds, Date.now());
    return id;
  };
  local.renderRow = (id) => db.prepare('SELECT * FROM editor_renders WHERE renderId = ?').get(id);
  local.render = async (doc, how, extra = {}) => {
    const id = local.prepareRender(doc, how);
    await render.renderProject(local.renderRow(id), { ...options, ...extra });
    return renders.outPath(local.renderRow(id));
  };
  local.close = () => { db.close(); process.chdir(back); fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); };
  return local;
}

let count = 0;
export const clip = (mediaId, more = {}) => ({ id: `c${++count}`, type: 'media', mediaId, start: 0, in: 0, out: 1, ...more });
export const drawing = (key, more = {}) => ({ id: `c${++count}`, type: 'overlay', start: 0, in: 0, out: 1, overlay: { kind: 'text', key, box: { w: 0.5, h: 0.25 } }, ...more });
export const project = (tracks, more = {}) => ({ v: 1, width: 1280, height: 720, fps: 30, background: { type: 'color', color: '#101828' }, tracks: tracks.map((t, i) => (Array.isArray(t) ? { id: `t${i}`, kind: 'visual', clips: t } : { id: `t${i}`, ...t })), ...more });

/** The frame a source shows at a moment. */
export const frameNo = (t, fps, frames) => Math.min(frames - 1, Math.floor((t + 0.001) * fps));
export const videoSource = (fps, seconds, draw = chart) => (u, v, t) => draw(u, v, frameNo(t, fps, Math.round(seconds * fps)));
export const photoSource = (draw = chart, alpha) => (u, v) => [...draw(u, v, -1), alpha ? alpha(u, v) : 1];
