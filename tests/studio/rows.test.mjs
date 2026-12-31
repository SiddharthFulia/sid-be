// The open lists and the open answers for one job: neither the name of the PC that did
// it, nor a place on a disk in what went wrong. Rows from before still hold both.

import { STRANGERS, get, make, picture, vault, worker, ask } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';

// No finished video at Cloudinary.
const chain = { execute: async () => ({ resources: [] }) };
for (const step of ['expression', 'sort_by', 'max_results', 'with_field']) chain[step] = () => chain;
Object.defineProperty(cloudinary, 'search', { value: chain, configurable: true });

const { updateImage } = await import('../../services/aiVideo/enhancedImageStore.js');
const { updateMeshJob } = await import('../../services/aiVideo/meshStore.js');
const { createInflightJob, updateInflightJob } = await import('../../services/aiVideo/storage.js');

const OLD = { status: 'failed', workerId: 'local-SOMEBODYS-PC', error: `Upload failed: C:\\\\Users\\\\Somebody\\\\out\\\\mine.png and ${path.join(process.cwd(), 'data', 'x.png')} are gone` };
const SAID = 'Upload failed: a file and a clip are gone';
const none = (row, url) => {
  assert.equal(row.error, SAID, url); assert.equal(row.workerId ?? null, null, url);
  assert.ok(!/SOMEBODYS|Somebody|x\.png/.test(JSON.stringify(row)), url);
};

test('what failed is shown without the PC and without places on a disk, in lists and by id', async () => {
  const { imageId } = await picture(); updateImage(imageId, OLD);
  const mesh = await make('/mesh/generate', { prompt: 'a chair', model: 'shap-e' }); updateMeshJob(mesh.jobId, OLD);
  const { videoId } = await createInflightJob({ prompt: 'a walk', provider: 'local' }); await updateInflightJob(videoId, OLD);

  for (const [list, one, id] of [
    ['/image-enhance/list?status=all', `/image-enhance/status/${imageId}`, 'imageId'],
    ['/mesh/list', `/mesh/status/${mesh.jobId}`, 'jobId'],
    ['/ai-video/jobs', `/ai-video/status/${videoId}`, 'videoId'],
    ['/ai-video/list', `/ai-video/status/${videoId}`, 'videoId'],
  ]) {
    const mine = (await get(one, vault))[id];
    for (const headers of STRANGERS) {
      none((await get(list, headers)).items.find((row) => row[id] === mine), list);
      none(await get(one, headers), one);
    }
    // The owner reads them as they were kept.
    assert.equal((await get(list, vault)).items.find((row) => row[id] === mine).error, OLD.error, list);
    assert.equal((await get(one, vault)).error, OLD.error, one);
  }
  // The PC asks with its key and gets its order whole.
  assert.equal((await get(`/ai-video/status/${videoId}`, worker)).workerId, OLD.workerId);
  assert.equal((await ask('GET', '/mesh/status/none')).http, 404);
});
