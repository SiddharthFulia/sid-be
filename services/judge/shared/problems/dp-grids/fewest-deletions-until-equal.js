// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'easy',
  call: {
    name: 'fewestOff',
    takes: {
      first: { type: 'string', label: 'First sign', least: 0, upTo: 400, most: 4, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      second: { type: 'string', label: 'Second sign', least: 0, upTo: 400, most: 4, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'int',
  },
  examples: [
    { in: { first: 'tea', second: 'eat' }, out: 2, why: 'Switch off the t on both signs. Then both read “ea”.' },
    { in: { first: 'hat', second: 'hot' }, out: 2, why: 'The a and the o go off, and “ht” is left on both. A letter cannot be exchanged for another.' },
    { in: { first: 'up', second: 'on' }, out: 4, why: 'No letter is on both signs, so all four go off.' },
  ],
  hidden: [
    { name: 'Both signs are empty', in: { first: '', second: '' }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One sign is empty', in: { first: 'cafe', second: '' }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'They read the same already', in: { first: 'open', second: 'open' }, breaks: 'Code that subtracts the letters that stay on only once.', catches: ['Subtracts the letters that stay on only once'] },
    { name: 'One word at the end of the other', in: { first: 'bar', second: 'minibar' }, breaks: 'Code that compares place by place and switches off both letters at a difference.', catches: ['Compares place by place and switches off both letters at a difference', 'Subtracts the letters that stay on only once'] },
    { name: 'One word at the front of the other', in: { first: 'bakery', second: 'bake' }, breaks: 'Code that subtracts the letters that stay on only once.', catches: ['Subtracts the letters that stay on only once'] },
    { name: 'The same letters turned round', in: { first: 'abcd', second: 'dcba' }, breaks: 'Code that counts the letters that are missing on the other sign, in any order.', catches: ['Counts the letters that are missing on the other sign, in any order', 'Exchanges a letter for another and counts that as one', 'Compares place by place and switches off both letters at a difference', 'Subtracts the letters that stay on only once'] },
    { name: 'One letter in different numbers', in: { first: 'ooooo', second: 'oo' }, breaks: 'Code that subtracts the letters that stay on only once.', catches: ['Subtracts the letters that stay on only once'] },
    { name: 'A letter in front shifts all the others', in: { first: 'xabcde', second: 'abcde' }, breaks: 'Code that compares place by place and switches off both letters at a difference, or that subtracts the letters that stay on only once.', catches: ['Compares place by place and switches off both letters at a difference', 'Subtracts the letters that stay on only once'] },
    { name: 'The first equal letter is a trap', in: { first: 'abcda', second: 'xabcd' }, breaks: 'Code that compares place by place and switches off both letters at a difference, or that subtracts the letters that stay on only once.', catches: ['Compares place by place and switches off both letters at a difference', 'Subtracts the letters that stay on only once'] },
    { name: 'Letters in between on both signs', in: { first: 'pizzeria', second: 'pfizeraa' }, breaks: 'Code that exchanges a letter for another and counts that as one.', catches: ['Exchanges a letter for another and counts that as one', 'Compares place by place and switches off both letters at a difference', 'Subtracts the letters that stay on only once'] },
    { name: 'Random, size 400', size: 400, make: 'random', breaks: 'Ways that are right but too slow. “Switch off here or there” runs out of time here.', catches: ['here-or-there', 'Counts the letters that are missing on the other sign, in any order', 'Exchanges a letter for another and counts that as one', 'Compares place by place and switches off both letters at a difference', 'Subtracts the letters that stay on only once'] },
    { name: 'Hardest, size 400', size: 400, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Switch off here or there” runs out of time here.', catches: ['here-or-there', 'Exchanges a letter for another and counts that as one'] },
  ],
  random: (r, n) => {
    const size = () => (n ? n - r.int(0, 4) : r.int(1, 4)), pool = n ? 'abcdefg' : r.pick(['ab', 'aet', 'abcd'])
    return { first: r.word(size(), pool), second: r.word(size(), pool) }
  },
  worst: (n) => ({ first: upTo(n).map((i) => 'abcdefghijkl'[i % 12]).join(''), second: upTo(n).map((i) => 'mnopqrstuvwx'[i % 12]).join('') }),
  approaches: [{ code: { js: `
function fewestOff(first, second) {
  const best = new Array(second.length + 1).fill(0);   //@ begin
  for (const x of first) {
    let corner = 0;                                  //@ letter
    for (let j = 1; j <= second.length; j++) {
      const old = best[j];
      if (x === second[j - 1]) {
        best[j] = corner + 1;                        //@ same
      } else {
        best[j] = Math.max(old, best[j - 1]);        //@ differ
      }
      corner = old;                                  //@ same differ
    }
  }
  return first.length + second.length - 2 * best[second.length];   //@ end
}
` } }],
}
