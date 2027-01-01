// Private videos, addresses the server may download from, and the video export.
// The export tests need ffmpeg and are skipped without it.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import jwt from 'jsonwebtoken';
import { startStack } from './stack.mjs';

let stack; let api; let root;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'files-test-'));
const vault = { authorization: `Bearer ${jwt.sign({ scope: 'vault' }, 'test-secret')}` };
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
before(async () => { stack = await startStack(); api = stack.base.replace('/swarm', ''); root = api.replace('/api', ''); });
after(async () => { await stack.close(); fs.rmSync(dir, { recursive: true, force: true }); });

// A new connection each time. ffmpeg holds up this process for seconds, meanwhile the server closes a connection that was
// kept, and the next question on it would fail ("fetch failed").
const fetch = (url, { headers, ...rest } = {}) => globalThis.fetch(url, { ...rest, headers: { ...headers, connection: 'close' } });

const post = async (url, body, headers = {}) => { const r = await fetch(api + url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); return { ...await r.json(), status: r.status }; };
const upload = async (headers) => {
  const form = new FormData(); form.append('video', new Blob(['not really a film']), 'a.mp4'); form.append('title', 'Mine');
  return (await (await fetch(`${api}/edit/upload`, { method: 'POST', body: form, headers })).json()).data;
};
const status = async (url, headers) => (await fetch(root + url, { headers })).status;
const plain = (url) => url.split('?')[0];

test('a video saved with the vault open stays private and still plays for its owner', async () => {
  const mine = await upload(vault); const other = await upload(vault); const open = await upload({});
  assert.equal(mine.vault, 1); assert.equal(open.vault, 0);
  const list = async (headers) => (await (await fetch(`${api}/edit/list`, { headers })).json()).data.items.map((i) => i.id).sort();
  assert.deepEqual(await list({}), [], 'nobody browses what others saved');
  assert.deepEqual(await list(vault), [mine.id, other.id, open.id].sort());

  assert.equal(await status(open.url, {}), 200);
  assert.equal(await status(plain(mine.url), {}), 401); assert.equal(await status(plain(mine.url), vault), 200);
  assert.equal(await status(mine.url, {}), 200, 'the link in the list plays in a video tag');
  const token = mine.url.split('t=')[1];
  assert.equal(await status(`${plain(other.url)}?t=${token}`, {}), 401, 'a link opens one file only');
  assert.equal(await status('/api/edit/list', { authorization: `Bearer ${token}` }), 200);
  assert.deepEqual(await list({ authorization: `Bearer ${token}` }), [], 'a link is not a login');
  assert.equal(await status(`${plain(mine.url)}?t=${jwt.sign({ scope: 'file', file: `edit:${mine.id}` }, 'test-secret', { expiresIn: -5 })}`, {}), 401, 'old links stop working');
  assert.equal(await status(plain(mine.poster), {}), 401);
});

test('the server refuses to download from itself, private networks and file paths', async () => {
  for (const url of [`${root}/api/health`, 'http://169.254.169.254/opc/v2/instance/', 'http://10.0.0.5/a.mp4', 'http://[::1]/a.mp4', 'http://localhost/a.mp4', 'file:///etc/passwd']) {
    const r = await post('/realism/save-from-url', { url }); assert.equal(r.status >= 400, true, url);
  }
  const good = 'https://example.com/a.mp4';
  for (const bad of ['/etc/passwd', 'C:/x/data/sid.db', 'data/sid.db', 'file:///etc/passwd', 'http://169.254.169.254/x']) {
    assert.equal((await post('/combine', { sources: [{ url: bad }, { url: good }] })).status, 400, bad);
  }
  assert.equal((await (await fetch(`${api}/realism/list`, { headers: vault })).json()).data.count, 0);
});

const clip = (name, args) => { const f = path.join(dir, name); const r = spawnSync('ffmpeg', ['-y', ...args, f]); assert.equal(r.status, 0, String(r.stderr).slice(-400)); return f; };
const facts = (file) => { const { streams } = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file]).stdout); const v = streams.find((s) => s.codec_type === 'video'); const a = streams.find((s) => s.codec_type === 'audio'); return { w: v.width, h: v.height, video: +v.duration, audio: +a?.duration }; };
const loudness = (file, from) => +/mean_volume: (-?[\d.]+|-inf)/.exec(String(spawnSync('ffmpeg', ['-ss', String(from), '-t', '0.6', '-i', file, '-af', 'volumedetect', '-vn', '-f', 'null', '-']).stderr))[1];
async function render(fields, files) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, typeof v === 'string' ? v : JSON.stringify(v));
  for (const [k, f] of files) form.append(k, new Blob([fs.readFileSync(f)]), path.basename(f));
  const r = await (await fetch(`${api}/edit/process`, { method: 'POST', body: form })).json();
  assert.ok(r.status, r.message);
  const out = path.join(dir, `${r.data.id}.mp4`); fs.writeFileSync(out, Buffer.from(await (await fetch(root + r.data.url)).arrayBuffer()));
  return out;
}

test('the export joins clips of any size, with or without sound', { skip: !hasFfmpeg && 'no ffmpeg' }, async () => {
  const wide = clip('wide.mp4', ['-f', 'lavfi', '-i', 'testsrc=s=320x180:d=4:r=24', '-f', 'lavfi', '-i', 'sine=440:d=4', '-shortest', '-pix_fmt', 'yuv420p']);
  const silent = clip('silent.mp4', ['-f', 'lavfi', '-i', 'color=red:s=200x240:d=3:r=30', '-pix_fmt', 'yuv420p']);
  const upright = clip('phone.mp4', ['-display_rotation', '90', '-i', wide, '-c', 'copy']);
  const seg = (trimStart, trimEnd, duration, trimMode = 'keep') => ({ trimStart, trimEnd, duration, trimMode });

  const joined = facts(await render({ segments: [seg(1, 3, 4), seg(0, 1, 3), seg(0, 0.5, 4)], quality: 'fast' }, [['clips', wide], ['clips', silent], ['clips', upright]]));
  assert.deepEqual([joined.w, joined.h], [320, 180]);
  assert.ok(Math.abs(joined.video - 3.5) < 0.25, `each clip keeps its own length: ${joined.video}`); assert.ok(joined.audio > 3.2);

  const cut = facts(await render({ segments: [seg(1, 3, 4, 'remove')], quality: 'fast', aspectRatio: '1:1', fps: '30' }, [['clips', wide]]));
  assert.ok(Math.abs(cut.video - 2) < 0.25, `the middle is removed: ${cut.video}`); assert.deepEqual([cut.w, cut.h], [180, 180]);
  const phone = facts(await render({ segments: [seg(0, 1, 4)], quality: 'fast' }, [['clips', upright]]));
  assert.deepEqual([phone.w, phone.h], [180, 320]);
});

test('music: volume 0 is silent, and a short song does not cut the clip\'s own sound', { skip: !hasFfmpeg && 'no ffmpeg' }, async () => {
  const talk = clip('talk.mp4', ['-f', 'lavfi', '-i', 'testsrc=s=160x120:d=4', '-f', 'lavfi', '-i', 'sine=300:d=4', '-shortest', '-pix_fmt', 'yuv420p']);
  const quiet = clip('quiet.mp4', ['-f', 'lavfi', '-i', 'testsrc=s=160x120:d=3', '-pix_fmt', 'yuv420p']);
  const song = clip('song.mp3', ['-f', 'lavfi', '-i', 'sine=900:d=1']);
  const all = { segments: [{ trimStart: 0, trimEnd: 4, duration: 4 }], quality: 'fast' };
  assert.ok(loudness(await render({ ...all, musicVolume: '0.5' }, [['clips', talk], ['music', song]]), 3) > -45, 'sound is still there after the song');
  const none = loudness(await render({ segments: [{ trimStart: 0, trimEnd: 3, duration: 3 }], quality: 'fast', musicVolume: '0' }, [['clips', quiet], ['music', song]]), 0.2);
  assert.ok(!(none > -70), `volume 0 plays nothing: ${none}`);
});
