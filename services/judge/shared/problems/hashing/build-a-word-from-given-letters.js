// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LETTERS = { letters: 'a-z', lettersSay: 'only small letters from a to z' }
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'canLay',
    takes: {
      box: { type: 'string', label: 'Letters in the box', ...LETTERS, least: 1, upTo: 50000, most: 12 },
      sign: { type: 'string', label: 'Word for the sign', ...LETTERS, least: 1, upTo: 50000, most: 9 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { box: 'spoonteas', sign: 'stoop' }, out: true, why: 'The box has two s, two o, one t and one p. The sign needs one s, one t, two o and one p, so it can be laid.' },
    { in: { box: 'planet', sign: 'apple' }, out: false, why: 'Every letter of apple is in the box, but p only once. The sign needs it twice.' },
    { in: { box: 'cat', sign: 'coat' }, out: false, why: 'There is no o in the box.' },
  ],
  cases: [
    { name: 'One letter, the right one', in: { box: 'k', sign: 'k' } },
    { name: 'One letter, the wrong one', in: { box: 'k', sign: 'm' } },
    { name: 'The box is the sign turned around', in: { box: 'nomel', sign: 'lemon' } },
    { name: 'The sign is longer than the box', in: { box: 'aab', sign: 'aabb' } },
    { name: 'One letter many times, one too few', in: { box: 'zzzz', sign: 'zzzzz' } },
    { name: 'The missing piece is needed last', in: { box: 'markets', sign: 'streets' } },
    { name: 'Enough letters, but the wrong ones', in: { box: 'aaaaaaaa', sign: 'ab' } },
    { name: 'The letters lie in another order', in: { box: 'odor', sign: 'door' } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 9)) {
    const abc = 'abcdefghijklmnopqrstuvwxyz', few = n > 9 ? abc : abc.slice(0, r.int(2, 6)), sign = [...r.word(n, few)]
    const spare = [...r.word(r.int(1, n > 9 ? n : 3), few)]
    // Half of the time a piece is taken out of the box again
    const box = r.shuffle([...sign, ...spare])
    if (r.chance(0.5)) box.splice(box.indexOf(r.pick(sign)), n > 9 ? 1 : r.int(1, 3))
    return { box: (box.length ? box : [...'a']).slice(0, n > 9 ? n : 12).join(''), sign: sign.join('') }
  },
  worst: (n) => ({ box: 'b'.repeat(Math.floor(n / 2)) + 'a'.repeat(n - Math.floor(n / 2)), sign: 'a'.repeat(n - Math.floor(n / 2)) }),
  approaches: [{ code: { js: `
function canLay(box, sign) {
  const stock = new Map();
  for (const c of box) {
    stock.set(c, (stock.get(c) ?? 0) + 1);    //@ count
  }
  for (const c of sign) {
    const left = stock.get(c) ?? 0;           //@ ask
    if (left === 0) {
      return false;                           //@ missing
    }
    stock.set(c, left - 1);                   //@ use
  }
  return true;                                //@ end
}
` } }],
}
