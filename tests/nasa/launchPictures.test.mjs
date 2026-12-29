import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import express from 'express';
import { spawnSync } from 'node:child_process';

const { copiesOf, reachable, refreshPictures, FOLDER } = await import('../../services/launchPictures.js');
const { getLaunchPicture } = await import('../../controllers/nasa/index.js');
const { sniff, pictureInfo } = await import('../../services/editor/sniff.js');

const HOST = 'https://thespacedevs-prod.nyc3.digitaloceanspaces.com/media/images/';
const picture = (w, h, ext) => spawnSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `testsrc2=s=${w}x${h}`, '-frames:v', '1', '-c:v', ext === 'png' ? 'png' : 'mjpeg', '-f', 'image2pipe', '-'], { maxBuffer: 5e7 }).stdout;
const files = { 'big.jpg': picture(3000, 2001, 'jpg'), 'tiny.png': picture(200, 301, 'png'), 'page.jpg': Buffer.from('<html>'.repeat(100)) };
const asked = [];
const download = async (url, dest, { maxBytes }) => {
  asked.push(url);
  const bytes = files[url.split('/').pop()];
  if (!bytes) throw new Error('The page answered with 404');
  assert.ok(maxBytes <= 30 * 1024 * 1024);
  fs.writeFileSync(dest, bytes);
};
const nameOf = (address) => address.split('/').pop();

test('the address that answers everywhere, for this source only', () => {
  assert.equal(reachable(`${HOST}a.jpg`), 'https://thespacedevs-prod.nyc3.cdn.digitaloceanspaces.com/media/images/a.jpg');
  assert.equal(reachable('https://example.com/a.jpg'), 'https://example.com/a.jpg');
  for (const odd of [null, undefined, '', 'nonsense']) assert.equal(reachable(odd), odd);
});

test('two small copies of each picture, and nothing else in the folder', async () => {
  const list = [`${HOST}big.jpg`, `${HOST}big.jpg`, `${HOST}tiny.png`, `${HOST}missing.jpg`, `${HOST}page.jpg`, 'http://127.0.0.1/inside.jpg', null, undefined];
  assert.equal(copiesOf(list[0]), null);
  await refreshPictures(list, { download });
  assert.deepEqual(asked.map(nameOf), ['big.jpg', 'tiny.png', 'missing.jpg', 'page.jpg']);
  assert.ok(asked.every((u) => u.includes('.cdn.')));
  const sizes = (url) => Object.values(copiesOf(url)).map((address) => {
    const bytes = fs.readFileSync(`${FOLDER}/${nameOf(address)}`);
    assert.equal(sniff(bytes), 'webp');
    const { width, height } = pictureInfo('webp', bytes);
    return [width, height];
  });
  assert.deepEqual(sizes(list[0]), [[320, 214], [1200, 800]]);
  assert.deepEqual(sizes(`${HOST}tiny.png`).map(([w]) => w), [200, 200]);
  assert.equal(copiesOf(`${HOST}missing.jpg`), null);
  assert.equal(copiesOf(`${HOST}page.jpg`), null);
  assert.equal(fs.readdirSync(FOLDER).length, 4);
});

test('what is there is not fetched again, what failed not right away', async () => {
  asked.length = 0;
  await refreshPictures([`${HOST}big.jpg`, `${HOST}tiny.png`, `${HOST}missing.jpg`], { download });
  assert.equal(asked.length, 0);
});

test('served by name, and only these names', async () => {
  const app = express();
  app.get('/api/launch-pictures/:file', getLaunchPicture);
  const server = http.createServer(app);
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const ok = await fetch(base + copiesOf(`${HOST}big.jpg`).small);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'image/webp');
  assert.match(ok.headers.get('cache-control'), /immutable/);
  await ok.arrayBuffer();
  fs.writeFileSync('data/secret.txt', 'x');
  for (const bad of ['0123456789abcdef-320.webp', '..%2Fsecret.txt', '%2e%2e%2fsecret.txt', 'x.webp', '0123456789abcdef-320.webp%00']) {
    const res = await fetch(`${base}/api/launch-pictures/${bad}`);
    assert.equal(res.status, 404, bad);
    await res.arrayBuffer();
  }
  await new Promise((r) => { server.close(r); });
});

test('a picture no launch uses any more is deleted, an empty list deletes nothing', async () => {
  await refreshPictures([], { download });
  assert.equal(fs.readdirSync(FOLDER).length, 4);
  await refreshPictures([`${HOST}tiny.png`], { download });
  assert.equal(copiesOf(`${HOST}big.jpg`), null);
  assert.equal(fs.readdirSync(FOLDER).length, 2);
});
