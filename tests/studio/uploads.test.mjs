// What somebody sent in, a photo, a picture, a voice, a song or a film of their room, goes to the
// browser it came from, to the owner and to the PC that works with it. A link shows what
// became of it.

import { PHOTO, SOUND, ask, get, root, vault, worker } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { v2 as cloudinary } from 'cloudinary';

// No finished video at Cloudinary.
const chain = { execute: async () => ({ resources: [] }) };
for (const step of ['expression', 'sort_by', 'max_results', 'with_field']) chain[step] = () => chain;
Object.defineProperty(cloudinary, 'search', { value: chain, configurable: true });

const { db } = await import('../../services/aiVideo/db.js');

const ann = { 'x-client-key': 'a1'.repeat(24) };
const OTHERS = [{}, { 'x-client-key': 'b2'.repeat(24) }, { 'x-client-key': 'short' }, { authorization: 'Bearer nonsense' }];
const order = async (url, body, who = ann) => { const r = await ask('POST', url, who, body); assert.equal(r.http, 200, r.message); return r.data.jobId; };
/** `own` are the names that only some may read. */
const holds = async (url, own) => {
  for (const who of [ann, vault, worker]) { const row = await get(url, who); for (const name of own) assert.ok(row[name], `${name} at ${url}`); }
  for (const who of OTHERS) { const row = await get(url, who); assert.deepEqual(own.filter((name) => row[name]), [], url); assert.ok(!JSON.stringify(row).includes('res.cloudinary.com/test/photo'), url); assert.ok(!JSON.stringify(row).includes('voice.mp3'), url); }
};

test('a talking portrait: the finished one opens by its link, the photo and the voice behind it do not', async () => {
  const jobId = await order('/lipsync', { audioDataUrl: SOUND, portraitDataUrl: PHOTO });
  await holds(`/lipsync/status/${jobId}`, ['portraitUrl', 'audioUrl']);
  await ask('POST', '/gpu-worker/lipsync-complete', worker, { jobId, outputUrl: 'https://res.cloudinary.com/test/done.mp4' });
  await holds(`/lipsync/status/${jobId}`, ['portraitUrl', 'audioUrl']);
  for (const who of [...OTHERS, ann]) assert.deepEqual([(await get(`/lipsync/status/${jobId}`, who)).outputUrl, (await get(`/lipsync/status/${jobId}`, who)).status], ['https://res.cloudinary.com/test/done.mp4', 'completed']);
});

test('sound: the recording, the song and the voice that was lent stay with their browser', async () => {
  for (const [body, own] of [
    [{ kind: 'stt', audioDataUrl: SOUND }, ['sourceUrl']],
    [{ kind: 'separate', audioDataUrl: SOUND, withLyrics: true }, ['sourceUrl', 'voice']],
    [{ kind: 'voice-clone', referenceAudioDataUrl: SOUND, prompt: 'good morning' }, ['sourceUrl', 'voice']],
    [{ kind: 'voice-sing', referenceAudioDataUrl: SOUND, melodyAudioDataUrl: SOUND, prompt: 'la la la' }, ['sourceUrl', 'voice']],
  ]) {
    const jobId = await order('/audio', body); const open = body.kind === 'voice-sing' ? own : ['sourceUrl'];
    await holds(`/audio/status/${jobId}`, open);
    const seen = await get(`/audio/status/${jobId}`); assert.deepEqual([seen.kind, seen.status, seen.workerId], [body.kind, 'queued', null]);
  }
  // Words turned into speech have nothing behind them: everybody with the link reads the same.
  const jobId = await order('/audio', { kind: 'tts', prompt: 'good evening', voice: 'v2/en_speaker_6' });
  assert.deepEqual([(await get(`/audio/status/${jobId}`)).voice, (await get(`/audio/status/${jobId}`)).prompt], ['v2/en_speaker_6', 'good evening']);
});

test('which PC took the job and where something lies on its disk is for the owner and the PC, not for the browser that made it', async () => {
  for (const [url, lane, body] of [['/lipsync', 'lipsync', { audioDataUrl: SOUND, portraitDataUrl: PHOTO }], ['/audio', 'audio', { kind: 'stt', audioDataUrl: SOUND }]]) {
    const jobId = await order(url, body);
    db.prepare(`UPDATE ${lane}_jobs SET workerId = 'the-pc', error = 'no such file: C:\\\\work\\\\in.wav' WHERE jobId = ?`).run(jobId);
    for (const who of [ann, ...OTHERS]) { const row = await get(`${url}/status/${jobId}`, who); assert.deepEqual([row.workerId, row.error.includes('work')], [null, false], url); }
    for (const who of [vault, worker]) { const row = await get(`${url}/status/${jobId}`, who); assert.deepEqual([row.workerId, row.error.includes('work')], ['the-pc', true], url); }
  }
});

test('what was made without a key, or before there was one, gives its uploads to the owner and the PC', async () => {
  const jobId = await order('/lipsync', { audioDataUrl: SOUND, portraitDataUrl: PHOTO }, {});
  for (const who of [ann, ...OTHERS]) assert.equal((await get(`/lipsync/status/${jobId}`, who)).portraitUrl, undefined);
  for (const who of [vault, worker]) assert.ok((await get(`/lipsync/status/${jobId}`, who)).portraitUrl);
});

test('with the job its line in the table goes', async () => {
  const [a, b] = [await order('/audio', { kind: 'stt', audioDataUrl: SOUND }), await order('/audio', { kind: 'stt', audioDataUrl: SOUND })];
  const count = db.prepare("SELECT COUNT(*) FROM made_by WHERE lane = 'audio' AND id IN (?, ?)").pluck(); assert.equal(count.get(a, b), 2);
  await ask('DELETE', `/audio/${a}`, vault); await ask('POST', '/audio/bulk', vault, { action: 'delete', ids: [b] }); assert.equal(count.get(a, b), 0);
});

test('the film of a room: what was found in it opens by its id, the film itself does not', async () => {
  const { createRoomJob, deleteRoomJob, markAnalyzed } = await import('../../services/aiVideo/roomStore.js'); const { noteMaker } = await import('../../services/auth/madeBy.js');
  createRoomJob({ jobId: 'room_test_1', sourceVideoUrl: 'https://res.cloudinary.com/test/photo-of-my-home.mp4' }); noteMaker({ headers: ann }, 'room', 'room_test_1');
  markAnalyzed('room_test_1', { analysisJson: { mood: 'calm' } });
  await holds('/room/status/room_test_1', ['sourceVideoUrl']);
  for (const who of OTHERS) assert.deepEqual((await get('/room/status/room_test_1', who)).analysis, { mood: 'calm' });
  deleteRoomJob('room_test_1'); assert.equal(db.prepare("SELECT COUNT(*) FROM made_by WHERE lane = 'room'").pluck().get(), 0);
});

test('a room that is sent in belongs to the browser it came from', async () => {
  const film = new FormData(); film.append('jobId', 'room_test_2'); film.append('video', new Blob([new Uint8Array(400)], { type: 'video/mp4' }), 'room.mp4');
  const r = await fetch(`${root()}/room/analyze`, { method: 'POST', headers: ann, body: film }); assert.equal(r.status, 200);
  assert.deepEqual(db.prepare("SELECT id FROM made_by WHERE lane = 'room'").pluck().all(), ['room_test_2']);
});

test('the picture a 3D model or a video starts from: not in the open lists, and not by the ids that stand there', async () => {
  const START = 'https://res.cloudinary.com/test/photo-of-me.jpg';
  const mesh = await order('/mesh/generate', { prompt: 'a cat', model: 'trellis', imageUrl: START });
  await holds(`/mesh/status/${mesh}`, ['imageUrl']);
  const row = async (list, who, name, id) => (await get(list, who)).items.find((one) => one[name] === id);
  for (const who of [ann, vault]) assert.equal((await row('/mesh/list', who, 'jobId', mesh)).imageUrl, START);
  for (const who of OTHERS) { const seen = await row('/mesh/list', who, 'jobId', mesh); assert.deepEqual(['imageUrl' in seen, seen.prompt], [false, 'a cat']); }
  await ask('DELETE', `/mesh/${mesh}`, vault); assert.equal(db.prepare("SELECT COUNT(*) FROM made_by WHERE lane = 'mesh'").pluck().get(), 0);

  const film = await order('/ai-video/generate', { prompt: 'a boat at night', provider: 'local', silentWake: true, imageUrl: START });
  for (const who of [vault, worker]) assert.equal((await get(`/ai-video/status/${film}`, who)).imageUrl, START);
  for (const who of OTHERS) for (const url of [`/ai-video/status/${film}`, '/ai-video/jobs']) assert.ok(!JSON.stringify(await get(url, who)).includes(START), url);
  assert.equal((await row('/ai-video/list', vault, 'videoId', film)).imageUrl, START);
  assert.deepEqual([(await row('/ai-video/list', {}, 'videoId', film)).prompt, 'imageUrl' in await row('/ai-video/list', {}, 'videoId', film)], ['a boat at night', false]);
});
