// What people made is not for everybody: the lists are for the vault, and whoever
// made something follows it by its id.

import { PHOTO, SOUND, NOBODY, ask, forTheVault, get, make, vault, worker } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { createCinemaProject } = await import('../../services/aiVideo/cinemaStore.js');
const { createCombine, updateCombine } = await import('../../services/ffmpeg/combineStore.js');
const { filmId } = await import('../../services/ffmpeg/filmId.js');

test('sound: the list is for the vault, and a visitor follows a recording by its id', async () => {
  const { jobId } = await make('/audio', { kind: 'stt', audioDataUrl: SOUND });
  const song = await make('/audio', { kind: 'music', prompt: 'rain on a roof', duration: 5 });
  await ask('POST', '/gpu-worker/audio-progress', worker, { jobId, logLine: 'listening' });
  assert.equal((await get(`/audio/status/${jobId}`)).status, 'processing');
  await ask('POST', '/gpu-worker/audio-complete', worker, { jobId, transcript: 'a private word' });
  const mine = await get(`/audio/status/${jobId}`);
  assert.deepEqual([mine.status, mine.transcript, mine.logs.length], ['completed', 'a private word', 1]);
  assert.equal((await get(`/audio/status/${song.jobId}`)).status, 'queued');
  for (const more of ['', '?status=all&limit=1', '?status=completed', '?kind=stt']) await forTheVault(`/audio/list${more}`, { total: 0, pages: 1 });
});

test('talking portraits: the same', async () => {
  const portrait = () => make('/lipsync', { audioDataUrl: SOUND, portraitDataUrl: PHOTO });
  const { jobId } = await portrait(); await portrait();
  await ask('POST', '/gpu-worker/lipsync-complete', worker, { jobId, outputUrl: 'https://res.cloudinary.com/test/done.mp4' });
  const mine = await get(`/lipsync/status/${jobId}`);
  assert.deepEqual([mine.status, mine.outputUrl], ['completed', 'https://res.cloudinary.com/test/done.mp4']);
  for (const more of ['', '?status=all&limit=1', '?status=completed']) await forTheVault(`/lipsync/list${more}`, { total: 0, pages: 1 });
});

test('films in shots: nobody lists them, but a plan and its renders open by the id of the plan', async () => {
  const plan = createCinemaProject({ masterPrompt: 'a walk home', shotPrompts: ['a street', 'a door'], shotCount: 2 });
  const render = await make(`/cinema/${plan.projectId}/render`, {});
  const film = createCombine({ sources: [], title: 'A walk home' });
  updateCombine(film.id, { status: 'completed', fileSize: 1000, outputPath: 'film.mp4' });
  assert.equal((await ask('PATCH', `/cinema/render/${render.renderId}`, {}, { combineJobId: filmId(film.id) })).http, 200);
  assert.equal((await get(`/cinema/status/${plan.projectId}`)).masterPrompt, 'a walk home');
  assert.equal((await get(`/cinema/render/${render.renderId}`)).renderId, render.renderId);
  await forTheVault('/cinema/list', { total: 0, pages: 1 });
  await forTheVault('/cinema/renders', { total: 0, pages: 1 });
  const own = await get(`/cinema/renders?projectId=${plan.projectId}&page=1&pageSize=1`);
  assert.deepEqual([own.total, own.items[0].renderId], [1, render.renderId]);

  const all = await get('/cinema/disk-stats', vault);
  assert.deepEqual([all.total, all.perRender.map((r) => r.title)], [{ count: 1, bytes: 1000 }, ['A walk home']]);
  for (const headers of NOBODY) assert.deepEqual(await get('/cinema/disk-stats', headers), { total: { count: 0, bytes: 0 }, perRender: [] });
});
