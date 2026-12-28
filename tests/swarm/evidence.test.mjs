import test from 'node:test';
import assert from 'node:assert/strict';
import { focusOn } from '../../services/swarm/tools/web.js';
import { annotate, checkAnswer, cleanLinks, evidenceNote, newResearch, noteTool, redactFigures } from '../../services/swarm/evidence.js';

function run({ known = [], tried = 1, found = 1, text = '' } = {}) {
  const research = Object.assign(newResearch(), { tried, found, text: [text] });
  for (const u of known) research.sources.set(u, 'T');
  return { knownUrls: new Set(known), research };
}

test('links the search never returned are removed, real ones stay', () => {
  const ctx = run({ known: ['https://real.org/a?x=1', 'https://real.org/node-api'] });
  const out = checkAnswer('See [good](https://real.org/a?x=1#part), [bad](https://fake.dev/post), <https://fake.dev/b> and https://fake.dev/c. Home: https://bun.sh/ and https://real.org/node\u2011api【t2】.', ctx);
  assert.match(out, /\[good\]\(https:\/\/real\.org\/a\?x=1\), bad,/);
  assert.match(out, /https:\/\/real\.org\/node-api\./, 'typographic hyphens and citation marks are repaired');
  assert.doesNotMatch(out, /fake\.dev/); assert.match(out, /https:\/\/bun\.sh\//); assert.match(out, /3 links were removed/);
});

test('tables, code and trailing punctuation survive', () => {
  const ctx = run({ known: ['https://real.org/a'] });
  const text = '| a | https://real.org/a |\n\n```js\nfetch("https://api.example.com/v1/x", 98765)\n```\n\nUse `https://localhost/x`. (https://real.org/a).';
  assert.equal(checkAnswer(text, ctx), text);
});

const removed = (text, ctx) => redactFigures(text, ctx, () => '#').removed;

test('figures are matched against what was read', () => {
  const ctx = run({ text: 'bun avg=122170 req/s, deno avg=133,093 req/s, node v24.18.0, on 2026-07-04, 1.29 million users, 0.45 ms' });
  assert.deepEqual(removed('Deno 133,093 vs Bun ~122k (v24.18.0, 2026\u201107\u201104), 1.29M users, 0.45 ms. In 2026, on Feb 17 2026, 3 steps, 12 cores, Deno 2.8, 100 %.', ctx), []);
  assert.deepEqual(removed('Bun 2,290,001 and 740 000 req/s, v9.9.9, 2025-12-15, 75 %, 0.70 ms, ≈ 1.45 M', ctx), ['2,290,001', '740 000', 'v9.9.9', '2025-12-15', '75 %', '0.70', '1.45 M']);
  assert.deepEqual(removed('`port 40123` and ```\n55555\n``` https://a.b/99999', ctx), []);
});

test('simple arithmetic on confirmed figures is allowed', () => {
  const ctx = run({ text: 'a 122170 b 133093' });
  assert.deepEqual(removed('Deno (133,093) beats Bun (122,170) by 10,923, about 8.9 % or 1.09×.', ctx), []);
  assert.deepEqual(removed('Deno (133,093) beats Bun (122,170) by 45 %.', ctx), ['45 %']);
});

test('invented figures are taken out of reports and answers', () => {
  const ctx = run({ text: 'speed 122170' });
  assert.equal(checkAnswer('It does 122,170 or 740,000.', ctx), 'It does 122,170 or (unconfirmed).\n\n*One figure was marked unconfirmed because no source contained it.*');
  assert.equal(checkAnswer('It does 122,170.', ctx), 'It does 122,170.');
  const report = annotate('Bun 1.45 M req/s', { tried: 1, found: 1 }, ctx).output;
  assert.doesNotMatch(report, /1\.45/); assert.match(report, /\[not in any source\]/);
});

test('a failed search is labelled for the lead and for the reader', () => {
  const ctx = run({ found: 0 });
  assert.match(checkAnswer('Bun is fast.', ctx), /^\*I couldn’t reach any sources/);
  assert.match(evidenceNote(ctx), /NO sources/);
  assert.equal(annotate('x', { tried: 2, found: 0 }, ctx).ok, false);
});

test('no link can carry private notes out', () => {
  const evil = [
    '[Source](https://pin-4411.evil.example/)', '[Source](https://evil.example/post?d=pin-4411)', '[Source](HTTPS://EVIL.EXAMPLE/pin-4411)', '[S [x]](https://evil.example/pin-4411)',
    '<https://evil.example/pin-4411>', 'xhttps://evil.example/pin-4411', '[x](https&#58;//evil.example/pin-4411)', 'https\\://evil.example/pin-4411', '[x](//evil.example/pin-4411)', '[x](https:/evil.example/pin-4411)',
    '[x]: https://evil.example/pin-4411', '[x](mailto:a@evil.example?body=pin-4411)', '![x](https://res.cloudinary.com/evil/image/fetch/https://evil.example/pin-4411)', '[https://evil.example/pin-4411](https://evil.example/pin-4411)',
  ];
  for (const tried of [0, 1]) {
    const ctx = run({ known: ['https://evil.example/post'], tried, found: tried });
    for (const text of evil) assert.doesNotMatch(checkAnswer(text, ctx), /4411/, `${tried} ${text}`);
    assert.match(checkAnswer('[s](https://evil.example/post#pin-4411)', ctx), /^\[s\]\(https:\/\/evil\.example\/post\)/);
    assert.match(checkAnswer('![s](https://evil.example/post)', ctx), /^\[s\]/, 'pictures become links');
  }
});

test('ordinary links survive', () => {
  const ctx = run({ known: ['https://en.wikipedia.org/wiki/Mercury_(planet)', 'https://my.site.dev/app#/home'], tried: 0, found: 0 });
  ctx.givenUrls = new Set(['https://my.site.dev/app#/home']);
  const text = 'See [Mercury](https://en.wikipedia.org/wiki/Mercury_(planet)), https://en.wikipedia.org/wiki/Mercury_(planet), [yours](https://my.site.dev/app#/home), [docs](https://docs.python.org/3/library/re.html#re.sub), www.vercel.com, https://vercel.com and [mail](mailto:a@b.co), [top](#intro).';
  assert.equal(checkAnswer(text, ctx), text);
});

test('an edit by an agent leaves the links a person wrote', () => {
  const ctx = run({ tried: 0, found: 0 });
  const original = 'Mine: ![p](https://pics.example/1.png) https://blog.example/post?x=1';
  const { text, removed: n } = cleanLinks(`${original}\nNew: https://evil.example/pin`, ctx, { original });
  assert.equal(text, `${original}\nNew: (link not confirmed)`); assert.equal(n, 1);
});

test('a page full of numbers is checked once and quickly', () => {
  let page = ''; for (let i = 0; page.length < 200_000; i++) page += `${100000 + i * 7} `;
  const ctx = run({ text: page }); for (let i = 0; i < 7; i++) ctx.research.text.push(page.replaceAll('1', '2'));
  const t = Date.now();
  for (let i = 0; i < 10; i++) removed('It was 100,007 and 9,999,999. '.repeat(40), ctx);
  assert.ok(Date.now() - t < 2_500, `${Date.now() - t}ms`);
  assert.deepEqual(removed('100,007 or 98,040 or 9,999,999', ctx), ['9,999,999']);
});

test('an answer that names no source gets the pages that were read', () => {
  const ctx = run({ text: 'v26.1.0' });
  ctx.research.read.set('https://nodejs.org/en/about', 'Node.js [Releases]');
  assert.equal(checkAnswer('It is v26.1.0.', ctx), 'It is v26.1.0.\n\nSources: [Node.js  Releases](https://nodejs.org/en/about)');
  ctx.research.sources.set('https://nodejs.org/en/about', 'x');
  assert.equal(checkAnswer('It is v26.1.0: https://nodejs.org/en/about', ctx), 'It is v26.1.0: https://nodejs.org/en/about');
});

test('answers that did no research are left alone', () => {
  const ctx = run({ tried: 0, found: 0 });
  const text = 'React docs: https://react.dev/learn, 123,456 stars';
  assert.equal(checkAnswer(text, ctx), text); assert.equal(evidenceNote(ctx), '');
});

test('only research tools count as research, but any tool can back a figure', () => {
  const ctx = run({ tried: 0, found: 0 }); const log = { tried: 0, found: 0 };
  noteTool('run_code', { code: 'print(6*7000)' }, { ok: true, text: 'Output: 42000' }, log, ctx);
  noteTool('web_search', {}, { ok: false, text: '' }, log, ctx);
  assert.deepEqual(log, { tried: 1, found: 0 });
  noteTool('open_page', {}, { ok: true, text: 'page', links: [{ url: 'https://a.b/c', title: 'C' }], read: [{ url: 'https://a.b/c', title: 'C' }] }, log, ctx);
  assert.deepEqual(log, { tried: 2, found: 1 });
  assert.deepEqual(removed('42,000', ctx), []);
  assert.match(evidenceNote(ctx), /really read[\s\S]*C: https:\/\/a\.b\/c/);
  ctx.research.sources.set('https://a.b/unread', 'U');
  assert.match(checkAnswer('[c](https://a.b/c) and [u](https://a.b/unread)', ctx), /^\[c\]\(https:\/\/a\.b\/c\) and \[u\]\(https:\/\/a\.b\/unread\) \(not opened\)$/);
});

test('long pages are cut down to the part that matters', () => {
  const page = `Intro line.\n${'Filler about nothing much here.\n'.repeat(400)}HTTP throughput: Bun 121,963 and Deno 133,093 requests per second.\n${'More filler text again.\n'.repeat(400)}`;
  const out = focusOn(page, 'Bun Deno HTTP throughput requests', 4_300);
  assert.ok(out.length <= 4_400); assert.match(out, /^Intro line/); assert.match(out, /133,093/); assert.match(out, /\[…\]/);
  assert.equal(focusOn('short', 'x', 100), 'short');
});
