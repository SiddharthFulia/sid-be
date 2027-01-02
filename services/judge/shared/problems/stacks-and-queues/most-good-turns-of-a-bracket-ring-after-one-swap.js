// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function wheel(r, n, top) {
  let depth = 0, row = ''
  for (let left = n - (n % 2); left > 0; left--) {
    const up = depth === 0 || (depth < top && depth < left && r.chance(0.5))
    depth += up ? 1 : -1
    row += up ? '(' : ')'
  }
  return turned(row + (n % 2 ? '(' : ''), r.int(0, n - 1))
}
const turned = (row, by) => row.slice(by) + row.slice(0, by)
export default {
  level: 'very hard',
  sections: ['strings'],
  call: {
    name: 'mostGoodTurns',
    takes: { ring: { type: 'string', label: 'Brackets on the rim', letters: '()', lettersSay: 'only round brackets', least: 1, upTo: 200000, most: 12 } },
    gives: 'int',
  },
  examples: [
    { in: { ring: '()))()(()(' }, out: 4, why: 'As it stands, two turns are good. Swap the third bracket and the last one, and the rim reads ()()()(()). Now four turns are good, one for each group.' },
    { in: { ring: '()()()' }, out: 3, why: 'Three turns are good already. Every swap of two different brackets makes it worse, so leave the wheel as it is.' },
    { in: { ring: ')(()()()' }, out: 4, why: 'One turn is good, the one that begins at the second bracket. Swap the first two, and the rim reads ()()()() with four good turns.' },
    { in: { ring: '(()((' }, out: 0, why: 'Four open and one closes. No swap changes that, so something is always left over.' },
  ],
  hidden: [
    { name: 'A single bracket', in: { ring: '(' }, breaks: 'Looking for two brackets to swap. There is only one, it is never closed, and the answer is 0.' },
    { name: 'One pair, the wrong way round', in: { ring: ')(' }, breaks: 'Reading only from the mark. The wheel can be turned by one, and then the pair is closed properly.' },
    { name: 'One closing bracket too many', in: { ring: '))(())(' }, breaks: 'Forgetting to count both kinds. There are four that close and only three that open, so no turn can ever be good.', catches: ['Forgets to count both kinds'] },
    { name: 'Side by side already', in: { ring: '()()()()' }, breaks: 'Swapping in any case. Four turns are good, and after each swap of two different brackets there are fewer.', catches: ['Swaps even when that makes it worse'] },
    { name: 'One pair around many', in: { ring: '())(()()' }, breaks: 'Only adding to the good turns that are there. Here it pays to give up the one good turn and take four new ones.', catches: ['Keeps the lowest points in any case', 'Never swaps anything'] },
    { name: 'Four pairs in each other', in: { ring: '(((())))' }, breaks: 'Swapping only an outer pair, which makes two good turns. The pair inside it makes three.', catches: ['Swaps outer pairs only'] },
    { name: 'The mark halfway up', in: { ring: ')()())((' }, breaks: 'Measuring heights from the mark. The lowest point lies two below it, and height 1 and 2 have to be counted from there.', catches: ['Measures heights from the mark'] },
    { name: 'A small hill before a large one', in: { ring: '()(()()()())' }, breaks: 'Carrying the count of one hill over to the next. The first has one point at height 1, the second five, and no swap lowers all six.', catches: ['Keeps the lowest points in any case'] },
    { name: 'Two hills, one swap', in: { ring: '((()))(())' }, breaks: 'Adding up what every hill could give. One swap lowers one piece only, here the one with two points at height 2.', catches: ['Adds up the points of all hills'] },
    { name: 'Largest size, all side by side', size: 200000, make: (r, n) => ({ ring: '()'.repeat(n >> 1) + (n % 2 ? '(' : '') }), want: ({ ring }) => (ring.length % 2 ? 0 : ring.length / 2), breaks: 'Trying the swaps one after the other. There are 10 billion of them here, and not one is any good.', catches: ['try-every-swap', 'Swaps even when that makes it worse'] },
    { name: 'Largest size, one high mountain', size: 200000, make: (r, n) => ({ ring: '('.repeat(n >> 1) + ')'.repeat(n >> 1) }), want: ({ ring }) => Math.min(3, ring.length / 2), breaks: 'Looking into the brackets by recursion. 100,000 pairs lie in each other here.', catches: ['try-every-swap', 'Swaps outer pairs only'] },
    { name: 'Largest size, one pair around all', size: 200000, make: (r, n) => ({ ring: turned(`(${'()'.repeat((n >> 1) - 1)})`, n >> 2) }), want: ({ ring }) => ring.length / 2, breaks: 'Keeping the one good turn. Swapping the outer pair gives 100,000 of them.', catches: ['try-every-swap', 'Keeps the lowest points in any case'] },
    { name: 'Largest size, two too many', size: 200000, make: (r, n) => ({ ring: r.shuffle(['(('.slice(n % 2), ...'()'.repeat((n >> 1) - 1)].join('').split('')).join('') }), want: () => 0, breaks: 'Forgetting to count both kinds at the end. In such a long ring two more that open are hard to see.', catches: ['Forgets to count both kinds', 'try-every-swap'] },
    { name: 'Largest size, low hills by chance', size: 200000, make: 'random', breaks: 'Small slips with the heights 0, 1 and 2. Each of them comes up tens of thousands of times here.', catches: ['try-every-swap', 'Never swaps anything', 'Swaps outer pairs only', 'Adds up the points of all hills'] },
    { name: 'Largest size, shuffled', size: 200000, make: (r, n) => ({ ring: r.shuffle([...'()'.repeat(n >> 1)]).join('') }), breaks: 'Beginning at the mark. The path wanders hundreds of steps up and down, and its lowest point lies somewhere.', catches: ['try-every-swap', 'Measures heights from the mark'] },
  ],
  random: (r, n = r.int(1, 10)) => ({ ring: r.chance(n > 10 ? 0 : 0.15) ? r.word(n, '()') : wheel(r, n, n > 10 ? 4 : r.pick([2, 3, 4])) }),
  worst: (n) => ({ ring: '()'.repeat(n >> 1) + (n % 2 ? '(' : '') }),
  approaches: [{ code: { js: `
function mostGoodTurns(ring) {
  const n = ring.length;
  let depth = 0, low = 0, start = 0;
  for (let i = 0; i < n; i++) {                    //@ find
    depth += ring[i] === "(" ? 1 : -1;             //@ find
    if (depth < low) {                             //@ find
      low = depth;
      start = i + 1;
    }
  }
  if (depth !== 0) return 0;                       //@ odd

  let zeros = 0, ones = 0, twos = 0, bestOnes = 0, bestTwos = 0;   //@ cut
  for (let i = 0; i < n; i++) {
    depth += ring[(start + i) % n] === "(" ? 1 : -1;
    if (depth === 0) {
      zeros++;                                     //@ zero
      bestOnes = Math.max(bestOnes, ones);         //@ zero
      ones = 0;
    } else if (depth === 1) {
      ones++;
      bestTwos = Math.max(bestTwos, twos);         //@ one
      twos = 0;
    } else if (depth === 2) {
      twos++;
    }
  }
  return Math.max(zeros, bestOnes, zeros + bestTwos);   //@ end
}
` } }],
}
