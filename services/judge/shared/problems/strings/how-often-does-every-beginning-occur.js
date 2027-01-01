// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'medium',
  sections: ['advanced-strings'],
  call: {
    name: 'countBeginnings',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 20000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int[]',
  },
  examples: [
    { in: { text: 'mammamia' }, out: [4, 2, 2, 1, 1, 1, 1, 1], why: '“m” stands at 4 places, “ma” and “mam” at the places 0 and 3. All longer beginnings stand only at the front.' },
    { in: { text: 'tttt' }, out: [4, 3, 2, 1], why: '“tt” stands at the places 0, 1 and 2. The copies overlap, and all three count.' },
    { in: { text: 'cloud' }, out: [1, 1, 1, 1, 1], why: 'The first letter does not come again, so no beginning can stand anywhere else.' },
  ],
  cases: [
    { name: 'One letter', in: { text: 'k' } },
    { name: 'Two equal letters', in: { text: 'ee' } },
    { name: 'The same piece three times', in: { text: 'tatata' } },
    { name: 'Overlapping copies', in: { text: 'ababab' } },
    { name: 'Two ends of the same kind', in: { text: 'onion' } },
    { name: 'The first letter again and again', in: { text: 'abacada' } },
    { name: 'Falling back twice at one letter', in: { text: 'aabaaab' } },
    { name: 'Falling back to nothing', in: { text: 'aabaac' } },
    { name: 'Handed on three times', in: { text: 'aaabaaa' } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(1, 8)) {
    if (n < 5 || r.chance(0.4)) return { text: r.word(n, r.pick(['ab', 'aab', 'aaabc'])) }
    const piece = r.word(r.int(1, n > 20 ? 40 : 4), 'aab'), text = [...piece.repeat(Math.ceil(n / piece.length)).slice(0, n)]
    text[r.int(n >> 1, n - 1)] = r.pick(['a', 'b', 'c'])
    return { text: text.join('') }
  },
  worst: (n) => ({ text: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function countBeginnings(text) {
  const n = text.length;
  const border = new Array(n).fill(0);
  for (let i = 1, k = 0; i < n; i++) {
    while (k > 0 && text[i] !== text[k]) k = border[k - 1];
    if (text[i] === text[k]) k++;
    border[i] = k;                                   //@ table
  }
  const count = new Array(n + 1).fill(1);            //@ one
  for (let size = n; size > 0; size--) {
    count[border[size - 1]] += count[size];          //@ hand
  }
  return count.slice(1);                             //@ end
}
` } }],
}
