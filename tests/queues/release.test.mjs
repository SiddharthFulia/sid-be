// The version before this one wrote no messages. What the PC works on while the server changes is taken all the same, for every kind of job.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { TOKEN, stand } from './stand.mjs';

let s;
before(async () => { s = await stand('release', { consumer: false }); }, { timeout: 90_000 });
after(() => s?.close());

/** A row with what is asked for, and something in every column that has to have a value. */
function row(table, values) {
  const all = { ...values };
  for (const c of s.db.pragma(`table_info(${table})`)) if (c.notnull && c.dflt_value === null && !c.pk && !(c.name in all)) all[c.name] = c.type === 'INTEGER' ? 0 : 'x';
  s.db.prepare(`INSERT INTO ${table} (${Object.keys(all)}) VALUES (${Object.keys(all).map((c) => `@${c}`)})`).run(all);
}
const at = new Date().toISOString(), url = (id) => `https://x.test/${id}`;
const file = (address, field, id, more = {}) => { const f = new FormData(); for (const [k, v] of Object.entries(more)) f.set(k, v); f.set(field, new Blob([`what the PC made for ${id}`]), 'a.bin'); return fetch(`${s.base}/api/gpu-worker${address}`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: f }).then(async (r) => ({ code: r.status, ...(await r.json()) })); };
const say = (address, body) => s.pc('POST', address, body).then((r) => ({ code: r.code, data: r.data }));
// name: [the line, its table, its key there, more of the row, how the PC of today sends the result]
const KINDS = {
  video: ['video', 'jobs', 'videoId', { provider: 'local', originalProvider: 'local', model: 'wan-2.2', attemptCount: 1 }, (jobId) => say('/job-complete', { jobId, videoUrl: url(jobId), caption: 'a boat' })],
  picture: ['image', 'enhanced_images', 'imageId', { engine: 'atelier', type: 'text2img' }, (imageId) => say('/image-complete', { imageId, outputUrl: url(imageId) })],
  lips: ['lipsync', 'lipsync_jobs', 'jobId', {}, (jobId) => say('/lipsync-complete', { jobId, outputUrl: url(jobId) })],
  sound: ['audio', 'audio_jobs', 'jobId', { kind: 'music' }, (jobId) => say('/audio-complete', { jobId, outputUrl: url(jobId) })],
  model: ['mesh', 'mesh_jobs', 'jobId', { model: 'shap-e' }, (jobId) => say('/mesh-complete', { jobId, glbUrl: url(jobId) })],
  'model as a file': ['mesh', 'mesh_jobs', 'jobId', { model: 'shap-e' }, (jobId) => file('/mesh-complete-binary', 'glb', jobId, { jobId })],
  face: ['deepfake', 'deepfake_jobs', 'jobId', { kind: 'image' }, (jobId) => say('/deepfake-complete', { jobId, outputUrl: url(jobId) })],
  room: ['room', 'room_jobs', 'jobId', {}, (jobId) => say('/room-complete', { jobId, mp4Url: url(jobId) })],
  download: ['download', 'yt_jobs', 'id', { worker: 'home', format: 'mp3', quality: '192' }, (id) => file(`/yt-complete/${id}`, 'file', id, { title: 'A song' })],
  // The PC gets none of these. But what comes for a job that is there and isn't ready is never thrown away.
  'download of the API': ['download', 'yt_jobs', 'id', { worker: 'cobalt', format: 'mp3', quality: '192' }, (id) => file(`/yt-complete/${id}`, 'file', id, { title: 'A song' })],
};
const message = (queue, id) => s.db.prepare('SELECT state, attempt FROM messages WHERE queue = ? AND key = ?').get(queue, String(id));
function status([, table, key], id) {
  if (table === 'jobs') return s.db.prepare('SELECT 1 FROM videos WHERE videoId = ?').get(id) ? 'completed' : s.db.prepare('SELECT status FROM jobs WHERE videoId = ?').get(id)?.status;
  return s.db.prepare(`SELECT status FROM ${table} WHERE ${key} = ?`).get(id)?.status;
}
let n = 0;
function leave(name, state) {
  const [, table, key, more] = KINDS[name], id = key === 'id' ? 9000 + (n += 1) : `old_${n += 1}_${state}`;
  row(table, { ...more, [key]: id, createdAt: at, ...(table === 'room_jobs' ? { status: 'rendering', progressMessage: state === 'queued' ? 'Queued for the GPU worker' : 'Painting' } : { status: state, ...(table === 'jobs' && state === 'processing' && { startedAt: at }) }) });
  return [name, id];
}
/** The result is taken, and a second one changes nothing. */
async function takes(name, id) {
  const kind = KINDS[name], r = await kind[4](id);
  assert.equal(r.code, 200, `${name}: ${JSON.stringify(r)}`); assert.notEqual(r.data?.taken, false, name); assert.equal(status(kind, id), 'completed', name);
  assert.equal(message(kind[0], id)?.state, name === 'download of the API' ? undefined : 'finished', name);
  const again = await kind[4](id); assert.equal(again.code, 200, name); assert.equal(again.data.taken, false, name);
}

test('the server changes its version while the PC is at work: every result is taken, once', async () => {
  await s.stop(s.api);
  const old = ['processing', 'queued'].flatMap((state) => Object.keys(KINDS).filter((name) => state === 'processing' || name !== 'download of the API').map((name) => leave(name, state)));
  // No trace of this version: neither its tables nor what cleans them up.
  for (const { type, name } of s.db.prepare("SELECT type, name FROM sqlite_master WHERE (type = 'trigger' AND sql LIKE '%message%') OR (type = 'table' AND name LIKE 'message%') ORDER BY type DESC").all()) s.db.exec(`DROP ${type} ${name}`);
  s.db.close(); s.db = null; await s.startApi();
  await s.until('what waits has a message', () => message('mesh', old.findLast(([name]) => name === 'model')[1])?.state === 'queued');
  for (const [name, id] of old) await takes(name, id);
});
test('a job that is there and has no message, however that came to be: the same', async () => {
  for (const name of Object.keys(KINDS)) await takes(...leave(name, 'processing'));
});
test('a download of the API gets no message, and the PC can not take it', async () => {
  const [, id] = leave('download of the API', 'queued'), r = await s.pc('POST', '/claim', { queue: 'yt_queue', jobId: id, worker: 'pc.downloads' });
  assert.notEqual(r.data?.claim, 'taken', r.text); assert.equal(message('download', id), undefined); assert.equal(status(KINDS.download, id), 'queued');
});
