// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const from = (a, b) => upTo(b - a + 1).map((i) => a + i)
export default {
  level: 'hard',
  sections: ['strings'],
  call: {
    name: 'fewestStrokes',
    takes: { fence: { type: 'string', label: 'Colours of the boards', least: 1, upTo: 150, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { fence: 'rbgrgb' }, out: 4, why: 'The first board gets r. Then b goes over all the others, g over the middle three of them, and r over the one in their middle. Board by board it would be 6.' },
    { in: { fence: 'gbbgyyg' }, out: 3, why: 'One long stroke of g over all seven boards. Then b over the second and the third, and y over the fifth and the sixth.' },
    { in: { fence: 'yyyy' }, out: 1, why: 'Boards of the same colour side by side need a single stroke.' },
  ],
  hidden: [
    { name: 'A single board', in: { fence: 'k' }, breaks: 'A loop over pairs of boards that never runs. One board still needs one stroke.' },
    { name: 'Two colours in turn', in: { fence: 'ovov' }, breaks: 'Counting the colours. Two strokes can show one long block inside another one, but not four blocks.', catches: ['Counts the colours', 'Counts the blocks'] },
    { name: 'Wide blocks', in: { fence: 'mmppmm' }, breaks: 'Counting the blocks of equal colours. The m goes under the p and is seen on both sides, so 2 strokes do for 3 blocks.', catches: ['Counts the blocks'] },
    { name: 'One colour, all boards', in: { fence: 'eeeee' }, breaks: 'Letting a stroke serve two boards at most. Here one stroke is seen on all five.', catches: ['Lets a stroke serve only two boards'] },
    { name: 'One colour seen four times', in: { fence: 'sasisos' }, breaks: 'Joining the boards in pairs. One stroke of s is seen on four boards, and two pairs would need two.', catches: ['Lets a stroke serve only two boards'] },
    { name: 'The frequent colour inside', in: { fence: 'htmtmth' }, breaks: 'Painting the most frequent colour first. The t comes three times, but the h has to go under everything.', catches: ['Paints the most frequent colour first'] },
    { name: 'Two colours that cross', in: { fence: 'lifelf' }, breaks: 'Letting the first board share its stroke whenever it can. The l twice and the f twice are in each other’s way, so only one pair is joined.' },
    { name: 'Better not to share', in: { fence: 'winkwni' }, breaks: 'Going on to the next board of the same colour in any case. The w in the middle cuts both other pairs apart.', catches: ['Shares with the next equal board every time'] },
    { name: 'Largest size, two colours in turn', size: 150, make: (r, n) => ({ fence: upTo(n).map((i) => 'dz'[i % 2]).join('') }), want: () => 76, breaks: 'Asking for the same pieces again and again. One long stroke and 75 short ones are enough.', catches: ['every-way-for-the-first-board', 'Counts the blocks'] },
    { name: 'Largest size, one colour', size: 150, make: (r, n) => ({ fence: 'q'.repeat(n) }), want: () => 1, breaks: 'A recursion without memory. Every board can share with every later one, which gives the most branches of all.', catches: ['every-way-for-the-first-board', 'Lets a stroke serve only two boards'] },
    { name: 'Largest size, all 26 colours', size: 150, make: 'random', breaks: 'A rule that picks one colour and paints it first. With so many colours that cross each other, no such rule holds.', catches: ['Paints the most frequent colour first', 'Shares with the next equal board every time', 'every-way-for-the-first-board'] },
  ],
  random: (r, n) => ({ fence: r.word(n ?? r.int(1, 6), n ? 'abcdefghijklmnopqrstuvwxyz' : 'rbgy'.slice(0, r.int(1, 4))) }),
  worst: (n) => ({ fence: upTo(n).map((i) => 'abac'[i % 4]).join('') }),
  approaches: [{ code: { js: `
function fewestStrokes(fence) {
  const n = fence.length;
  const fewest = Array.from({ length: n + 1 }, () => new Array(n).fill(0));   //@ begin
  for (let i = n - 1; i >= 0; i--) {
    for (let j = i; j < n; j++) {
      let strokes = 1 + fewest[i + 1][j];                  //@ alone
      for (let k = i + 1; k <= j; k++) {
        if (fence[k] === fence[i]) {
          strokes = Math.min(strokes, fewest[i + 1][k - 1] + fewest[k][j]);   //@ share
        }
      }
      fewest[i][j] = strokes;
    }
  }
  return fewest[0][n - 1];                                 //@ end
}
` } }],
}
