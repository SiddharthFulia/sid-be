// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['strings'],
  call: {
    name: 'countMelodies',
    takes: { bells: { type: 'string', label: 'Strokes of the tune', least: 1, upTo: 1000, most: 7, letters: 'a-e', lettersSay: 'only the letters a to e' } },
    gives: 'int',
  },
  examples: [
    { in: { bells: 'babbcb' }, out: 8, why: 'The melodies are a, b, c, bb, bbb, bbbb, bab and bcb. Most of them can be made in several ways, bb for example from six pairs of strokes, and still count once.' },
    { in: { bells: 'ebea' }, out: 5, why: 'The three single bells, then ee and ebe.' },
    { in: { bells: 'ccc' }, out: 3, why: 'One, two or three strokes of the same bell.' },
  ],
  hidden: [
    { name: 'A single stroke', in: { bells: 'd' }, breaks: 'Counting the silence when all strokes are left out. A melody has at least one stroke, so there is 1.' },
    { name: 'The same bell twice', in: { bells: 'ee' }, breaks: 'Putting a stroke on both sides of what stands between, and forgetting that nothing may stand there. Both e and ee count.', catches: ['Forgets the double stroke'] },
    { name: 'One more in the middle', in: { bells: 'cdcc' }, breaks: 'Adding the single stroke anew for the outer pair. The c in between has brought it into the count already.', catches: ['Counts the single stroke again'] },
    { name: 'Two more in the middle', in: { bells: 'dadcdbd' }, breaks: 'Doubling what stands between the outer strokes and keeping all of it. Some of these melodies have been built around the same middle before.', catches: ['Keeps what was there before'] },
    { name: 'Far apart', in: { bells: 'aecba' }, breaks: 'Looking only at strokes that follow each other directly. The two a stand at the ends, and each bell in between fits into them.', catches: ['Only strokes side by side'] },
    { name: 'Nothing twice', in: { bells: 'bdeca' }, breaks: 'Any rule that needs a pair. Five bells, each rung once, give five melodies of a single stroke.' },
    { name: 'The same from both ends', in: { bells: 'cadeadac' }, breaks: 'Counting the places a melody can be taken from. The whole tune is a palindrome here, and its parts come twice.', catches: ['Counts places and not melodies'] },
    { name: 'Four times round', in: { bells: 'abcdabcdabcdabcd' }, breaks: 'Taking the nearest stroke of the same bell for the outer pair. The one furthest away leaves the most room.', catches: ['Encloses with the nearest stroke', 'Keeps what was there before'] },
    { name: 'Largest size, by chance', size: 1000, make: 'random', breaks: 'Trying every way to leave strokes out. There are more of them than atoms in the universe.', catches: ['every-selection', 'Encloses with the nearest stroke'] },
    { name: 'Largest size, always the same bell', size: 1000, make: (r, n) => ({ bells: 'e'.repeat(n) }), want: ({ bells }) => bells.length, breaks: 'Counting selections. Each length from 1 to 1,000 is one melody, in however many ways it can be made.', catches: ['every-selection', 'Counts places and not melodies'] },
    { name: 'Largest size, one bell after the other', size: 1000, make: (r, n) => ({ bells: upTo(n).map((i) => 'abcde'[Math.floor((5 * i) / n)]).join('') }), want: ({ bells }) => bells.length, breaks: 'Adding up two stretches without taking away what both contain. All strokes of a bell stand together, so no melody has two bells.', catches: ['every-selection', 'Forgets the double stroke'] },
    { name: 'Two bells in turn, 999 strokes', size: 999, make: (r, n) => ({ bells: 'ad'.repeat(n).slice(0, n) }), breaks: 'Keeping melodies that the next pair further in has made already. There are almost 500 pairs inside each other here.', catches: ['every-selection', 'Keeps what was there before', 'Can go below 0'] },
    { name: 'Largest size, five bells in turn', size: 1000, make: (r, n) => ({ bells: 'abcde'.repeat(n).slice(0, n) }), breaks: 'A difference without a correction. In many places the larger number has the smaller remainder.', catches: ['every-selection', 'Can go below 0'] },
    { name: 'Up and down, 999 strokes', size: 999, make: (r, n) => ({ bells: 'abcdeedcba'.repeat(n).slice(0, n) }), breaks: 'Mixing up the three cases. Strokes side by side, one stroke in between and many in between all happen here.', catches: ['every-selection', 'Can go below 0'] },
  ],
  random(r, n) {
    return { bells: r.word(n ?? r.int(1, 7), n ? 'abcde' : r.pick(['ab', 'abc', 'abcde', 'aab'])) }
  },
  worst: (n) => ({ bells: 'abcde'.repeat(n).slice(0, n) }),
  approaches: [{ code: { js: `
function countMelodies(bells) {
  const n = bells.length, M = 1000000007;
  const count = Array.from({ length: n + 1 }, () => new Array(n).fill(0));   //@ begin
  const first = {};
  for (let i = n - 1; i >= 0; i--) {
    first[bells[i]] = i;                                   //@ row
    const share = { a: 0, b: 0, c: 0, d: 0, e: 0 };
    let total = 0;
    for (let j = i; j < n; j++) {
      const bell = bells[j], a = first[bell];
      let now = 1;
      if (a < j) {
        now = count[a + 1][j - 1] + 2;                     //@ pair
      }
      total = (total - share[bell] + now + M) % M;         //@ swap
      share[bell] = now;
      count[i][j] = total;
    }
  }
  return count[0][n - 1];                                  //@ end
}
` } }],
}
