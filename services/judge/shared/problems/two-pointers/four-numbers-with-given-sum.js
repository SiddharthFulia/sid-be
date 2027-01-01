// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'fourSlips',
    takes: {
      slips: { type: 'int[]', label: 'Slips', min: -1000000000, max: 1000000000, least: 4, upTo: 200, most: 8 },
      gap: { type: 'long', label: 'Gap', min: -4000000000, max: 4000000000 },
    },
    gives: 'int[][]',
  },
  examples: [
    { in: { slips: [6, 1, 4, 1, -1, -4], gap: 7 }, out: [[-4, 1, 4, 6], [-1, 1, 1, 6]], why: 'The first group can be laid with either of the two slips over 1, but it counts once. The second one needs both of them.' },
    { in: { slips: [5, 5, 5, 5, 5], gap: 20 }, out: [[5, 5, 5, 5]], why: 'There are five ways to leave one slip out, and all of them give the same four amounts.' },
    { in: { slips: [9, 2, -3, 8], gap: 15 }, out: [], why: 'Only one group is possible here, and it makes 16.' },
    { in: { slips: [3, -7, 0, 10, 4, -2], gap: 1 }, out: [[-7, -2, 0, 10]], why: '-7 + 4 + 4 + 0 would make 1 as well, but there is only one slip over 4.' },
  ],
  cases: [
    { name: 'A spare slip of the smallest', in: { slips: [-1, 4, -1, 2, 3], gap: 8 } },
    { name: 'Four equal slips', in: { slips: [2, 2, 2, 2], gap: 8 } },
    { name: 'The two smallest are equal', in: { slips: [-3, 7, -3, 1, 4], gap: 5 } },
    { name: 'Three equal ones in a group', in: { slips: [1, 6, 1, 0, 1, 2], gap: 9 } },
    { name: 'Two pairs of equal slips', in: { slips: [4, -2, 4, -2, 0, 1], gap: 4 } },
    { name: 'Same start, several ends', in: { slips: [0, 1, 2, 9, 3, 8, 4, 7], gap: 12 } },
    { name: 'Spare slips of the two largest', in: { slips: [5, 2, 0, 5, 1, 2], gap: 8 } },
    { name: 'Largest amounts', in: { slips: [1000000000, 1000000000, 1000000000, 1000000000, 5], gap: 4000000000 } },
    { name: 'Smallest amounts', in: { slips: [-1000000000, -1000000000, -1000000000, 7, -1000000000], gap: -4000000000 } },
    { name: 'A sum of three billion and one', in: { slips: [1, 1000000000, -5, 1000000000, 1000000000], gap: 3000000001 } },
  ],
  large: [40, 200],
  same: 'any order inside too',
  random(r, n) {
    if (n) return { slips: r.ints(n, -1000, 1000), gap: r.int(-500, 500) }
    const slips = r.ints(r.int(4, 7), -r.int(1, 5), r.int(2, 8))
    return { slips, gap: r.chance(0.8) ? r.shuffle(slips).slice(0, 4).reduce((a, b) => a + b, 0) : r.int(-10, 20) }
  },
  worst: (n) => ({ slips: range(0, n).map((i) => 2 * i - n + (n % 2)), gap: 1 }),
  approaches: [{ code: { js: `
function fourSlips(slips, gap) {
  const s = [...slips].sort((a, b) => a - b);                  //@ sort
  const n = s.length, found = [];
  for (let i = 0; i < n - 3; i++) {
    if (i > 0 && s[i] === s[i - 1]) continue;                  //@ first
    for (let j = i + 1; j < n - 2; j++) {
      if (j > i + 1 && s[j] === s[j - 1]) continue;            //@ second
      let lo = j + 1, hi = n - 1;
      while (lo < hi) {
        const sum = s[i] + s[j] + s[lo] + s[hi];
        if (sum < gap) lo++;                                   //@ small
        else if (sum > gap) hi--;                              //@ large
        else {
          found.push([s[i], s[j], s[lo], s[hi]]);              //@ found
          lo++;                                                //@ found
          hi--;                                                //@ found
          while (lo < hi && s[lo] === s[lo - 1]) lo++;         //@ third
        }
      }
    }
  }
  return found;                                                //@ end
}
` } }],
}
