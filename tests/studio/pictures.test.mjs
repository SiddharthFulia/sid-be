import { NOBODY, STRANGERS, ask, get, picture, vault, worker } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { db } = await import('../../services/aiVideo/db.js');

test('pictures: the finished ones are open, the photo and the words behind them are not', async () => {
  const { imageId } = await picture();
  const waiting = await get(`/image-enhance/status/${imageId}`);
  assert.deepEqual([waiting.status, waiting.prompt, waiting.sourceUrl], ['queued', 'my own words', 'https://res.cloudinary.com/test/photo.jpg']);
  await ask('POST', '/gpu-worker/image-progress', worker, { imageId, logLine: 'step 1' });
  await ask('POST', '/gpu-worker/image-complete', worker, { imageId, outputUrl: 'https://res.cloudinary.com/test/better.png' });
  const done = await get(`/image-enhance/status/${imageId}`);
  assert.deepEqual([done.status, done.outputUrl, done.sourceUrl, done.logs.length], ['completed', 'https://res.cloudinary.com/test/better.png', 'https://res.cloudinary.com/test/photo.jpg', 1]);

  const OWN = ['sourceUrl', 'prompt', 'negativePrompt', 'logs'];
  const without = (row) => Object.fromEntries(Object.entries(row).filter(([name]) => !OWN.includes(name)));
  for (const url of ['/image-enhance/list', '/image-enhance/list?status=all&visibility=vault']) {
    const all = await get(url.replace('vault', 'public'), vault);
    assert.equal(all.items[0].prompt, 'my own words');
    for (const headers of NOBODY) assert.deepEqual(await get(url, headers), { ...all, items: all.items.map(without) });
  }

  // The ids stand in the open list: an hour later one picture gives no more than the list.
  db.prepare('UPDATE enhanced_images SET createdAt = ? WHERE imageId = ?').run(new Date(Date.now() - 61 * 60_000).toISOString(), imageId);
  // Its lines hold the words too ("workflow=sdxl-polish, my own words").
  for (const headers of STRANGERS) {
    const later = await get(`/image-enhance/status/${imageId}`, headers);
    assert.deepEqual([OWN.slice(0, 3).filter((name) => name in later), later.outputUrl, later.logs], [[], 'https://res.cloudinary.com/test/better.png', []]);
    assert.deepEqual((await get(`/job-logs/image/${imageId}`, headers)).logs, []);
  }
  const mine = await get(`/image-enhance/status/${imageId}`, vault);
  assert.deepEqual([mine.prompt, mine.logs.length, (await get(`/job-logs/image/${imageId}`, vault)).logs.length], ['my own words', 1, 1]);
});
