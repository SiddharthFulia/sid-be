// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = (x) => (x === ' ' ? 'space' : x)
const LETTERS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'firstSingle',
    takes: { text: { type: 'string', label: 'Text', least: 0, upTo: 100000, most: 12 } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'teeter' }, out: 5, why: 't occurs twice and e three times. Only the r at place 5 stands alone.' },
    { in: { text: 'puppet' }, out: 1, why: 'u, e and t all occur once. The u comes first in the text, at place 1.' },
    { in: { text: 'mama' }, out: -1, why: 'Both letters occur twice, so there is none to find.' },
    { in: { text: 'Dad' }, out: 0, why: 'D and d are different letters. So the D at place 0 occurs only once.' },
  ],
  cases: [
    { name: 'Empty text', in: { text: '' } },
    { name: 'One letter', in: { text: 'z' } },
    { name: 'The first letter is the one', in: { text: 'melee' } },
    { name: 'The copy comes much later', in: { text: 'abcdeabd' } },
    { name: 'One letter three times', in: { text: 'eeel' } },
    { name: 'Three times each', in: { text: 'ababab' } },
    { name: 'Upper and lower case', in: { text: 'aAaBb' } },
    { name: 'Spaces and signs', in: { text: 'to do: to' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 12)) {
    if (n <= 20) return { text: r.word(n, r.pick(['abc', 'abcdef', 'zyxwvuts'])) }
    // 94 letters many times, and the last one only once
    const letters = r.shuffle(LETTERS), text = [...r.word(n, letters.slice(1))]
    text[r.int(n >> 1, n - 1)] = letters[0]
    return { text: text.join('') }
  },
  worst: (n) => ({ text: `${'a'.repeat(n >> 1)}${'b'.repeat(Math.max(0, n - (n >> 1) - 1))}c` }),
  approaches: [{ code: { js: `
function firstSingle(text) {
  const count = new Map();                      //@ begin
  const waiting = [];                           //@ begin
  let front = 0;                                //@ begin
  for (let i = 0; i < text.length; i++) {
    const n = (count.get(text[i]) ?? 0) + 1;
    count.set(text[i], n);                      //@ arrive
    if (n === 1) waiting.push(i);               //@ arrive
    while (front < waiting.length && count.get(text[waiting[front]]) > 1) {
      front++;                                  //@ drop
    }
  }
  return front < waiting.length ? waiting[front] : -1;    //@ end
}
` } }],
}
