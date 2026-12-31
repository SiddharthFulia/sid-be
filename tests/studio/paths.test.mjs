import { get, vault } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';

const { appendLog } = await import('../../services/aiVideo/logStore.js');
const { createCombine, updateCombine } = await import('../../services/ffmpeg/combineStore.js');
const { filmId } = await import('../../services/ffmpeg/filmId.js');

test('a joined film does not say where its parts lie on the server', async () => {
  const disk = [path.join(process.cwd(), 'data', 'combine-uploads', 'upl_1.mp4'), path.join(os.tmpdir(), 'combine-1', 'list.txt')];
  const film = createCombine({ sources: [{ url: disk[0], title: 'Beach', vault: 0 }, { url: 'https://res.cloudinary.com/test/v.mp4', title: 'Sea', vault: 0 }], title: 'Summer' });
  updateCombine(film.id, { status: 'failed', outputPath: disk[0], error: `source not found: ${disk[0]}` });
  appendLog(String(film.id), 'combine', `Failed: ${disk[1]}: Invalid data, ${disk[0].replaceAll('\\', '/')}`);
  appendLog(String(film.id), 'combine', 'Downloading [2/2] https://res.cloudinary.com/tmp/v.mp4…');
  for (const headers of [{}, vault]) {
    const row = await get(`/combine/status/${filmId(film.id)}`, headers);
    assert.deepEqual(row.sources, [{ title: 'Beach', vault: 0 }, { url: 'https://res.cloudinary.com/test/v.mp4', title: 'Sea', vault: 0 }]);
    assert.equal(row.error, 'source not found: a clip');
    const { logs } = await get(`/job-logs/combine/${filmId(film.id)}`, headers);
    assert.deepEqual(logs.map((l) => l.msg).sort(), ['Downloading [2/2] https://res.cloudinary.com/tmp/v.mp4…', 'Failed: a clip: Invalid data, a clip']);
    assert.ok(!JSON.stringify([row, logs]).includes('upl_1'));
  }
});
