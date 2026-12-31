import { FILMS, NOBODY, STRANGERS, ask, get, make, picture, vault } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { db } = await import('../../services/aiVideo/db.js');
const { recordVideo } = await import('../../services/aiVideo/videoStore.js');
const { appendLog } = await import('../../services/aiVideo/logStore.js');
const { createCombine } = await import('../../services/ffmpeg/combineStore.js');
const { filmId } = await import('../../services/ffmpeg/filmId.js');

test('what was moved into the vault no longer opens by the id it had before', async () => {
  const ann = { 'x-client-key': 'a1'.repeat(24) };
  const { imageId } = await picture(ann); appendLog(imageId, 'image', 'a line');
  const film = createCombine({ sources: [], title: 'Ours', vault: 1 }); appendLog(String(film.id), 'combine', 'a line');
  recordVideo({ videoId: 'vid_finished', videoUrl: 'https://res.cloudinary.com/test/v.mp4', prompt: 'a secret' });
  FILMS.vid_finished = { public_id: 'ai-videos/vid_finished', secure_url: 'https://res.cloudinary.com/test/v.mp4', context: { custom: { prompt: 'a secret' } } };
  FILMS.vid_foreign = { public_id: 'ai-videos/vid_foreign', secure_url: 'https://res.cloudinary.com/test/w.mp4', context: { custom: {} } };
  const { jobId } = await make('/ai-video/generate', { prompt: 'a boat at night', provider: 'local', silentWake: true });
  const open = async (url, headers) => (await ask('GET', url, headers)).http;
  const lines = async (url, headers) => (await get(url, headers)).logs.length;

  for (const id of [jobId, 'vid_finished', 'vid_foreign']) assert.equal(await open(`/ai-video/status/${id}`), 200, id);
  assert.deepEqual([await open(`/image-enhance/status/${imageId}`), await lines(`/job-logs/image/${imageId}`, ann)], [200, 1]);

  db.prepare('UPDATE jobs SET vault = 1 WHERE videoId = ?').run(jobId);
  assert.equal((await ask('POST', '/ai-video/bulk', vault, { action: 'move-to-vault', ids: ['vid_finished'] })).http, 200);
  assert.equal((await ask('POST', '/image-enhance/bulk', vault, { action: 'move-to-vault', ids: [imageId] })).http, 200);
  for (const headers of STRANGERS) {
    for (const url of [`/ai-video/status/${jobId}`, '/ai-video/status/vid_finished', `/image-enhance/status/${imageId}`, '/ai-video/status/vid_none', '/image-enhance/status/img_none']) {
      const r = await ask('GET', url, headers); assert.deepEqual([r.http, r.message, r.data], [404, 'Not found', null], url);
    }
    assert.equal(await open('/ai-video/status/vid_foreign', headers), 200);
  }
  for (const headers of [...NOBODY, ann]) for (const url of [`/job-logs/image/${imageId}`, `/job-logs/combine/${filmId(film.id)}`]) assert.equal(await lines(url, headers), 0, url);
  for (const url of [`/ai-video/status/${jobId}`, '/ai-video/status/vid_finished', `/image-enhance/status/${imageId}`]) assert.equal(await open(url, vault), 200, url);
  for (const url of [`/job-logs/image/${imageId}`, `/job-logs/combine/${filmId(film.id)}`]) assert.equal(await lines(url, vault), 1, url);
});
