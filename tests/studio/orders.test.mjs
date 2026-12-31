// The PC with the graphics card asks for each order by its id, with its own key. It may be
// switched on days later, and what lies in the vault is made by it too. "Not found" means
// to it that the job is gone, and a picture without its words is made from nothing.

import { NOBODY, PHOTO, SOUND, STRANGERS, ask, get, make, picture, vault, worker } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { db } = await import('../../services/aiVideo/db.js');
const { appendLog } = await import('../../services/aiVideo/logStore.js');
const START = 'https://res.cloudinary.com/test/start.jpg';
const film = async () => (await make('/ai-video/generate', { prompt: 'a boat at night', provider: 'local', silentWake: true, imageUrl: START })).jobId;
const order = async (url, headers = worker) => { const r = await ask('GET', url, headers); assert.equal(r.http, 200, url); return r.data; };
const old = (table, name, id) => db.prepare(`UPDATE ${table} SET createdAt = ? WHERE ${name} = ?`).run(new Date(Date.now() - 61 * 60_000).toISOString(), id);

test('a video of the vault is still an order for the PC', async () => {
  const jobId = await film();
  db.prepare('UPDATE jobs SET vault = 1 WHERE videoId = ?').run(jobId); old('jobs', 'videoId', jobId);
  const row = await order(`/ai-video/status/${jobId}`);
  assert.deepEqual([row.status, row.prompt, row.imageUrl, row.videoId], ['queued', 'a boat at night', START, jobId]);
  for (const headers of STRANGERS) assert.equal((await ask('GET', `/ai-video/status/${jobId}`, headers)).http, 404);
});

test('a picture too, in the vault or after waiting for an hour', async () => {
  const whole = (row) => assert.deepEqual([row.status, row.sourceUrl, row.prompt, row.negativePrompt, row.workflow], ['queued', 'https://res.cloudinary.com/test/photo.jpg', 'my own words', 'no hats', 'sdxl-polish']);
  const open = (await picture()).imageId, safe = (await picture()).imageId;
  db.prepare('UPDATE enhanced_images SET vault = 1 WHERE imageId = ?').run(safe);
  for (const id of [open, safe]) whole(await order(`/image-enhance/status/${id}`));
  for (const id of [open, safe]) { old('enhanced_images', 'imageId', id); whole(await order(`/image-enhance/status/${id}`)); }
  for (const headers of STRANGERS) {
    const row = await order(`/image-enhance/status/${open}`, headers);
    assert.deepEqual([row.status, row.sourceUrl, row.prompt, row.negativePrompt], ['queued', undefined, undefined, undefined]);
    assert.equal((await ask('GET', `/image-enhance/status/${safe}`, headers)).http, 404);
  }
});

test('and what the other lanes need for theirs', async () => {
  const sound = await order(`/audio/status/${(await make('/audio', { kind: 'separate', audioDataUrl: SOUND, withLyrics: true })).jobId}`);
  assert.deepEqual([sound.status, sound.kind, sound.model, sound.voice, !!sound.sourceUrl], ['queued', 'separate', 'htdemucs', 'with-lyrics', true]);
  const portrait = await order(`/lipsync/status/${(await make('/lipsync', { audioDataUrl: SOUND, portraitDataUrl: PHOTO })).jobId}`);
  assert.deepEqual([portrait.status, portrait.model, !!portrait.audioUrl, !!portrait.portraitUrl], ['queued', 'latentsync', true, true]);
  const { jobId } = await make('/mesh/generate', { prompt: 'a cat', model: 'trellis', imageUrl: START });
  const model = await order(`/gpu-worker/mesh-job/${jobId}`);
  assert.deepEqual([model.status, model.prompt, model.model, model.imageUrl], ['queued', 'a cat', 'trellis', START]);
});

test('the lines of a job do not name the PC, and those of a deepfake are for the vault', async () => {
  const jobId = await film();
  appendLog(jobId, 'video', 'picked up by worker local-MY-PC');   // as older ones are kept
  for (const logLine of ['picked up by worker local-MY-PC', `i2v source: ${START}`, '✓ published in 9s']) assert.equal((await ask('POST', '/gpu-worker/job-progress', worker, { jobId, logLine })).http, 200);
  assert.ok(!db.prepare('SELECT msg FROM job_logs WHERE jobId = ? ORDER BY id DESC LIMIT 3').all(jobId).some((l) => /MY-PC|start\.jpg/.test(l.msg)));
  const { logs } = await get(`/job-logs/video/${jobId}`);
  assert.deepEqual(logs.map((l) => l.msg).sort(), ['i2v source: your picture', 'picked up by worker', 'picked up by worker', '✓ published in 9s']);
  db.prepare('UPDATE jobs SET workerId = ? WHERE videoId = ?').run('local-MY-PC', jobId);
  assert.ok(!JSON.stringify(await get(`/ai-video/status/${jobId}`)).includes('MY-PC'));

  appendLog('dpf_1', 'deepfake', 'swapping');
  for (const headers of NOBODY) assert.deepEqual((await get('/job-logs/deepfake/dpf_1', headers)).logs, []);
  assert.equal((await get('/job-logs/deepfake/dpf_1', vault)).logs.length, 1);
});
