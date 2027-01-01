// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'closeUp',
    takes: { text: { type: 'string', label: 'Beads', least: 0, upTo: 100000, most: 14, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string',
  },
  examples: [
    { in: { text: 'tomorrow' }, out: 'tomw', why: 'The two r vanish. Now two o touch and vanish too. The first o never touches another one.' },
    { in: { text: 'brrr' }, out: 'br', why: 'Beads vanish in pairs. Of three equal ones, one is left.' },
    { in: { text: 'papa' }, out: 'papa', why: 'Each colour is there twice, but equal ones never touch.' },
    { in: { text: 'noon' }, out: '', why: 'The two o vanish, then the two n. Nothing is left.' },
  ],
  cases: [
    { name: 'No beads', in: { text: '' } },
    { name: 'One bead', in: { text: 'q' } },
    { name: 'Two equal ones', in: { text: 'aa' } },
    { name: 'Four in a row', in: { text: 'xaaaay' } },
    { name: 'Five in a row', in: { text: 'aaaaa' } },
    { name: 'All vanish from the inside', in: { text: 'abcddcba' } },
    { name: 'Two groups that meet', in: { text: 'cabbaxxc' } },
    { name: 'The first bead vanishes last', in: { text: 'abbacd' } },
    { name: 'Nothing touches', in: { text: 'abcabc' } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 14)) => ({ text: r.word(n, r.pick(['ab', 'abc', 'abcd'])) }),
  worst(n) {
    const half = Array.from({ length: n >> 1 }, (_, i) => 'abc'[i % 3]).join('')
    return { text: half + [...half].reverse().join('') + (n % 2 ? 'z' : '') }
  },
  approaches: [{ code: { js: `
function closeUp(text) {
  const left = [];                               //@ begin
  for (const c of text) {
    if (left.at(-1) === c) {                     //@ vanish
      left.pop();                                //@ vanish
    } else {
      left.push(c);                              //@ stay
    }
  }
  return left.join("");                          //@ end
}
` } }],
}
