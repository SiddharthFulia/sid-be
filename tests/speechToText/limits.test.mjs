// The shares of this site at Groq and Cloudflare, and the one of a visitor (services/speechToText/limits.js).
import { DAY, HOUR, MINUTE, count, fake, later, names, owner, says, stt, used, wav } from './around.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const provider = async (bytes, who) => { const r = await stt(bytes, who); return r.data?.provider ?? r.code; };

test('Groq: ten recordings a minute, then Cloudflare until the next one', async () => {
  for (let i = 0; i < 10; i += 1) assert.equal(await provider(wav(1)), 'groq', `number ${i + 1}`);
  assert.equal(await provider(wav(1)), 'cloudflare');
  later(MINUTE);
  assert.equal(await provider(wav(1)), 'groq');
});

test('Groq: a hundred recordings a day', async () => {
  used('listen:groq', DAY, 99);
  assert.deepEqual([await provider(wav(1)), await provider(wav(1))], ['groq', 'cloudflare']);
  later(DAY);
  assert.equal(await provider(wav(1)), 'groq');
});

test('Groq: half an hour of sound in an hour', async () => {
  used('listen:groq:seconds', HOUR, 1800 - 40);
  assert.deepEqual([await provider(wav(41)), await provider(wav(40)), await provider(wav(1))], ['cloudflare', 'groq', 'cloudflare']);
  later(HOUR);
  assert.equal(await provider(wav(1)), 'groq');
});

test('Groq: two hours of sound a day', async () => {
  used('listen:groq:seconds', DAY, 7200 - 40);
  assert.deepEqual([await provider(wav(41)), await provider(wav(40)), await provider(wav(1))], ['cloudflare', 'groq', 'cloudflare']);
  later(HOUR);
  assert.equal(await provider(wav(1)), 'cloudflare');
});

test('Groq counts a short one as ten seconds, Cloudflare as what it is', async () => {
  await stt(wav(1)); await stt(wav(13));
  assert.equal(count('listen:groq:seconds', DAY), 10 + 13);
  fake.groq = says.groqDown; await stt(wav(1));
  assert.equal(count('listen:cloudflare:seconds', DAY), 1);
});

test('Cloudflare: an hour of sound a day, the rest of its free day is for the chat and the pictures', async () => {
  used('listen:groq', DAY, 100); used('listen:cloudflare:seconds', DAY, 3600 - 20);
  assert.deepEqual([await provider(wav(21)), await provider(wav(20)), await provider(wav(1))], ['USED_UP', 'cloudflare', 'USED_UP']);
  later(DAY);
  assert.equal(await provider(wav(1)), 'groq');
});

test('many at the same moment do not go over it', async () => {
  used('listen:groq:seconds', HOUR, 1800 - 20); used('listen:cloudflare:seconds', DAY, 3600 - 2);
  const works = fake.groq;
  fake.groq = async () => { await new Promise((next) => { setTimeout(next, 150); }); return works(); };
  const all = await Promise.all(Array.from({ length: 6 }, () => provider(wav(1))));
  assert.deepEqual(all.sort(), ['USED_UP', 'USED_UP', 'cloudflare', 'cloudflare', 'groq', 'groq']);
});

test('what a service did not do is given back', async () => {
  fake.groq = says.groqDown; fake.cloudflare = says.cfDown;
  const ada = { 'x-real-ip': '198.18.90.1' };
  assert.equal(await provider(wav(5), ada), 'BUSY');
  assert.ok(names() === 'groq cloudflare');
  for (const [name, ms] of [['listen:groq', MINUTE], ['listen:groq', DAY], ['listen:groq:seconds', HOUR], ['listen:groq:seconds', DAY], ['listen:cloudflare:seconds', DAY]]) assert.equal(count(name, ms), 0, `${name} ${ms}`);
});

test('a visitor has an hour of sound a day, the next one too, and the owner has no such limit', async () => {
  const { ipHash } = await import('../../services/swarm/workspace.js');
  const ada = { 'x-real-ip': '198.18.91.1' }, ben = { 'x-real-ip': '198.18.91.2' }, name = `listen:ip:${ipHash({ headers: ada, socket: { remoteAddress: '127.0.0.1' } })}:seconds`;
  await stt(wav(5), ada); assert.equal(count(name, DAY), 5);
  used(name, DAY, 3590);
  const r = await stt(wav(6), ada);
  assert.deepEqual([r.http, r.code, r.message], [429, 'RATE_LIMIT', 'At most 60 minutes of sound can be written down in a day. Try again in 12 hours.']);
  assert.equal(names(), 'groq', 'nobody is asked for it');
  assert.deepEqual([await provider(wav(6), ben), await provider(wav(6), { ...ada, ...owner() }), await provider(wav(5), ada)], ['groq', 'groq', 'groq']);
  later(DAY);
  fake.groq = says.groqDown; fake.cloudflare = says.cfDown;
  assert.equal(await provider(wav(5), ada), 'BUSY'); assert.equal(count(name, DAY), 0, 'without words nothing is counted');
});
