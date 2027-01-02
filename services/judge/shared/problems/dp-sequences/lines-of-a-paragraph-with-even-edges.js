// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const ORDER = [5, 4, 2, 7, 1, 2, 7, 2]
export default {
  level: 'medium',
  sections: ['strings', 'dp-grids'],
  call: {
    name: 'leastCost',
    takes: {
      words: { type: 'string[]', label: 'Words in their order', least: 1, upTo: 5000, most: 7 },
      width: { type: 'int', label: 'Places in a line', min: 1, max: 100, most: 9 },
    },
    gives: 'int',
    valid: ({ words, width }) => (words.some((w) => !/^[a-z]+$/.test(w)) ? 'A word is made of small letters from a to z, at least one of them.' : words.some((w) => w.length > width) ? 'Each word has to fit into a line.' : undefined),
  },
  examples: [
    { in: { words: ['come', 'to', 'the', 'lake', 'on', 'sunday'], width: 8 }, out: 21, why: 'The lines are come, to the, lake on and sunday. They leave 4, 2 and 1 places free, which costs 16 + 4 + 1. The last line is free of charge.' },
    { in: { words: ['no', 'dogs', 'no', 'drones'], width: 9 }, out: 4, why: 'The first line is no dogs with 2 free places. With the next no it would need 10 places, one too many.' },
    { in: { words: ['we', 'sing'], width: 9 }, out: 0, why: 'Everything fits into one line. That is also the last line, so its 2 free places cost nothing.' },
  ],
  hidden: [
    { name: 'A single word', in: { words: ['tickets'], width: 9 }, breaks: 'Charging every line. This one leaves 2 places free, but it is the last line, and that one costs nothing.', catches: ['Charges the last line as well'] },
    { name: 'Exactly as wide as the line', in: { words: ['not', 'yet', 'a', 'pilot'], width: 9 }, breaks: 'Wanting a space behind the last word of a line. “not yet a” takes all 9 places, and then nothing has to be paid.', catches: ['Wants a space behind the last word too'] },
    { name: 'One place too many', in: { words: ['hot', 'soup', 'ready'], width: 7 }, breaks: 'Adding up the letters only. “hot” and “soup” have 7, but with the space between them they need 8 places.', catches: ['Forgets the spaces'] },
    { name: 'Pay early, save later', in: { words: ['may', 'i', 'go', 'home'], width: 6 }, breaks: 'Filling the first line as far as it goes. “may i” is nearly full, and then “go” is left alone with 4 free places.', catches: ['Fills each line as far as it can'] },
    { name: 'A short last line', in: { words: ['so', 'am', 'i'], width: 5 }, breaks: 'Filling the lines from the last one backwards. “am i” fits, but then “so” stands alone with 3 free places.', catches: ['Fills the lines from the last one backwards'] },
    { name: 'Two narrow gaps or one wide', in: { words: ['to', 'be', 'or', 'not', 'here'], width: 7 }, breaks: 'Adding up the free places themselves. Only their squares make a wide gap dearer than two narrow ones.', catches: ['Adds up the free places without squares'] },
    { name: 'One line more costs less', in: { words: ['please', 'do', 'not', 'worry', 'i', 'am', 'never', 'ill'], width: 9 }, want: () => 23, breaks: 'Looking for the fewest lines first. Four lines cost 25. Five lines with “please”, “do not”, “worry i”, “am never” and “ill” cost only 23.', catches: ['Takes the fewest lines first'] },
    { name: 'One letter in a line', in: { words: ['a', 'b', 'c', 'd'], width: 1 }, breaks: 'Expecting at least two places in a line. Each letter fills its line here, and the cost is 0.' },
    { name: 'Sixteen words, one line more', make: (r) => ({ words: [...ORDER, ...ORDER].map((length) => r.word(length, LETTERS)), width: 10 }), want: () => 49, breaks: 'The same slip with more words. With the fewest lines the cost is 72, and with one line more it is 49.', catches: ['Takes the fewest lines first'] },
    { name: 'Most words, one letter each', size: 5000, make: (r, n) => ({ words: Array(n).fill('a'), width: 100 }), want: ({ words }) => Math.ceil(words.length / 50) - 1, breaks: 'Trying every way to break. 50 letters with their spaces take 99 places, so each line but the last has 1 free, and there are 100 lines.', catches: ['every-line', 'Forgets the spaces'] },
    { name: 'Most words, each in its own line', size: 5000, make: (r, n) => ({ words: Array.from({ length: n }, () => r.word(51, LETTERS)), width: 100 }), want: ({ words }) => (words.length - 1) * 2401, breaks: 'A function that calls itself once for each line. There are 5,000 lines of one word with 49 free places, and Python stops after 1,000 calls.', catches: ['every-line: python', 'Charges the last line as well'] },
    { name: 'Most words, by chance', size: 5000, make: 'random', breaks: 'Filling each line as far as it goes, and trying all ways. The free places differ from line to line, and small savings add up.', catches: ['every-line', 'Fills each line as far as it can', 'Fills the lines from the last one backwards'] },
    { name: 'Most words, where more lines cost less', size: 5000, make: (r, n) => ({ words: Array.from({ length: n }, (_, i) => r.word(ORDER[i % ORDER.length], LETTERS)), width: 10 }), breaks: 'Comparing the number of lines before the cost. Over the whole text the fewest lines cost more than twice as much as the best ones.', catches: ['every-line', 'Takes the fewest lines first'] },
    { name: 'Most words, short and long in turn', size: 5000, make: (r, n) => ({ words: Array.from({ length: n }, (_, i) => r.word(i % 3 ? r.int(1, 4) : r.int(30, 60), LETTERS)), width: 100 }), breaks: 'Giving the long words what is left. A line that is not quite full often makes room for the next long word.', catches: ['every-line', 'Fills each line as far as it can'] },
  ],
  random: (r, n = null) => {
    const width = n ? 100 : r.int(4, 9)
    return { words: Array.from({ length: n ?? r.int(1, 7) }, () => r.word(r.int(1, n ? 12 : r.pick([2, 4, width])), LETTERS)), width }
  },
  worst: (n) => ({ words: Array(n).fill('ab'), width: 11 }),
  approaches: [{ code: { js: `
function leastCost(words, width) {
  const n = words.length;
  const best = [0];                                    //@ begin
  for (let end = 1; end <= n; end++) {
    let used = -1;
    best[end] = Infinity;
    for (let begin = end - 1; begin >= 0; begin--) {
      used += 1 + words[begin].length;                 //@ line
      if (used > width) break;                         //@ full
      const free = end === n ? 0 : width - used;       //@ line
      best[end] = Math.min(best[end], best[begin] + free * free);  //@ line
    }
  }
  return best[n];                                      //@ end
}
` } }],
}
