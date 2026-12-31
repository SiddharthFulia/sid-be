import { NOBODY, STRANGERS, ask, get, picture, vault, worker } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { db } = await import('../../services/aiVideo/db.js');
const { getImage } = await import('../../services/aiVideo/enhancedImageStore.js');
const ann = { 'x-client-key': 'a1'.repeat(24) };
const OWN = ['sourceUrl', 'prompt', 'negativePrompt', 'logs'];
const PHOTO_AT = 'https://res.cloudinary.com/test/photo.jpg', BETTER = 'https://res.cloudinary.com/test/better.png';

test('pictures: the finished ones are open, the photo and the words behind them are for the browser that ordered them', async () => {
  const { imageId } = await picture(ann);
  const waiting = await get(`/image-enhance/status/${imageId}`, ann);
  assert.deepEqual([waiting.status, waiting.prompt, waiting.sourceUrl], ['queued', 'my own words', PHOTO_AT]);
  await ask('POST', '/gpu-worker/image-progress', worker, { imageId, logLine: 'step 1' });
  await ask('POST', '/gpu-worker/image-complete', worker, { imageId, outputUrl: BETTER });

  const without = (row) => Object.fromEntries(Object.entries(row).filter(([name]) => !OWN.includes(name)));
  for (const url of ['/image-enhance/list', '/image-enhance/list?status=all&visibility=vault']) {
    const all = await get(url.replace('vault', 'public'), vault);
    assert.equal(all.items[0].prompt, 'my own words');
    for (const headers of NOBODY) assert.deepEqual(await get(url, headers), { ...all, items: all.items.map(without) });
  }

  // The ids stand in the open list: one picture gives no more than the list, from the first moment.
  // Its lines hold the words too ("workflow=sdxl-polish, my own words").
  for (const headers of STRANGERS) {
    const seen = await get(`/image-enhance/status/${imageId}`, headers);
    assert.deepEqual([OWN.slice(0, 3).filter((name) => name in seen), seen.status, seen.outputUrl, seen.logs], [[], 'completed', BETTER, []]);
    assert.deepEqual((await get(`/job-logs/image/${imageId}`, headers)).logs, []);
  }
  // Its own browser and the owner get all of it, however long ago it was.
  db.prepare('UPDATE enhanced_images SET createdAt = ? WHERE imageId = ?').run(new Date(Date.now() - 400 * 86_400_000).toISOString(), imageId);
  for (const who of [ann, vault]) {
    const mine = await get(`/image-enhance/status/${imageId}`, who);
    assert.deepEqual([mine.prompt, mine.sourceUrl, mine.logs.length, (await get(`/job-logs/image/${imageId}`, who)).logs.length], ['my own words', PHOTO_AT, 1, 1]);
  }
});

test('a picture ordered without a key is followed by its id, and its photo and words are for the owner', async () => {
  const { imageId } = await picture();
  await ask('POST', '/gpu-worker/image-complete', worker, { imageId, outputUrl: BETTER });
  for (const who of [...STRANGERS, ann]) { const seen = await get(`/image-enhance/status/${imageId}`, who); assert.deepEqual([seen.status, seen.outputUrl, seen.prompt], ['completed', BETTER, undefined]); }
  assert.equal((await get(`/image-enhance/status/${imageId}`, vault)).prompt, 'my own words');
});

test('a picture that was moved into the vault is not there for its browser either', async () => {
  const { imageId } = await picture(ann);
  await ask('POST', '/image-enhance/bulk', vault, { action: 'move-to-vault', ids: [imageId] }); assert.equal(getImage(imageId).vault, 1);
  assert.equal((await ask('GET', `/image-enhance/status/${imageId}`, ann)).http, 404);
  assert.deepEqual((await get(`/job-logs/image/${imageId}`, ann)).logs, []);
});

test('with the picture its line in the table goes', async () => {
  const [a, b] = [(await picture(ann)).imageId, (await picture(ann)).imageId];
  await ask('DELETE', `/image-enhance/${a}`, vault); await ask('POST', '/image-enhance/bulk', vault, { action: 'delete', ids: [b] });
  assert.equal(db.prepare('SELECT COUNT(*) FROM made_by WHERE id IN (?, ?)').pluck().get(a, b), 0);
});
