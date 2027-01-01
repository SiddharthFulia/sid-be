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
  hidden: [
    { name: 'One letter', in: { text: 'q' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'All letters equal', in: { text: 'eeeeeee' }, breaks: 'Code that returns the last of several equal turns.', catches: ['Stops at the end of the text and does not go round', 'Returns the last of several equal turns'] },
    { name: 'The text itself is the first turn', in: { text: 'aabab' }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'The last place wins', in: { text: 'bcbcba' }, breaks: 'Code that skips as far behind the winner as behind the loser.', catches: ['Skips as far behind the winner as behind the loser'] },
    { name: 'Falling letters', in: { text: 'zyxwvuts' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The end joins the front', in: { text: 'aabaa' }, breaks: 'Code that stops at the end of the text and does not go round.', catches: ['Stops at the end of the text and does not go round', 'Takes the first place with the smallest letter'] },
    { name: 'Decided by the last letter', in: { text: 'abababac' }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'A long common beginning', in: { text: 'nabcabcabdabcabcabe' }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'A better start within what was compared', in: { text: 'nonona' }, breaks: 'Code that skips as far behind the winner as behind the loser.', catches: ['Skips as far behind the winner as behind the loser'] },
    { name: 'The winner loses right away', in: { text: 'ababa' }, breaks: 'Code that takes the first place with the smallest letter.', catches: ['Takes the first place with the smallest letter', 'Skips as far behind the winner as behind the loser'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that takes the first place with the smallest letter, or that skips as far behind the winner as behind the loser.', catches: ['Takes the first place with the smallest letter', 'Skips as far behind the winner as behind the loser'], near: ['every-turn: python'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Compare every turn with the best so far” runs out of time here.', catches: ['every-turn'] },
  ],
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
