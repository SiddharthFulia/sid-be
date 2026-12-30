// What a model says about a room, good or broken, ends in a reading that the page can show.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { TECHNICAL, answers, asked, webPage } from '../ai3d/models.mjs';

const { critiqueRoom } = await import('../../services/aiVideo/roomCritique.js');
const seen = { detected: [{ label: 'Couch', conf: 0.9, stability: 1 }], spaceGapPct: 55 };
const good = { roomType: 'Living room', toneNotes: ['warm light', 'calm colours'], missing: [{ label: 'Floor lamp', why: 'The corner is dark' }, { label: 'Plant', why: 'Nothing green yet' }] };
const read = async (...given) => { asked.length = 0; answers.splice(0, Infinity, ...given); return critiqueRoom(seen); };

test('good, in a fence, with a comma missing', async () => {
  const text = JSON.stringify(good, null, 2);
  for (const answer of [text, `\`\`\`json\n${text}\n\`\`\``, text.replace('},', '}')]) assert.deepEqual(await read(answer), good);
  assert.deepEqual([asked[0].response_format, asked.length], [{ type: 'json_object' }, 1]);
});

test('cut off: the finished suggestion stays', async () => {
  const text = JSON.stringify(good, null, 2);
  const got = await read({ text: text.slice(0, text.indexOf('Nothing green')), finish: 'length' });
  assert.deepEqual(got, { ...good, missing: good.missing.slice(0, 1) });
});

test('fields of another kind never reach the page', async () => {
  const got = await read(JSON.stringify({ roomType: { a: 1 }, toneNotes: 'warm', missing: [null, 'Lamp', { label: { x: 1 } }, { label: 'Rug', why: ['x'] }, { label: 'Rug', why: 'again' }, ...Array.from({ length: 9 }, (_, i) => ({ label: `Thing ${i}`, why: 'w'.repeat(500) }))] }));
  assert.deepEqual([got.roomType, got.toneNotes, got.missing.length, got.missing[0]], ['Indoor space', [], 6, { label: 'Rug', why: '' }]);
  assert.ok(got.missing[1].why.length <= 140);
});

test('unusable twice: general ideas in plain words', async () => {
  for (const bad of ['I am sorry.', '{"missing":[]}', webPage(), undefined]) {
    const got = await read(bad, bad instanceof Response ? webPage() : bad);
    assert.equal(got.missing.length, 3);
    assert.doesNotMatch(JSON.stringify([got.roomType, got.toneNotes]), TECHNICAL);
  }
});
