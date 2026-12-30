// The reader for what language models write (helpers/looseJson.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readJson } from '../../helpers/looseJson.js';

const whole = (text, value) => assert.deepEqual(readJson(text), { value, whole: true }, text);
const cut = (text, value) => assert.deepEqual(readJson(text), { value, whole: false }, text);

test('good JSON stays as it is', () => {
  const value = { a: [1, -2.5, 3e2, true, false, null], b: { c: 'x "y" \\ é \n' }, d: '' };
  whole(JSON.stringify(value), value);
  whole(JSON.stringify(value, null, 2), value);
});

test('fences, words around it, comments and other quotes', () => {
  whole('```json\n{"a":1}\n```', { a: 1 });
  whole('Sure {here} it is:\n{"a":[1]} Enjoy {it}!', { a: [1] });
  whole('{ // first\n "a": 1, /* second */ "b": 2 }', { a: 1, b: 2 });
  whole("{a: 'x', b: True, c: None, d: #ff0000, e: .5, f: +1}", { a: 'x', b: true, c: null, d: '#ff0000', e: 0.5, f: 1 });
  whole('{"a":"http://x.example/*y*/ // z"}', { a: 'http://x.example/*y*/ // z' });
});

test('a comma too many or missing, a bracket forgotten', () => {
  whole('{"a":[1,2,],}', { a: [1, 2] });
  whole('{"a":[{"x":1}\n{"x":2}] "b":[1 2]}', { a: [{ x: 1 }, { x: 2 }], b: [1, 2] });
  whole('{"a":[{"x":1},{"x":2}, "b":3}', { a: [{ x: 1 }, { x: 2 }, 'b', 3] });
  whole('{"a":[{"x":1,{"x":2}]}', { a: [{ x: 1 }, { x: 2 }] });
});

test('cut off at every single character: finished items are kept, half ones never', () => {
  const text = JSON.stringify({ note: 'two, "or" three', list: [{ id: 1, at: [0, 1, 2] }, { id: 2, at: [3, 4, 5] }, { id: 3, at: [6, 7, 8] }] }, null, 2);
  const all = JSON.parse(text).list;
  let most = 0;
  for (let n = 0; n < text.length; n += 1) {
    const got = readJson(text.slice(0, n));
    if (!got) continue;
    assert.equal(got.whole, false, `at ${n}`);
    const { list = [] } = got.value;
    assert.deepEqual(list, all.slice(0, list.length), `at ${n}`);
    assert.ok(list.length >= most, `at ${n}`); most = list.length;
  }
  assert.equal(most, 3);
  cut('{"a":[1,2,3', { a: [1, 2] });
});

test('nothing to read', () => {
  for (const text of ['', '   ', 'I am sorry.', '[1,2]', '{}', '{', '<html><style>a{}</style></html>', null, undefined, 7]) assert.equal(readJson(text), null, String(text));
});

test('hostile text is read quickly and changes nothing', () => {
  const started = Date.now();
  for (const text of ['{'.repeat(3e5), '{"a":'.repeat(6e4), `{"a":[${'['.repeat(3e5)}`, '{a'.repeat(1e5), `{"a":[${'/*'.repeat(1e5)}`, `{"a":[${';'.repeat(3e5)}`, `{"a":"${'\\'.repeat(3e5)}`]) readJson(text);
  assert.ok(Date.now() - started < 3_000);
  const { value } = readJson("{'__proto__': {'bad': 1}, 'a': 1}");
  assert.equal(value.bad, undefined);
  assert.equal({}.bad, undefined);
});
