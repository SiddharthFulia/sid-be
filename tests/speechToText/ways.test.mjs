// Who is asked for the words of a recording, in which order, and what the visitor gets.
import { DAY, HOUR, KEYS, MINUTE, asked, count, fake, later, log, names, root, says, stt, used, wav } from './around.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const SHORT = wav(3);
const FREE = 'The free minutes for recordings are used up for now. Try again in ', ELSE = ', or use “My graphics card” on the audio page.';
/** A sentence for people: nothing of the services in it, and nothing the page would replace (src/lib/aiError.js there). */
const plain = (r) => {
  const all = JSON.stringify(r);
  assert.doesNotMatch(all, /groq|cloudflare|org_|neuron|rate limit|https?:|api key|whisper/i);
  assert.doesNotMatch(r.message, /credits|billing|add a card/i);
  for (const key of Object.values(KEYS)) assert.ok(!all.includes(key) && !log.join('\n').includes(key), 'a key got out');
  assert.deepEqual([r.status, r.data], [false, null]);
};

test('Groq is asked, and the answer has the shape the pages read', async () => {
  const r = await stt(SHORT, { language: 'hi', type: 'audio/wav;codecs=1' });
  assert.equal(r.http, 200, r.message);
  const { elapsedMs, ...data } = r.data;
  assert.equal(typeof elapsedMs, 'number');
  assert.deepEqual(data, {
    text: 'Good morning. How are you?', chunks: [{ text: 'Good morning.', timestamp: [0, 1.5] }, { text: 'How are you?', timestamp: [1.5, 3] }],
    model: 'whisper-large-v3-turbo', provider: 'groq', fellBack: false, languageHonored: true, language: 'hi', bytes: SHORT.length, mime: 'audio/wav',
  });
  assert.deepEqual([names(), asked[0].language], ['groq', 'hi']);
  assert.doesNotMatch(log.join('\n'), /morning/i, 'what somebody said is nobody else\'s business');
});

test('Cloudflare gives the same answer', async () => {
  const first = (await stt(SHORT, { language: 'hi' })).data;
  fake.groq = says.groqDown;
  const second = (await stt(SHORT, { language: 'hi' })).data;
  assert.deepEqual(second, { ...first, provider: 'cloudflare', fellBack: true });
  assert.deepEqual([names(), asked[2].language], ['groq groq cloudflare', 'hi']);
});

test('a language nobody has is not passed on, and without one the service finds out', async () => {
  for (const language of ['', 'by ear', { no: 1 }, null]) {
    const { data } = await stt(SHORT, { language });
    assert.deepEqual([data.languageHonored, asked.at(-1).language], [false, null]);
  }
  assert.equal((await stt(SHORT, { language: ' HI ' })).data.language, 'hi');
});

test('Groq is full: Cloudflare takes over, and Groq is left alone for as long as it says', async () => {
  fake.groq = says.groqFull(330);
  assert.equal((await stt(SHORT)).data.provider, 'cloudflare');
  later(329_000); await stt(SHORT);
  assert.equal(names(), 'groq cloudflare cloudflare');
  later(1_001); await stt(SHORT);
  assert.equal(names(), 'groq cloudflare cloudflare groq cloudflare');
});

for (const [what, answer, rest] of [['refuses the key', says.groqNoKey, 10 * MINUTE], ['is down', says.groqDown, 30_000], ['cannot read it', says.groqUnreadable, 0]]) test(`Groq ${what}: Cloudflare takes over`, async () => {
  fake.groq = answer;
  assert.equal((await stt(SHORT)).data.provider, 'cloudflare');
  if (rest) { later(rest - 1); await stt(SHORT); assert.equal(names(), 'groq cloudflare cloudflare'); later(2); }
  asked.length = 0; await stt(SHORT);
  assert.equal(names(), 'groq cloudflare', 'then Groq is asked again');
});

test('Groq says nothing at all: Cloudflare takes over, and the work Groq may have done stays counted', async (t) => {
  fake.groq = says.hangs;
  t.mock.method(AbortSignal, 'timeout', () => { const c = new AbortController(); setTimeout(() => c.abort(new DOMException('too late', 'TimeoutError')), 400); return c.signal; });
  assert.equal((await stt(SHORT)).data.provider, 'cloudflare');
  assert.deepEqual([asked[0].left, count('listen:groq', DAY)], [true, 1]);
});

test('an answer without a text is none', async () => {
  fake.groq = () => ({ status: 200, body: '{"segments":[]}' });
  assert.equal((await stt(SHORT)).data.provider, 'cloudflare');
  fake.groq = () => ({ status: 200, body: '<html>' });
  assert.equal((await stt(SHORT)).data.provider, 'cloudflare');
});

test('silence is an answer: no words, and nobody else is asked', async () => {
  fake.groq = () => ({ status: 200, body: '{"text":"","segments":[]}' });
  const { data } = await stt(SHORT);
  assert.deepEqual([data.text, data.chunks, names()], ['', [], 'groq']);
});

test('both are full: a sentence that says when to come back, and nobody is asked again before', async () => {
  fake.groq = says.groqFull(25 * 60); fake.cloudflare = says.cfFull;
  const r = await stt(SHORT); plain(r);
  assert.deepEqual([r.http, r.code, r.message, r.retryAfterMs], [429, 'USED_UP', `${FREE}25 minutes${ELSE}`, 25 * MINUTE]);
  later(5 * MINUTE);
  const again = await stt(SHORT); plain(again);
  assert.deepEqual([names(), again.message], ['groq cloudflare', `${FREE}20 minutes${ELSE}`]);
});

test('the free day of Cloudflare begins at midnight UTC', async () => {
  fake.cloudflare = says.cfFull; fake.groq = says.groqNoKey;
  later(11 * HOUR + 50 * MINUTE);
  const r = await stt(SHORT);
  assert.equal(r.message, `${FREE}10 minutes${ELSE}`);
});

test('our own shares are used up: the same sentence, and neither is asked', async () => {
  used('listen:groq:seconds', HOUR, 1800); used('listen:cloudflare:seconds', DAY, 3600);
  const r = await stt(SHORT); plain(r);
  assert.deepEqual([r.http, r.code, r.message, names()], [429, 'USED_UP', `${FREE}an hour${ELSE}`, '']);
});

test('one is busy, the other full: a moment is enough', async () => {
  fake.groq = says.groqDown; fake.cloudflare = says.cfFull;
  const r = await stt(SHORT); plain(r);
  assert.deepEqual([r.http, r.code, r.message], [503, 'BUSY', `Recordings can't be written down at this moment. Try again in a minute${ELSE}`]);
});

test('no key works: no promise of a later time', async () => {
  fake.groq = says.groqNoKey; fake.cloudflare = says.cfNoKey;
  const r = await stt(SHORT); plain(r);
  assert.deepEqual([r.http, r.code, r.message, r.retryAfterMs], [503, 'OFF', 'Recordings can\'t be written down here right now. Please use “My graphics card” on the audio page.', undefined]);
});

test('neither can read it', async () => {
  fake.groq = says.groqUnreadable; fake.cloudflare = () => ({ status: 400, body: '{"errors":[{"code":5004,"message":"Invalid data type"}]}' });
  const r = await stt(SHORT); plain(r);
  assert.deepEqual([r.http, r.code], [502, 'NO_WORDS']);
});

test('who leaves the page ends the question, and the next service is not asked for nobody', async () => {
  fake.groq = says.hangs;
  const leave = new AbortController();
  const sent = fetch(`${root()}/stt`, { method: 'POST', signal: leave.signal, headers: { 'content-type': 'application/json', 'x-real-ip': '198.18.77.7' }, body: JSON.stringify({ dataUrl: `data:audio/wav;base64,${SHORT.toString('base64')}` }) }).catch((err) => err.name);
  const until = async (ready) => { for (let i = 0; i < 200 && !ready(); i += 1) await new Promise((next) => { setTimeout(next, 25); }); assert.ok(ready()); };
  await until(() => asked.length);
  leave.abort();
  assert.equal(await sent, 'AbortError');
  await until(() => asked[0].left);
  await new Promise((next) => { setTimeout(next, 100); });
  assert.equal(names(), 'groq');
  assert.doesNotMatch(log.join('\n'), /failed|busy/i);
  fake.groq = says.groqDown; assert.equal((await stt(SHORT)).data.provider, 'cloudflare'); assert.equal(names(), 'groq groq cloudflare', 'and Groq is not blamed for it');
});
