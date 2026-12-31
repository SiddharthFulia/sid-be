// The voices have so many letters a day for everybody. No service is asked here.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

process.env.GOOGLE_TTS_KEY = 'made-up';
const { textToSpeech } = await import('../../services/huggingface.js');

test('the letters of a day are used up, and the next day begins with all of them', async () => {
  const MINUTE = 60_000, midnight = new Date(2027, 0, 4).getTime();
  mock.method(globalThis, 'fetch', async () => Response.json({ audioContent: 'AAAA' }));
  mock.timers.enable({ apis: ['Date'], now: midnight + 8 * 60 * MINUTE });
  const speak = () => textToSpeech('x'.repeat(200));
  for (let i = 0; i < 250; i += 1) { if (i % 10 === 0) mock.timers.tick(MINUTE + 1); await speak(); }
  mock.timers.tick(MINUTE + 1);
  await assert.rejects(speak, { status: 429, message: 'The voices have no more words for today. They start again at midnight UTC.' });
  mock.timers.setTime(new Date(2027, 0, 5).getTime() + MINUTE);
  assert.equal((await speak()).dailyUsed, 200);
  mock.reset();
});
