// A clip on the hide list must not reach the public list or the "latest" slot,
// but must stay listed for the vault, where it can be deleted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { v2 as cloudinary } from 'cloudinary';

process.env.CLOUDINARY_CLOUD_NAME ||= 'test';
process.env.CLOUDINARY_API_KEY ||= 'test';
process.env.CLOUDINARY_API_SECRET ||= 'test';

const HIDDEN = 'vid_1781073341367_e3c2b8da';
const resources = [HIDDEN, 'vid_b', 'vid_c'].map((id) => ({
  public_id: `ai-videos/${id}`,
  secure_url: `https://example.invalid/${id}.mp4`,
  created_at: '2026-05-01T00:00:00Z',
}));
const chain = { execute: async () => ({ resources }) };
for (const step of ['expression', 'sort_by', 'max_results', 'with_field']) chain[step] = () => chain;
Object.defineProperty(cloudinary, 'search', { value: chain, configurable: true });

const { listVideos, getLatestVideo } = await import('../../services/aiVideo/cloudinaryStore.js');
const ids = (r) => r.items.map((v) => v.videoId);

test('the public list leaves the hidden clip out and counts without it', async () => {
  const r = await listVideos({ limit: 10 });
  assert.deepEqual(ids(r), ['vid_b', 'vid_c']);
  assert.equal(r.total, 2);
});

test('pages stay full when a hidden clip is left out', async () => {
  assert.deepEqual(ids(await listVideos({ page: 1, limit: 1 })), ['vid_b']);
  assert.deepEqual(ids(await listVideos({ page: 2, limit: 1 })), ['vid_c']);
});

test('the latest video is the newest one that is not hidden', async () => {
  assert.equal((await getLatestVideo()).videoId, 'vid_b');
});

test('the vault still sees the hidden clip', async () => {
  assert.deepEqual(ids(await listVideos({ limit: 10, includeHidden: true })), [HIDDEN, 'vid_b', 'vid_c']);
});
