// Films people joined, saved from the editor or kept from a render: the lists are for
// the vault, and whoever made one opens it by its id or link.

import { NOBODY, ask, forTheVault, get, root } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const { createCombine, updateCombine } = await import('../../services/ffmpeg/combineStore.js');
const { filmId } = await import('../../services/ffmpeg/filmId.js');

test('joined films', async () => {
  const [one, two] = ['Beach', 'Sea'].map((title) => createCombine({ sources: [], title }));
  createCombine({ sources: [], title: 'Ours', vault: 1 });
  updateCombine(one.id, { status: 'completed' });
  for (const more of ['', '?status=completed', '?page=1&pageSize=1', '?page=2&pageSize=1']) await forTheVault(`/combine/list${more}`, { total: 0 });
  for (const headers of NOBODY) {
    const r = await ask('GET', '/combine/list?visibility=vault', headers);
    assert.deepEqual([r.http, r.data], [200, { items: [], total: 0, page: 1, pageSize: 20, visibility: 'public' }]);
  }
  assert.deepEqual([(await get(`/combine/status/${filmId(one.id)}`)).status, (await get(`/combine/status/${filmId(two.id)}`)).title], ['completed', 'Sea']);
});

for (const [name, lane] of [['edits', 'edit'], ['renders', 'realism']]) {
  test(`saved ${name}`, async () => {
    const save = (id, more) => {
      const at = `data/${lane}-library/${id.repeat(16)}`;
      fs.writeFileSync(`${at}.mp4`, 'film'); fs.writeFileSync(`${at}.json`, JSON.stringify({ id: id.repeat(16), ext: '.mp4', title: 'Mine', vault: 0, createdAt: new Date().toISOString(), ...more }));
    };
    save('a'); save('b', { vault: 1 });
    await forTheVault(`/${lane}/list`, { count: 0, vaultUnlocked: false });
    const res = await fetch(`${root()}/${lane}/file/${'a'.repeat(16)}.mp4`);
    assert.deepEqual([res.status, await res.text()], [200, 'film']);
  });
}
