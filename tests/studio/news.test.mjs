// The stream of a job opens for whoever knows its id, and some ids stand in open lists.
// It says how far the job is, and nothing of what is in it.

import { PHOTO, SOUND, ask, make, picture, root, worker } from './stand.mjs';
import { after, test } from 'node:test';
import assert from 'node:assert/strict';

const { createDeepfakeJob, updateDeepfakeJob } = await import('../../services/aiVideo/deepfakeStore.js');
const { updateAudioJob } = await import('../../services/aiVideo/audioStore.js');
const { createCinemaProject, updateCinemaProject } = await import('../../services/aiVideo/cinemaStore.js');

const ends = []; after(() => ends.forEach((end) => end.abort()));
/** Listens like a browser: [name of the event, what it says], without the greeting. */
async function listen(id) {
  const end = new AbortController(); ends.push(end); const heard = [];
  const res = await fetch(`${root()}/events/job/${id}`, { signal: end.signal }); const read = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = ''; let greeted; const hello = new Promise((done) => { greeted = done; });
  (async () => { for (;;) { const { value, done } = await read.read(); if (done) return; text += value; const parts = text.split('\n\n'); text = parts.pop(); for (const part of parts) { const [, name, data] = /^event: (\w+)\ndata: (.*)$/s.exec(part) || []; if (name === 'hello') greeted(); else if (name) heard.push([name, JSON.parse(data)]); } } })().catch(() => {});
  await hello;
  return async (count) => { for (let n = 0; n < 200 && heard.length < count; n += 1) await new Promise((done) => setTimeout(done, 10)); return heard; };
}

test('a picture, a portrait, a recording, a face, a plan and a video: the news are how far it is', async () => {
  const { imageId } = await picture(); const image = await listen(imageId);
  await ask('POST', '/gpu-worker/image-progress', worker, { imageId, logLine: 'my own words' });
  await ask('POST', '/gpu-worker/image-complete', worker, { imageId, outputUrl: 'https://res.cloudinary.com/test/better.png' });
  const seen = await image(2); assert.deepEqual(seen.at(-1), ['complete', { status: 'completed' }]); assert.ok(seen.every(([, news]) => Object.keys(news).every((name) => name === 'status')), JSON.stringify(seen));

  const { jobId: lips } = await make('/lipsync', { audioDataUrl: SOUND, portraitDataUrl: PHOTO }); const portrait = await listen(lips);
  await ask('POST', '/gpu-worker/lipsync-failed', worker, { jobId: lips, error: 'no face in https://res.cloudinary.com/test/photo.jpg' });
  assert.deepEqual(await portrait(1), [['failed', { status: 'failed' }]]);

  const { jobId: words } = await make('/audio', { kind: 'stt', audioDataUrl: SOUND }); const sound = await listen(words);
  updateAudioJob(words, { status: 'completed', transcript: 'a private word', sourceUrl: 'https://res.cloudinary.com/test/voice.mp3' });
  assert.deepEqual(await sound(1), [['complete', { status: 'completed' }]]);

  const face = createDeepfakeJob({ kind: 'face-swap', sourceUrl: 'https://res.cloudinary.com/test/face.jpg' }); const swap = await listen(face.jobId);
  updateDeepfakeJob(face.jobId, { status: 'processing', targetUrl: 'https://res.cloudinary.com/test/film.mp4', progressMessage: 'reading face.jpg' });
  assert.deepEqual(await swap(1), [['progress', { status: 'processing' }]]);

  const plan = createCinemaProject({ masterPrompt: 'a walk', shotPrompts: ['a street'], shotCount: 1 }); const film = await listen(plan.projectId);
  updateCinemaProject(plan.projectId, { shotPrompts: ['another street'], heroImageUrl: 'https://res.cloudinary.com/test/me.jpg' });
  assert.deepEqual(await film(1), [['progress', {}]]);

  const { jobId } = await make('/ai-video/generate', { prompt: 'a boat at night', provider: 'local', silentWake: true }); const video = await listen(jobId);
  await ask('POST', '/gpu-worker/job-progress', worker, { jobId, step: 3, totalSteps: 20, estimatedSeconds: 90, message: 'a boat at night', logLine: 'a boat at night' });
  assert.deepEqual(await video(1), [['progress', { status: 'processing', progressStep: 3, progressTotal: 20, estimatedSeconds: 90 }]]);
});
