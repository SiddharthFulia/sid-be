// POST /api/ai/scene: whatever a model writes ends in a scene or in a sentence.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { TECHNICAL, answers, asked, refused, webPage } from './models.mjs';

process.env.ASSIST_PER_MINUTE = '1000';
const { default: ai } = await import('../../routes/ai/index.js');
const app = express().use(express.json()).use('/', ai);
const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
test.after(() => server.close());

const shape = (i) => ({ geometry: 'capsule', args: [0.5, 1.4, 8, 16], position: [0, i, 0], rotation: [0, 0, 0], scale: [1, 1, 1], material: { color: '#1b5e20', emissive: '#000000', emissiveIntensity: 0.4, wireframe: false, roughness: 0.4, metalness: 0.3 }, animation: 'float' });
const made = (n) => ({ background: '#06060a', lights: [{ type: 'ambient', color: '#ffffff', intensity: 1, position: [0, 0, 0] }], meshes: Array.from({ length: n }, (_, i) => shape(i)) });
const lines = JSON.stringify(made(8), null, 2).split('\n');
const ends = lines.flatMap((l, i) => (l === '    },' ? [i] : []));          // the line each shape ends on
/** Cut off inside the shape after the n-th, the way the reported scene was. */
const cutAfter = (n) => [...lines.slice(0, ends[n - 1] + 1), '    {', '      "geometry": "co'].join('\n');

const ask = async (body) => {
  asked.length = 0;
  const res = await fetch(`http://127.0.0.1:${server.address().port}/ai/scene`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const answer = await res.json();
  if (!res.ok) assert.doesNotMatch(answer.message, TECHNICAL);
  return { http: res.status, times: asked.length, message: answer.message, scene: answer.data?.scene, shapes: answer.data?.scene.meshes.length };
};
const scene = (...given) => { answers.splice(0, Infinity, ...given); return ask({ prompt: 'a coiled dragon' }); };
const is = async (given, want) => { const got = await scene(...given); assert.deepEqual([got.http, got.times, got.shapes], want, got.message); return got; };

test('the fault as it was reported', () => {
  const text = cutAfter(6);
  assert.throws(() => JSON.parse(text.match(/\{[\s\S]*\}/)[0]), { name: 'SyntaxError', message: /^Expected ',' or '\]' after array element in JSON at position \d+ \(line \d+ column 6\)$/ });
});

test('a good answer: asked once, for JSON, with room for sixteen shapes', async () => {
  const { scene: got } = await is([JSON.stringify(made(8))], [200, 1, 8]);
  assert.deepEqual(got, made(8));
  const [q] = asked;
  assert.deepEqual([q.model, q.response_format, q.reasoning_effort, q.max_tokens], ['openai/gpt-oss-120b', { type: 'json_object' }, 'low', 4500]);
  assert.match(q.messages[0].content, /JSON/);
  assert.equal(q.messages.at(-1).content, 'a coiled dragon');
});

test('a missing comma, a fence, a comment, a wrapper', async () => {
  const noComma = lines.map((l, i) => (i === ends[2] ? '    }' : l)).join('\n');
  assert.throws(() => JSON.parse(noComma));
  await is([noComma], [200, 1, 8]);
  await is([`Here you go:\n\`\`\`json\n${lines.join('\n')}\n\`\`\``], [200, 1, 8]);
  await is([lines.join('\n').replace('"meshes": [', '"meshes": [ // the body')], [200, 1, 8]);
  await is([JSON.stringify({ scene: made(5) })], [200, 1, 5]);
});

test('a cut-off answer keeps its finished shapes', async () => {
  await is([{ text: cutAfter(6), finish: 'length' }], [200, 1, 6]);
  await is([refused({ message: "Failed to generate JSON. See 'failed_generation'.", code: 'json_validate_failed', failed_generation: cutAfter(6) })], [200, 1, 6]);
});

test('cut off after two shapes: asked once more, the two are kept in reserve', async () => {
  const early = { text: cutAfter(2), finish: 'length' };
  await is([early, JSON.stringify(made(7))], [200, 2, 7]);
  assert.deepEqual([asked[1].model !== asked[0].model, asked[1].stream], [true, true]);
  await is([early, 'I am sorry.', 'I am sorry.'], [200, 2, 2]);
});

test('unusable answers are asked for once more, then a sentence', async () => {
  for (const bad of ['I would rather tell you a story.', '', '{}', '{"meshes":[]}', '{"meshes":"none"}', '{"meshes":[1,null,"box",[],{"color":"red"}]}', '[]', webPage(), webPage(500), refused({ message: 'Bad request' })]) {
    const again = bad instanceof Response ? bad.clone() : bad;
    await is([bad, JSON.stringify(made(6))], [200, 2, 6]);
    if (typeof again === 'string' && again) assert.match((await is([again, again], [502, 2, undefined])).message, /could not be read\. Try again/);
  }
});

test('nobody answers: a sentence that says so', async () => {
  const gone = await scene();
  assert.deepEqual([gone.http, gone.message], [503, 'The builder did not answer. Try again in a minute.']);
  const busy = await scene(refused({ message: 'Rate limit reached for model `openai/gpt-oss-120b` in organization `org_1`' }, 429));
  assert.deepEqual([busy.http, busy.message], [429, 'Too many people are building just now. Wait a minute, then try again.']);
});

test('limits: words, shapes and lights', async () => {
  assert.equal((await ask({})).http, 400);
  assert.equal((await ask({ prompt: '   ' })).http, 400);
  assert.equal((await ask({ prompt: { a: 1 } })).http, 400);
  const long = await ask({ prompt: 'x'.repeat(1001) });
  assert.deepEqual([long.http, long.times], [400, 0]);
  const { scene: got } = await scene(JSON.stringify({ ...made(40), lights: Array(9).fill(made(1).lights[0]) }));
  assert.deepEqual([got.meshes.length, got.lights.length], [16, 4]);
});
