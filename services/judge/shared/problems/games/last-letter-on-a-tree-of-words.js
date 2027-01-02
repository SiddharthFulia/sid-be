// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const lettersIn = (words) => words.reduce((sum, w) => sum + w.length, 0)
export default {
  level: 'hard',
  sections: ['search-trees', 'strings'],
  call: {
    name: 'firstLetters',
    takes: {
      words: { type: 'string[]', label: 'Words', least: 1, upTo: 100000, most: 6 },
      rounds: { type: 'int', label: 'Rounds', min: 1, max: 1000000000, most: 1000000000 },
    },
    gives: 'string',
    valid: ({ words }) => (words.some((w) => !/^[a-z]*$/.test(w)) ? 'Words: only small letters from a to z.' : lettersIn(words) > 100000 ? 'Words: at most 100,000 letters in all of them together.' : undefined),
  },
  examples: [
    { in: { words: ['milk', 'mint', 'me', 'ham'], rounds: 2 }, out: 'm', why: 'After m the other one writes i or e, and then you can choose to lose the first round. So you begin the second one, and there h wins: a and m follow, and the other one is stuck.' },
    { in: { words: ['tea', 'ale', 'all', 'ice'], rounds: 2 }, out: '', why: 'All words have three letters. Whoever begins a round also writes its last letter and wins it. So the other one begins the second round and wins that.' },
    { in: { words: ['go', 'got', 'at', ''], rounds: 1 }, out: 'g', why: 'After g the other one writes o, and you end with t. That “go” is a whole word does not end the round. After a the other one writes t, and you are stuck.' },
  ],
  hidden: [
    { name: 'Only the empty word', in: { words: [''], rounds: 3 }, breaks: 'Looking for a first letter that is not there. You are stuck in every round, lose it and begin the next one.' },
    { name: 'One letter, an even number of rounds', in: { words: ['a', 'a'], rounds: 4 }, breaks: 'Forgetting that the loser begins. Whoever begins wins each round here, so you begin the rounds 1 and 3 only.', catches: ['Plays each round to win it'] },
    { name: 'Losing when it pays', in: { words: ['a', 'bc'], rounds: 5 }, breaks: 'Counting rounds without looking at the tree. Who can win or lose at will begins every round and wins the last one.', catches: ['Takes losing for the opposite of winning'] },
    { name: 'The first round must be lost', in: { words: ['i', 'up', 'us'], rounds: 3 }, breaks: 'Winning the first round with i. Then the other one loses the second one on purpose, begins the last one and wins it.' },
    { name: 'A word inside a longer one', in: { words: ['wet', 'we', 'a'], rounds: 1 }, breaks: 'Ending the round at a whole word. After “we” the letter t can still be added.', catches: ['Ends a round at a whole word'] },
    { name: 'Nobody who begins can win', in: { words: ['ab', 'cd', 'ce'], rounds: 7 }, breaks: 'Thinking that more rounds must help. You begin, lose, begin again and lose again, whatever you write.', catches: ['Always wants to lose the first round'] },
    { name: 'One long word, three rounds', size: 100000, make: (r, n) => ({ words: [r.word(n, 'abcdefghijklmnopqrstuvwxyz')], rounds: 3 }), breaks: 'Keeping each beginning as a text of its own, and functions that call themselves for the next letter, 300,000 calls deep.', catches: ['play-every-round'] },
    { name: 'Many words, most rounds', size: 100000, make: 'random', breaks: 'Going through the tree once for each round. A billion rounds with up to 100,000 points are far too many steps.', catches: ['play-every-round', 'once-for-each-round'] },
    { name: 'Most words, one letter each', size: 100000, make: (r, n) => ({ words: upTo(n).map(() => r.word(1, 'acegikmoqsuwy')), rounds: 999999999 }), breaks: 'Keeping a mark for each pair of beginning and round. The tree is tiny here, but the rounds alone fill the memory.', catches: ['play-every-round', 'once-for-each-round', 'Lets the winner begin the next round'] },
    { name: 'Words that share a long beginning', size: 100000, make: (r, n) => ({ words: upTo(Math.max(1, Math.floor(n / 200))).map(() => 'z'.repeat(Math.max(0, Math.min(n, 200) - 2)) + r.word(2, 'abcdefghijklm')), rounds: 2 }), breaks: 'Treating each word as a way of its own. The first 198 letters are the same in all 500 words.' },
    { name: 'Most rounds, both are possible', size: 100000, make: (r, n) => ({ words: ['a', 'bc', ...upTo(Math.max(0, Math.floor((n - 3) / 5))).map(() => 'x' + r.word(4, 'aeiou'))], rounds: 999999999 }), breaks: 'Going by whether the number of rounds is odd. Here the one who begins can win or lose a round at will.', catches: ['play-every-round', 'once-for-each-round', 'Takes losing for the opposite of winning'] },
  ],
  random: (r, n) => {
    if (n) return { words: upTo(Math.max(1, Math.floor(n / 5))).map(() => r.word(Math.min(n, 5), 'abcdefghijkl')), rounds: 1000000000 }
    const letters = r.pick(['ab', 'abc']), few = r.int(1, 4)
    return { words: upTo(few).map(() => r.word(r.int(r.chance(0.1) ? 0 : 1, 4), letters)), rounds: r.int(1, 5) }
  },
  worst: (n) => ({ words: upTo(Math.max(1, n >> 2)).map((i) => upTo(Math.min(4, n)).map((j) => 'abcdefghijklmnopqrst'[Math.floor(i / 20 ** j) % 20]).join('')), rounds: 1000000000 }),
  approaches: [{ code: { js: `
function firstLetters(words, rounds) {
  const parent = [-1], step = [{}];
  for (const word of words) {
    let v = 0;
    for (const c of word) {
      if (!step[v][c]) {
        step[v][c] = parent.length;
        parent.push(v);                              //@ build
        step.push({});
      }
      v = step[v][c];
    }
  }
  function marks(begins) {
    const wins = step.map((below) => begins && Object.keys(below).length === 0);
    for (let v = parent.length - 1; v > 0; v--) {
      if (!wins[v]) wins[parent[v]] = true;
    }
    return wins;
  }
  const toWin = marks(false);                        //@ win
  const toLose = marks(true);                        //@ lose
  const begins = rounds > 1 && toWin[0] && (toLose[0] || rounds % 2 === 0);   //@ case
  const wins = begins ? toLose : toWin;              //@ case
  return Object.keys(step[0]).filter((c) => !wins[step[0][c]]).sort().join('');   //@ end
}
` } }],
}
