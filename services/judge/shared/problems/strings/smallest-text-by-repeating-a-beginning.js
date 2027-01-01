// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'hard',
  sections: ['greedy', 'advanced-strings'],
  call: {
    name: 'smallestRibbon',
    takes: {
      text: { type: 'string', label: 'Letters on the roller', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 200000, most: 9 },
      k: { type: 'int', label: 'Letters on the ribbon', min: 1, max: 200000, most: 11 },
    },
    gives: 'string',
  },
  examples: [
    { in: { text: 'mimicry', k: 9 }, out: 'mimicmimi', why: 'Keep “mimic”. With “mi” the ribbon would be “mimimimim”, and at the fifth letter c is smaller than m.' },
    { in: { text: 'papaya', k: 5 }, out: 'papap', why: 'Keep “pa” and print it two and a half times. The y must not get onto the ribbon, although the roller has more letters than are needed.' },
    { in: { text: 'apple', k: 4 }, out: 'aaaa', why: 'Nothing is smaller than the a, so it is kept alone.' },
  ],
  hidden: [
    { name: 'One letter, printed once', in: { text: 'q', k: 1 }, breaks: 'Code that begins with the second letter and needs one. Here the roller has just one, and the ribbon too.' },
    { name: 'A ribbon of one letter', in: { text: 'zebra', k: 1 }, breaks: 'Returning whole turns. The longer roller is the better one, but only a single z fits on the ribbon.', catches: ['Does not cut the last turn'] },
    { name: 'Equal letters lead to a smaller one', in: { text: 'dcdcb', k: 7 }, breaks: 'Stopping at the second d. It is equal, so nothing is decided, and the b two letters later makes the whole roller the best.', catches: ['Stops at the first equal letter', 'Goes on only while the letters fall'] },
    { name: 'Equal up to the end', in: { text: 'feef', k: 9 }, breaks: 'Keeping the last f because it matches. “feeffeeff” is larger than “feefeefee”.', catches: ['Keeps letters that only match'] },
    { name: 'Two and a half turns', in: { text: 'hahah', k: 8 }, breaks: 'Keeping the whole roller. Its second turn puts an h behind an h, where “ha” goes on with an a.', catches: ['Keeps letters that only match'] },
    { name: 'The second letter of the match is larger', in: { text: 'cbcca', k: 6 }, breaks: 'Comparing each letter with the first one. The second c in a row stands against a b, so the walk ends, and the a comes too late.', catches: ['Compares every letter with the first one'] },
    { name: 'The smallest letter comes too late', in: { text: 'bca', k: 5 }, breaks: 'Cutting behind the smallest letter, or going on after the c. Every roller that has the a prints the c before it.', catches: ['Cuts behind the smallest letter', 'Goes on after a larger letter'] },
    { name: 'The smallest letter twice', in: { text: 'gaagb', k: 8 }, breaks: 'Cutting behind the first a. The second a is better than the g that would come in its place.', catches: ['Cuts behind the smallest letter'] },
    { name: 'More roller than ribbon', in: { text: 'babcaaaa', k: 4 }, breaks: 'Returning the first k letters because the roller is long enough. “babc” is larger than “baba”.', catches: ['Prints the text when it is long enough'] },
    { name: 'Largest size, one letter only', size: 200000, make: (r, n) => ({ text: 'e'.repeat(n), k: n }), want: ({ k }) => 'e'.repeat(k), breaks: 'Comparing ribbons that never differ. Each pair is read to the end, for 200,000 beginnings.', catches: ['print-every-ribbon', 'compare-two-ribbons'] },
    { name: 'Largest size, the last letter decides', size: 200000, make: (r, n) => ({ text: `${'b'.repeat(n - 1)}a`, k: n }), want: ({ text }) => text, breaks: 'Stopping at equal letters. 199,998 of them come before the a, and only the whole roller is right.', catches: ['print-every-ribbon', 'compare-two-ribbons', 'Stops at the first equal letter', 'Goes on only while the letters fall'] },
    { name: 'Largest size, the match fails late', size: 200000, make: (r, n) => ({ text: `${'ba'.repeat((n - 2) / 2)}cb`, k: n - 1 }), want: ({ k }) => 'ba'.repeat((k + 1) / 2).slice(0, k), breaks: 'Keeping a long beginning that only matched. “ba” alone is best, and the ribbon ends in the middle of a turn.', catches: ['print-every-ribbon', 'compare-two-ribbons', 'Does not cut the last turn'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Printing a ribbon for every beginning. That makes 40 billion letters, although the answer is found after a few.', catches: ['print-every-ribbon'] },
  ],
  random(r, n = r.int(1, 9)) {
    const part = r.word(r.int(1, 4), r.pick(['cb', 'cba', 'ccb'])), much = n > 9 ? 20 : r.chance(0.5) ? n : r.int(0, n)
    const text = (part.repeat(Math.ceil(much / part.length)).slice(0, much) + r.word(n, 'abcc')).slice(0, n)
    return { text, k: n > 9 ? n : r.int(1, 11) }
  },
  worst: (n) => ({ text: 'e'.repeat(n), k: n }),
  approaches: [{ code: { js: `
function smallestRibbon(text, k) {
  let size = 1;                                      //@ begin
  for (let i = 1; i < text.length; i++) {            //@ look
    const onRibbon = text[i % size];                 //@ look
    if (text[i] > onRibbon) {                        //@ look
      break;                                         //@ stop
    }
    if (text[i] < onRibbon) {                        //@ less
      size = i + 1;                                  //@ longer
    }
  }
  const ribbon = [];                                 //@ print
  for (let i = 0; i < k; i++) ribbon.push(text[i % size]);   //@ print
  return ribbon.join('');                            //@ print
}
` } }],
}
