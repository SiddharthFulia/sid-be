// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function longOne(r, n, deep, value) {
  const main = Math.min(deep, n), kids = range(0, n).map(() => [null, null]), depth = [0]
  for (let i = 1; i < main; i++) { kids[i - 1][r.int(0, 1)] = i; depth[i] = i }
  for (let i = main, tries = 0; i < n;) {
    const at = r.int(0, i - 1), side = r.int(0, 1)
    if (kids[at][side] === null && depth[at] + 1 < deep) { kids[at][side] = i; depth[i] = depth[at] + 1; i++ } else if (++tries > 50 * n) break
  }
  const cells = []
  let row = [0]
  while (row.length) { cells.push(...row.map((i) => (i === null ? null : value()))); row = row.flatMap((i) => (i === null ? [] : kids[i])) }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
export default {
  level: 'hard',
  sections: ['dp-advanced'],
  call: {
    name: 'bestEvening',
    takes: {
      top: { type: 'tree', label: 'Garland, level by level', min: -1000, max: 1000, least: 1, upTo: 20000, most: 9 },
      k: { type: 'int', label: 'Most lamps in a group', min: 1, max: 150 },
    },
    gives: 'int',
  },
  examples: [
    { in: { top: [5, 2, 6, -3, 1, 7, null, null, 3], k: 3 }, out: 22, why: 'The 5, 6 and 7 form a group of three lamps. The 3 and the 1 are on as well, each alone, because the 2 and the lamp with -3 are off. 5 + 6 + 7 + 3 + 1 = 22.' },
    { in: { top: [3, 8, null, 5, 6], k: 1 }, out: 14, why: 'No two neighbours may be on. The 8 is the brightest lamp, but it hangs next to all the others. Without it the 3, the 5 and the 6 can be on: 14.' },
    { in: { top: [-4, -1, -6], k: 2 }, out: 0, why: 'All three flicker, so leave them off.' },
  ],
  hidden: [
    { name: 'One lamp that flickers', in: { top: [-5], k: 1 }, breaks: 'Insisting that at least one lamp is on. Everything off brings 0, and that is more than -5.' },
    { name: 'One lamp as bright as can be', in: { top: [1000], k: 1 }, breaks: 'Starting to look at pairs of neighbours. There is one lamp, and it is on.' },
    { name: 'The whole garland fits', in: { top: [3, 1, 4, 2, 6], k: 50 }, breaks: 'Keeping the list for group sizes at 50 entries and reading places that no group here can reach. All five lamps make 16.' },
    { name: 'Exactly one too many', in: { top: [2, 5, 4], k: 2 }, breaks: 'Sharing out k places below a lamp that is on. It takes one of them itself, so three lamps are too many here.', catches: ['Lets a group grow to k + 1'] },
    { name: 'Both sides want the places', in: { top: [9, 2, 3, null, 4, 5], k: 3 }, breaks: 'Giving each side k - 1 places of its own. 9 with two lamps on the left and two on the right is a group of five.', catches: ['Gives each side k - 1 places'] },
    { name: 'Two groups and a dark lamp', in: { top: [1, 8, 9, 7, 6, 5], k: 2 }, breaks: 'Counting all lamps that are on below a lamp. The 1 is off, and then both branches have groups of their own.', catches: ['Forgets that a dark lamp parts the groups'] },
    { name: 'Two dark lamps in a row', in: { top: [6, 1, null, 2, null, 7], k: 1 }, breaks: 'Switching a child on because the lamp above it is off. 6 and 7 stay, and between them both the 1 and the 2 are off.', catches: ['Lights both children of a dark lamp'] },
    { name: 'The weakest lamp is a wrong guess', in: { top: [5, 4, 5, null, null, 5, 5], k: 2 }, breaks: 'Switching off the weakest lamp of a group that is too large. Without the 5 on the right three single lamps and the 4 are left.', catches: ['Switches off the weakest lamp'] },
    { name: 'A flickering lamp in between', in: { top: [-3, 6, 5, -4], k: 4 }, breaks: 'Keeping a group together at any price. The lamp with -3 stays off, and 6 and 5 shine alone.', catches: ['Believes that a larger group is brighter'] },
    { name: 'The smallest values', in: { top: [-1000, 1000, -1000, null, -1000, 1000], k: 2 }, breaks: 'Beginning a comparison with -1 or 0 as the smallest possible number. Here whole lists consist of large negative sums.', catches: ['Believes that a larger group is brighter'] },
    { name: 'A single cable, 500 lamps', size: 500, make: (r, n) => ({ top: longOne(r, n, 500, () => r.int(-200, 1000)), k: 7 }), breaks: 'Trying each lamp on and off. 500 lamps have more ways than there are atoms in the universe.', catches: ['every-choice', 'Switches off the weakest lamp'] },
    { name: 'Largest size, no neighbours', size: 20000, make: (r, n) => ({ top: r.tree(n, -1000, 1000), k: 1 }), breaks: 'Code that expects room for a second lamp in every group. With k = 1 each lamp that is on stands alone.', catches: ['every-choice', 'Lets a group grow to k + 1'] },
    { name: 'Largest size, by chance', size: 20000, make: 'random', breaks: 'Sharing the places out anew for each question from above. 150 sizes with up to 150 ways to share are too much for 20,000 lamps.', catches: ['every-choice', 'room-from-above'] },
    { name: 'Largest size, 500 levels, all bright', size: 20000, make: (r, n) => ({ top: longOne(r, n, 500, () => r.int(1, 1000)), k: 150 }), breaks: 'Switching off the weakest lamp again and again. All 20,000 lamps hang together at first, and no lamp flickers.', catches: ['every-choice', 'room-from-above'] },
  ],
  random: (r, n) => ({ top: r.tree(n ?? r.int(1, 8), n ? -1000 : -3, n ? 1000 : 9), k: n ? 150 : r.int(1, 4) }),
  approaches: [{ code: { js: `
function bestEvening(top, k) {
  function report(lamp) {
    if (!lamp) return [0];                                     //@ begin
    const left = report(lamp.left), right = report(lamp.right);
    const sizes = Math.min(k, left.length + right.length - 1);
    const sums = new Array(sizes + 1).fill(-Infinity);
    sums[0] = Math.max(...left) + Math.max(...right);          //@ off
    for (let a = 0; a < left.length; a++) {
      for (let b = 0; b < right.length && a + b < k; b++) {
        const light = lamp.value + left[a] + right[b];         //@ on
        if (light > sums[a + b + 1]) sums[a + b + 1] = light;  //@ on
      }
    }
    return sums;
  }

  return Math.max(...report(top));                             //@ end
}
` } }],
}
