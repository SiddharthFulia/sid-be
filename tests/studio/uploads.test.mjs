// What somebody sent in, a photo, a voice, a song or a film of their room, goes to the
// browser it came from, to the owner and to the PC that works with it. A link shows what
// became of it.

import { PHOTO, SOUND, ask, get, vault, worker } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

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
