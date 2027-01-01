// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ABC = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'longestSign',
    takes: { text: { type: 'string', label: 'Text', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 100000, most: 12 } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'tomorrow' }, out: 6, why: 'The whole word needs three o. “tomorr” stops before the third one, “morrow” leaves out the first one. Both have six letters.' },
    { in: { text: 'hmmmm' }, out: 3, why: 'Only two m are in the box: “hmm”.' },
    { in: { text: 'kayak' }, out: 5, why: 'No letter occurs more than twice, so the whole text can be laid.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'q' }, breaks: 'Noting a length only when a letter comes for the third time. That never happens here.', catches: ['Notes a piece only when a letter is too many'] },
    { name: 'The third letter', in: { text: 'baaab' }, breaks: 'Taking away one letter at the left and going on. That is the b here, and all three a are still inside.', catches: ['Takes away one letter only'] },
    { name: 'Most of it may stay', in: { text: 'attractions' }, breaks: 'Beginning anew with the third letter. Only “a” and the first t have to go, “tractions” can be laid as a whole.', catches: ['Begins anew with the third letter'] },
    { name: 'Long ago', in: { text: 'aabbbccaa' }, breaks: 'Letting the left end jump back. When the third a comes, the first two have left the window long ago.', catches: ['Lets the left end jump back'] },
    { name: 'Twice is fine', in: { text: 'level' }, breaks: 'Allowing each letter only once. Two l and two e are in the box.', catches: ['Allows each letter only once'] },
    { name: 'One letter all the way', in: { text: 'zzzzzz' }, breaks: 'Allowing a letter three times: an if that asks for more than 3 instead of more than 2.', catches: ['Allows three of a kind'] },
    { name: 'The best piece at the end', in: { text: 'oooabcdef' }, breaks: 'Noting a piece only when it breaks. “ooabcdef” runs up to the end of the text.', catches: ['Notes a piece only when a letter is too many'] },
    { name: 'Two of each', in: { text: 'aaabbbccc' }, breaks: 'Picking two of each letter from anywhere, that makes six. Side by side no more than four can be laid, such as “aabb”.', catches: ['Picks two of each letter from anywhere'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Small slips that need many steps: a letter is there for the third time at nearly every place.', catches: ['Takes away one letter only', 'Picks two of each letter from anywhere', 'Lets the left end jump back'] },
    { name: 'Largest size, the alphabet repeated', size: 100000, make: 'worst', want: ({ text }) => Math.min(52, text.length), breaks: 'Counting every piece from scratch. Here each start gets as far as it can: 52 letters.', catches: ['Allows each letter only once', 'Allows three of a kind'] },
    { name: 'Largest size, one letter', size: 100000, make: (r, n) => ({ text: 'x'.repeat(n) }), want: () => 2, breaks: 'A count that is off by one. Of 100,000 equal letters exactly two can be laid, not one and not three.', catches: ['Allows each letter only once', 'Allows three of a kind'] },
  ],
  random: (r, n = r.int(1, 10)) => ({ text: r.word(n, n > 12 ? ABC : r.pick(['ab', 'abc', 'abcd', 'aaabcde'])) }),
  worst: (n) => ({ text: Array.from({ length: n }, (_, i) => ABC[i % 26]).join('') }),
  approaches: [{ code: { js: `
function longestSign(text) {
  const count = {};                                  //@ begin
  let left = 0, best = 0;                            //@ begin
  for (let right = 0; right < text.length; right++) {
    const letter = text[right];                      //@ take
    count[letter] = (count[letter] ?? 0) + 1;        //@ take
    while (count[letter] > 2) {                      //@ take
      count[text[left]]--;                           //@ back
      left++;                                        //@ back
    }
    best = Math.max(best, right - left + 1);         //@ best
  }
  return best;                                       //@ end
}
` } }],
}
