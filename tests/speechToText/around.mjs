// A Groq and a Cloudflare of our own, over HTTP, and the whole API before them. Import this first.
import '../ownFolder.mjs';
import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';

export const KEYS = { GROQ_API_KEY: 'groq-key-for-tests-0001', CF_API_TOKEN: 'cf-key-for-tests-0001', CF_ACCOUNT_ID: 'account-for-tests-0001' };
Object.assign(process.env, KEYS, { HF_TOKEN: 'hf-key-for-tests-0001' });

/** What the API writes into its log. */
export const log = [];
for (const how of ['log', 'info', 'warn', 'error']) test.mock.method(console, how, (...a) => log.push(a.join(' ')));

// On Windows ffmpeg gives way to everybody (services/editor/ffmpeg.js). Beside a whole suite it would hardly get a turn.
test.mock.method(os, 'setPriority', () => {});

// ── The two services ───────────────────────────────────────────
const LINES = [{ start: 0, end: 1.5, text: ' Good morning.', no_speech_prob: 0.01 }, { start: 1.5, end: 3, text: ' How are you?', no_speech_prob: 0.01 }];
const TEXT = ' Good morning. How are you?';
const json = (body, status = 200, headers = {}) => ({ status, headers, body: JSON.stringify(body) });
export const works = {
  groq: () => json({ task: 'transcribe', language: 'English', duration: 3, text: TEXT, segments: LINES, x_groq: { id: 'req_1' } }),
  cloudflare: () => json({ success: true, errors: [], result: { transcription_info: { language: 'en', duration: 3 }, text: TEXT, segments: LINES, word_count: 5, vtt: 'WEBVTT' } }),
};
const org = 'in organization `org_0001` service tier `on_demand`';
export const says = {
  groqFull: (after) => () => json({ error: { message: `Rate limit reached for model \`whisper-large-v3-turbo\` ${org} on seconds of audio per hour (ASPH): Limit 1800. Visit https://console.groq.com/settings/billing`, type: 'seconds', code: 'rate_limit_exceeded' } }, 429, { 'retry-after': String(after) }),
  groqNoKey: () => json({ error: { message: `Invalid API Key ${KEYS.GROQ_API_KEY}`, type: 'invalid_request_error', code: 'invalid_api_key' } }, 401),
  groqDown: () => json({ error: { message: 'Service Unavailable', type: 'internal_server_error' } }, 503),
  groqUnreadable: () => json({ error: { message: 'could not process file - is it a valid media file?', type: 'invalid_request_error' } }, 400),
  cfFull: () => json({ success: false, errors: [{ code: 3036, message: 'You have used up your daily free allocation of 10,000 neurons.' }], result: {} }, 429),
  cfNoKey: () => json({ success: false, errors: [{ code: 10000, message: `Authentication error ${KEYS.CF_API_TOKEN}` }], result: null }, 401),
  cfDown: () => json({ success: false, errors: [{ code: 3040, message: 'Capacity temporarily exceeded, please try again.' }], result: {} }, 429),
  hangs: () => null,
};
export const fake = { ...works };
/** What was asked: { who, file, language, left }. `left`: the one who asked went away before the answer. */
export const asked = [];
export const names = () => asked.map((a) => a.who).join(' ');

const server = http.createServer(async (req, res) => {
  const pieces = []; for await (const p of req) pieces.push(p);
  const bytes = Buffer.concat(pieces), type = req.headers['content-type'];
  const one = { left: false };
  if (req.url === '/groq/openai/v1/audio/transcriptions') {
    assert.equal(req.headers.authorization, `Bearer ${KEYS.GROQ_API_KEY}`);
    const form = await new Response(bytes, { headers: { 'content-type': type } }).formData(), file = form.get('file');
    assert.deepEqual([form.get('model'), form.get('response_format'), file.name, file.type], ['whisper-large-v3-turbo', 'verbose_json', 'recording.mp3', 'audio/mpeg']);
    Object.assign(one, { who: 'groq', file: Buffer.from(await file.arrayBuffer()), language: form.get('language') });
  } else {
    assert.equal(req.url, `/cloudflare/client/v4/accounts/${KEYS.CF_ACCOUNT_ID}/ai/run/@cf/openai/whisper-large-v3-turbo`);
    assert.equal(req.headers.authorization, `Bearer ${KEYS.CF_API_TOKEN}`); assert.equal(type, 'application/json');
    const { audio, language = null, ...more } = JSON.parse(bytes.toString()); assert.deepEqual(more, {});
    Object.assign(one, { who: 'cloudflare', file: Buffer.from(audio, 'base64'), language });
  }
  asked.push(one);
  res.once('close', () => { one.left = !res.writableFinished; });
  const answer = await fake[one.who](one);
  if (answer) { res.writeHead(answer.status, { 'content-type': 'application/json', ...answer.headers }); res.end(answer.body); }
});
await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
after(() => { server.closeAllConnections(); server.close(); });
const here = `http://127.0.0.1:${server.address().port}`;
const real = globalThis.fetch;
globalThis.fetch = (address, init) => {
  const url = String(address).replace('https://api.groq.com', `${here}/groq`).replace('https://api.cloudflare.com', `${here}/cloudflare`);
  assert.ok(url.startsWith('http://127.0.0.1'), `nobody else is asked, and not ${url}`);
  return real(url, init);
};

// ── Recordings ─────────────────────────────────────────────────
/** A tone of so many seconds, as a WAV. */
export function wav(seconds, rate = 8000) {
  const sound = Buffer.alloc(Math.round(seconds * rate)), head = Buffer.alloc(44);
  for (let i = 0; i < sound.length; i += 1) sound[i] = 128 + ((i >> 3) & 1 ? 40 : -40);
  head.write('RIFF', 0); head.writeUInt32LE(36 + sound.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate, 28); head.writeUInt16LE(1, 32); head.writeUInt16LE(8, 34); head.write('data', 36); head.writeUInt32LE(sound.length, 40);
  return Buffer.concat([head, sound]);
}
export const asUrl = (bytes, type = 'audio/wav') => `data:${type};base64,${bytes.toString('base64')}`;

// ── The API ────────────────────────────────────────────────────
const stand = await import('../studio/stand.mjs');
export const { ask, root } = stand;
const { signVaultToken } = await import('../../services/auth/vault.js');
/** Who the owner is on the day of a test. */
export const owner = () => ({ authorization: `Bearer ${signVaultToken()}` });
const { db } = await import('../../services/aiVideo/db.js');
const { take, usedNow } = await import('../../services/swarm/rateLimit.js');
export const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
let now = 0;
test.mock.method(Date, 'now', () => now);
export const later = (ms) => { now += ms; };
/** So much of a share is used up already. */
export const used = (name, ms, cost) => take([{ name, ms, limit: Infinity, cost }]);
export const count = (name, ms) => usedNow(name, ms);

// Every test begins on a day of its own, at noon, so that nothing is counted and nobody rests.
let day = Date.parse('2027-03-01T12:00:00Z');
beforeEach(() => { day += 2 * DAY; now = day; db.prepare('DELETE FROM swarm_rate').run(); Object.assign(fake, works); asked.length = 0; log.length = 0; });

/** What the page sends. */
export const stt = (bytes, { language = '', type, ...who } = {}) => ask('POST', '/stt', who, { dataUrl: asUrl(bytes, type), language });
