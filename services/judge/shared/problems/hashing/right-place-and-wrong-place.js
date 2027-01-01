// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'rateGuess',
    takes: {
      secret: { type: 'string', label: 'Secret word', least: 1, upTo: 100000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      guess: { type: 'string', label: 'Guess', least: 1, upTo: 100000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'int[]',
    valid: ({ secret, guess }) => (secret.length === guess.length ? undefined : 'The secret and the guess need the same number of letters.'),
  },
  examples: [
    { in: { secret: 'canoe', guess: 'cocoa' }, out: [2, 1], why: 'The c at the front and the second o are in the right place. The a is in a wrong one. For the other c and the other o nothing is left in the secret.' },
    { in: { secret: 'lemon', guess: 'melon' }, out: [3, 2], why: 'e, o and n are right. The m and the l have changed places.' },
    { in: { secret: 'abba', guess: 'aabb' }, out: [2, 2], why: 'The first a and the third letter b are right. The other a and the other b are in a wrong place.' },
    { in: { secret: 'tree', guess: 'moss' }, out: [0, 0], why: 'None of these letters occurs in the secret.' },
  ],
  cases: [
    { name: 'One letter, right', in: { secret: 'a', guess: 'a' } },
    { name: 'One letter, wrong', in: { secret: 'a', guess: 'z' } },
    { name: 'All letters in a wrong place', in: { secret: 'abcd', guess: 'dabc' } },
    { name: 'More in the guess than in the secret', in: { secret: 'ladder', guess: 'dddddd' } },
    { name: 'Two of a kind in wrong places', in: { secret: 'eexaa', guess: 'aabee' } },
    { name: 'Three left here, two left there', in: { secret: 'eeexx', guess: 'xxyee' } },
    { name: 'The hit comes after the same letter', in: { secret: 'xxa', guess: 'aya' } },
    { name: 'The hit comes before the same letter', in: { secret: 'axx', guess: 'aya' } },
    { name: 'Everything right', in: { secret: 'puzzle', guess: 'puzzle' } },
    { name: 'Two words with the same letters', in: { secret: 'listen', guess: 'silent' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    const from = n > 8 ? 'abcdefghijklmnopqrstuvwxyz' : r.pick(['ab', 'abc', 'abcde'])
    return { secret: r.word(n, from), guess: r.word(n, from) }
  },
  worst: (n) => ({ secret: 'a'.repeat(n >> 1) + 'b'.repeat(n - (n >> 1)), guess: 'c'.repeat(n >> 1) + 'd'.repeat(n - (n >> 1)) }),
  approaches: [{ code: { js: `
function rateGuess(secret, guess) {
  const balance = Array(26).fill(0);     //@ begin
  let right = 0, wrong = 0;              //@ begin
  for (let i = 0; i < secret.length; i++) {
    const s = secret.charCodeAt(i) - 97, g = guess.charCodeAt(i) - 97;
    if (s === g) {
      right++;                           //@ hit
      continue;
    }
    if (balance[s] < 0) wrong++;         //@ secret
    if (balance[g] > 0) wrong++;         //@ guess
    balance[s]++;                        //@ note
    balance[g]--;                        //@ note
  }
  return [right, wrong];                 //@ end
}
` } }],
}
