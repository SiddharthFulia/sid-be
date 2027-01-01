// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'firstTurn',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'salatala' }, out: 5, why: 'From place 5 the ring reads “alasalat”. From place 1 it reads “alatalas”, and that comes later, because s stands before t.' },
    { in: { text: 'tartar' }, out: 1, why: 'The turns from 1 and from 4 both read “artart”, and nothing comes before it. The smaller place counts.' },
    { in: { text: 'zebra' }, out: 4, why: 'There is only one a, and the turn from there reads “azebr”.' },
  ],
  cases: [
    { name: 'One letter', in: { text: 'q' } },
    { name: 'All letters equal', in: { text: 'eeeeeee' } },
    { name: 'The text itself is the first turn', in: { text: 'aabab' } },
    { name: 'The last place wins', in: { text: 'bcbcba' } },
    { name: 'Falling letters', in: { text: 'zyxwvuts' } },
    { name: 'The end joins the front', in: { text: 'aabaa' } },
    { name: 'Decided by the last letter', in: { text: 'abababac' } },
    { name: 'A long common beginning', in: { text: 'nabcabcabdabcabcabe' } },
    { name: 'A better start within what was compared', in: { text: 'nonona' } },
    { name: 'The winner loses right away', in: { text: 'ababa' } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const big = n > 20, piece = r.word(r.int(1, big ? 60 : 3), big ? 'abcd' : 'ab'), letters = [...piece.repeat(Math.ceil(n / piece.length))].slice(0, n)
    for (let k = 0; k < (big ? 3 : r.int(0, 2)); k++) letters[r.int(0, n - 1)] = r.pick(['a', 'b', 'c'])
    return { text: letters.join('') }
  },
  worst: (n) => ({ text: `${'a'.repeat(n - 1)}b` }),
  approaches: [{ code: { js: `
function firstTurn(text) {
  const n = text.length, ring = text + text;
  let best = 0, other = 1, k = 0;                         //@ begin
  while (other < n && k < n) {
    const a = ring[best + k], b = ring[other + k];
    if (a === b) {
      k++;                                                //@ same
      continue;
    }
    if (a < b) {
      other += k + 1;                                     //@ stay
    } else {
      best = Math.max(other, best + k + 1);               //@ change
      other = best + 1;
    }
    k = 0;
  }
  return best;                                            //@ end
}
` } }],
}
