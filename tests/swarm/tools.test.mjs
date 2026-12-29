// The small tools next to the agent chat: private YouTube downloads and the summarizer.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { startStack } from './stack.mjs';

let stack; let api;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-test-'));
before(async () => { stack = await startStack(); api = stack.base.replace('/swarm', ''); });
after(async () => { await stack.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const call = async (method, url, { key, vault, body, ip } = {}) => {
  const res = await fetch(api + url, { method, body: body && JSON.stringify(body), headers: {
    'content-type': 'application/json', ...(key && { 'x-client-key': key }), ...(ip && { 'x-real-ip': ip }),
    ...(vault && { authorization: `Bearer ${jwt.sign({ scope: 'vault' }, 'test-secret')}` }),
  } });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, body: data, text };
};
const newKey = () => randomBytes(24).toString('hex');
const makeJob = async (key) => {
  const r = await call('POST', '/yt-dl', { key, body: { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', format: 'mp3', quality: '320', worker: 'home' } });
  assert.equal(r.status, 200, r.text);
  return r.body.data.jobId;
};

test('a download is seen, saved and removed only by the browser that asked for it', async () => {
  const mine = newKey(); const other = newKey();
  const id = await makeJob(mine);
  const file = path.join(dir, `${id}-song.mp3`); fs.writeFileSync(file, 'music');
  stack.db.prepare("UPDATE yt_jobs SET status = 'completed', filePath = ?, fileName = ? WHERE id = ?").run(file, `${id}-song.mp3`, id);

  const list = await call('GET', '/yt-dl/list', { key: mine });
  assert.deepEqual(list.body.data.items.map((j) => j.id), [id]);
  assert.doesNotMatch(list.text, /ownerHash|filePath|"pid"/);
  for (const who of [{ key: other }, {}, { key: 'short' }]) {
    const l = await call('GET', '/yt-dl/list', who);
    assert.equal(l.body.data.total, 0); assert.doesNotMatch(l.text, /dQw4w9WgXcQ/);
    for (const [m, u] of [['GET', `/yt-dl/status/${id}`], ['GET', `/yt-dl/file/${id}`], ['GET', `/yt-dl/file/${id}?k=${other}`], ['DELETE', `/yt-dl/${id}`]]) {
      assert.equal((await call(m, u, who)).status, 404, `${m} ${u}`);
    }
  }
  assert.ok(fs.existsSync(file), 'nobody else could remove the file');
  assert.equal((await call('GET', '/yt-dl/list', { vault: true })).body.data.total, 1);
  assert.equal((await call('GET', `/yt-dl/status/${id}`, { key: mine })).body.data.status, 'completed');
  const saved = await call('GET', `/yt-dl/file/${id}?k=${mine}`);
  assert.equal(saved.status, 200); assert.equal(saved.text, 'music');
  assert.equal((await call('DELETE', `/yt-dl/${id}`, { key: mine })).status, 200);
  assert.equal((await call('GET', '/yt-dl/list', { key: mine })).body.data.total, 0);
});

test('jobs from before the change belong to nobody but the vault', async () => {
  const id = await makeJob();
  assert.equal((await call('GET', `/yt-dl/status/${id}`, { key: newKey() })).status, 404);
  assert.equal((await call('GET', `/yt-dl/status/${id}`, { vault: true })).status, 200);
});

test('the summarizer answers, says when it cut the text, and is limited per address', async () => {
  const short = await call('POST', '/summarize', { ip: '203.0.113.7', body: { text: '  A long story.  ' } });
  assert.equal(short.status, 200, short.text);
  assert.ok(short.body.data.summary); assert.equal(short.body.data.truncated, false);
  const long = await call('POST', '/summarize', { ip: '203.0.113.7', body: { text: 'word '.repeat(5000) } });
  assert.equal(long.body.data.truncated, true); assert.equal(long.body.data.readChars, 16_000);
  for (const text of ['', '   ', 7, undefined]) assert.equal((await call('POST', '/summarize', { ip: '203.0.113.8', body: { text } })).status, 400);
  // The limit counts per clock minute, so the 14 requests must fall into one.
  const left = 60_000 - (Date.now() % 60_000); if (left < 5000) await new Promise((r) => { setTimeout(r, left + 50); });
  const codes = [];
  for (let i = 0; i < 14; i++) codes.push((await call('POST', '/summarize', { ip: '203.0.113.9', body: { text: 'x' } })).status);
  assert.equal(codes.filter((c) => c === 200).length, 12); assert.deepEqual(codes.slice(12), [429, 429]);
});
