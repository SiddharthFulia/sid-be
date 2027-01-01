// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'cutTrain',
    takes: { train: { type: 'string', label: 'Train', least: 1, upTo: 30000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int[]',
  },
  examples: [
    { in: { train: 'abacbdedef' }, out: [5, 4, 1], why: '“abacb”, “dede” and “f”. After “aba” no cut is possible, because the last b comes later.' },
    { in: { train: 'noon' }, out: [4], why: 'The first and the last wagon go to the same town, so everything in between stays with them.' },
    { in: { train: 'abc' }, out: [1, 1, 1], why: 'No town occurs twice. Each wagon can be a part of its own.' },
  ],
  cases: [
    { name: 'One wagon', in: { train: 'x' } },
    { name: 'All to the same town', in: { train: 'tttt' } },
    { name: 'Blocks side by side', in: { train: 'aabbbc' } },
    { name: 'One hands over to the next', in: { train: 'abcbdced' } },
    { name: 'One town inside another', in: { train: 'abbbac' } },
    { name: 'The last wagon holds all together', in: { train: 'abcda' } },
    { name: 'A single one at the front', in: { train: 'qwew' } },
    { name: 'The whole alphabet', in: { train: 'abcdefghijklmnopqrstuvwxyz' } },
    { name: 'The alphabet there and back', in: { train: 'abcdefghijklmnopqrstuvwxyzyxwvutsrqponmlkjihgfedcba' } },
  ],
  large: [1000, 30000],
  random(r, n = null) {
    if (!n) return { train: r.word(r.int(1, 10), r.pick(['abc', 'abcde', 'abcdefgh'])) }
    // Each stretch of the train takes its letters from a few of its own
    const all = 'abcdefghijklmnopqrstuvwxyz'
    return { train: range(0, n).map((i) => all[Math.min(25, Math.floor((i * 9) / n) * 3 + r.int(0, 2))]).join('') }
  },
  worst: (n) => ({ train: range(0, n).map((i) => 'abcdefghijklmnopqrstuvwxyz'[Math.floor((i * 26) / n)]).join('') }),
  approaches: [{ code: { js: `
function cutTrain(train) {
  const last = new Map();
  for (let i = 0; i < train.length; i++) last.set(train[i], i);   //@ note
  const parts = [];
  let start = 0, end = 0;
  for (let i = 0; i < train.length; i++) {
    end = Math.max(end, last.get(train[i]));     //@ stretch
    if (i === end) {                             //@ cut
      parts.push(end - start + 1);               //@ cut
      start = i + 1;                             //@ cut
    }
  }
  return parts;                                  //@ end
}
` } }],
}
