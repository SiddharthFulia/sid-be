import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BAGS, COLOURS, HATS, PEOPLE, WHO, WINS, anyLook, cleanLook, colourOf } from '../../services/rooms/shared/look.js';
import { random } from '../../services/rooms/shared/math.js';

const isLook = (l) => {
  assert.deepEqual(Object.keys(l), ['who', 'skin', 'hair', 'top', 'legs', 'shoes', 'hat', 'bag', 'win']);
  assert.ok(WHO.includes(l.who) && HATS.includes(l.hat) && BAGS.includes(l.bag) && WINS.includes(l.win));
  for (const part of Object.keys(COLOURS)) assert.match(colourOf(l, part), /^#[0-9a-f]{6}$/);
  assert.ok(JSON.stringify(l).length < 200);
};

test('whatever comes in, a look comes out and nothing throws', () => {
  const odd = [undefined, null, 0, NaN, '', 'ines', [], [1, 2], {}, () => 1, Symbol('x'), 5n, true, new Date(),
    { who: 'nobody' }, { who: '__proto__' }, { who: 'constructor' }, { who: {} }, { who: ['ines'] },
    { skin: -1 }, { skin: 1.5 }, { skin: 1e9 }, { skin: '3' }, { skin: NaN }, { hat: 'toString' }, { bag: 7 }, { win: null },
    Object.create(null), { who: 'ines', more: 'x'.repeat(5000) }];
  for (const x of odd) isLook(cleanLook(x));
});

test('a good look stays as it is, and cleaning twice changes nothing', () => {
  const look = { who: 'marta', skin: 3, hair: 8, top: 15, legs: 1, shoes: 4, hat: 'own', bag: 'wings', win: 'flip' };
  assert.deepEqual(cleanLook(look), look);
  for (const x of [{}, { who: 'lin', hat: 'own' }, look]) assert.deepEqual(cleanLook(cleanLook(x)), cleanLook(x));
});

test('who has no hat or bag of their own wears none in its place', () => {
  for (const who of WHO) {
    const l = cleanLook({ who });
    assert.equal(l.hat, PEOPLE[who].hat ? 'own' : 'none');
    assert.equal(l.bag, PEOPLE[who].bag ? 'own' : 'none');
  }
});

test('any look is a clean one, the same numbers give the same, and there are many different ones', () => {
  const some = (seed) => { const box = { rand: seed }; return anyLook(() => random(box)); };
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const l = some(i);
    isLook(l);
    assert.deepEqual(l, cleanLook(l));
    assert.deepEqual(l, some(i));
    seen.add(JSON.stringify(l));
  }
  assert.ok(seen.size > 1900);
  assert.equal(new Set([...seen].map((t) => JSON.parse(t).who)).size, WHO.length);
});
