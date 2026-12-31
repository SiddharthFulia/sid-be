// A body of nothing but brackets is refused before a parser reads it (helpers/jsonShape.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { isTangled } from '../../helpers/jsonShape.js';

const KB = 1024, MB = 1024 * KB;

for (const [piece, first] of [['[', ''], ['{"a":', ''], ['[],', '['], ['[1,', '']]) for (const bytes of [200 * KB, 50 * MB]) test(`${bytes / KB} KB of ${piece}: a few milliseconds`, () => {
  const body = Buffer.from(first + piece.repeat(Math.floor((bytes - 1) / piece.length)));
  const took = Array.from({ length: 5 }, () => { const from = performance.now(); assert.ok(isTangled(body, { deep: 100, parts: 50_000 })); return performance.now() - from; });
  assert.ok(Math.min(...took) < 10, `${Math.min(...took).toFixed(1)} ms`);
});

test('200 KB that are just not tangled enough take a parser no longer either', () => {
  for (const body of [`[${'['.repeat(98)}${']'.repeat(98)}${`,${'['.repeat(98)}${']'.repeat(98)}`.repeat(500)}]`, `[${'[],'.repeat(24_000)}1]`]) {
    assert.equal(isTangled(Buffer.from(body), { deep: 100, parts: 50_000 }), false);
    const took = Array.from({ length: 5 }, () => { const from = performance.now(); JSON.parse(body); return performance.now() - from; });
    assert.ok(Math.min(...took) < 10, `${body.length} bytes: ${Math.min(...took).toFixed(1)} ms`);
  }
});

test('what stands inside a text is not counted, also after a quotation mark in it', () => {
  const shape = { deep: 3, parts: 6 }, tangled = (value) => isTangled(Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)), shape);
  for (const fine of [{ pgn: '[[[[[[,,,,,,,,,,' }, { a: '\\"[[[[[[', b: '\\\\' }, { a: '\\', b: '[[[[' }, ['ends with \\\\\\"', '{{{{{{'], 'null', '""', '"never closed [[[[[', '']) assert.equal(tangled(fine), false, JSON.stringify(fine));
  for (const bad of [[[[[1]]]], '[[[[', { a: '\\\\', b: [[[1]]] }, [1, 2, 3, 4, 5, 6, 7, 8]]) assert.equal(tangled(bad), true, JSON.stringify(bad));
});
