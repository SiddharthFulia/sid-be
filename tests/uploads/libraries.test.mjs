// The kept videos of the editor and of the realism page: the list, the file, and what goes with a deleted one.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { startStand } from './stand.mjs';

process.env.VAULT_JWT_SECRET = 'test-secret';      // as tests/editor/stack.mjs gives it to the server
const { signVaultToken } = await import('../../services/auth/vault.js');
const vault = { authorization: `Bearer ${signVaultToken()}` };
let S;
before(async () => { S = await startStand({ worker: false }); });
after(async () => { await S?.close(); });
const KINDS = [['edit', 'edit-library', '.webm'], ['realism', 'realism-library', '.mp4']];
const id = () => randomBytes(8).toString('hex');
/** One that lies there, with its picture. */
function lay(dir, n, ext, more = {}) {
  const at = id(), bytes = randomBytes(1000 + n), to = (e) => path.join(S.cwd, 'data', dir, at + e);
  fs.writeFileSync(to(ext), bytes); fs.writeFileSync(to('.jpg'), 'picture');
  fs.writeFileSync(to('.json'), JSON.stringify({ id: at, ext, title: `n${n}`, vault: 0, createdAt: new Date(1e12 + n * 1000).toISOString(), ...more }));
  return { at, bytes, left: () => ['.json', '.jpg', ext].filter((e) => fs.existsSync(to(e))) };
}
const take = async (url, headers = {}) => { const res = await fetch(`${S.root}/api${url}`, { headers }); return [res.status, Buffer.from(await res.arrayBuffer()), res.headers]; };

for (const [kind, dir, ext] of KINDS) test(`${kind}: the file, a part of it, and one of the vault`, async () => {
  const one = lay(dir, 1, ext), closed = lay(dir, 2, ext, { vault: 1 });
  const [whole, part, no, none] = [await take(`/${kind}/file/${one.at}${ext}`), await take(`/${kind}/file/${one.at}${ext}`, { range: 'bytes=10-19' }), await take(`/${kind}/file/${closed.at}${ext}`), await take(`/${kind}/file/${id()}${ext}`)];
  assert.equal(whole[0], 200); assert.ok(whole[1].equals(one.bytes)); assert.equal(whole[2].get('content-length'), String(one.bytes.length));
  assert.equal(part[0], 206); assert.ok(part[1].equals(one.bytes.subarray(10, 20))); assert.equal(part[2].get('content-range'), `bytes 10-19/${one.bytes.length}`);
  assert.deepEqual([no[0], none[0]], [401, 404]);
  assert.deepEqual([(await take(`/${kind}/poster/${one.at}.jpg`))[1].toString(), (await take(`/${kind}/poster/${closed.at}.jpg`))[0], (await take(`/${kind}/poster/${id()}.jpg`))[0]], ['picture', 401, 404]);
});

for (const [kind, dir, ext] of KINDS) test(`${kind}: the list is the newest first, and a broken note beside a video is passed over`, async () => {
  const three = [5, 9, 7].map((n) => lay(dir, n, ext, { vault: n === 9 ? 1 : 0 })), where = path.join(S.cwd, 'data', dir);
  for (const [name, text] of [['broken.json', '{"id":'], ['empty.json', ''], ['nothing.json', 'null'], ['other.txt', '{}']]) fs.writeFileSync(path.join(where, name), text);
  const [status, body] = await take(`/${kind}/list`, vault), { items, count } = JSON.parse(body).data;
  assert.equal(status, 200); assert.equal(count, items.length); assert.ok(items.every((r) => r.id));
  const mine = items.filter((r) => three.some((t) => t.at === r.id)); assert.deepEqual(mine.map((r) => r.title), ['n9', 'n7', 'n5']);
  assert.match(mine[0].url, /[?]t=/); assert.doesNotMatch(mine[1].url, /[?]t=/);
  // The link of a closed one opens it, without the login
  assert.ok((await take(mine[0].url.replace('/api', '')))[1].equals(three[1].bytes));
});

for (const [kind, dir, ext] of KINDS) test(`${kind}: a deleted one takes its picture and its note with it, and only its own`, async () => {
  const [gone, stays] = [lay(dir, 11, ext), lay(dir, 12, ext)], remove = async (at, headers = vault) => { const res = await fetch(`${S.root}/api/${kind}/${at}`, { method: 'DELETE', headers }); return res.status; };
  assert.equal(await remove(gone.at, {}), 401); assert.equal(gone.left().length, 3);
  assert.equal(await remove(gone.at), 200); assert.deepEqual([gone.left(), stays.left().length], [[], 3]);
  assert.deepEqual([await remove(gone.at), await remove('not-an-id')], [404, 400]);
});

test('edit: several at once, with what went wrong for each', async () => {
  const [a, b] = [lay('edit-library', 21, '.mp4'), lay('edit-library', 22, '.mov')], none = id();
  const r = await S.post('/edit/bulk-delete', { ids: [a.at, '../x', none, b.at] }, vault);
  assert.deepEqual(r.data, { results: [{ id: a.at, ok: true }, { id: '../x', ok: false, error: 'bad id' }, { id: none, ok: false, error: 'not found' }, { id: b.at, ok: true }], ok: 2, total: 4 });
  assert.deepEqual([a.left(), b.left()], [[], []]);
  assert.equal((await S.post('/edit/bulk-delete', { ids: [] }, vault)).http, 400);
});
