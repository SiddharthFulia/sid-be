// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['strings', 'matrices'],
  call: {
    name: 'mirrorWalks',
    takes: { hall: { type: 'string[]', label: 'Rows of the hall', least: 1, upTo: 120, most: 5 } },
    gives: 'int',
    valid: ({ hall }) => (!hall[0].length || hall[0].length > 120 || hall.some((row) => row.length !== hall[0].length) ? 'All rows need the same length, 1 to 120 letters.' : hall.some((row) => [...row].some((c) => c < 'a' || c > 'z')) ? 'Only small letters from a to z.' : undefined),
  },
  examples: [
    { in: { hall: ['mms', 'ooo', 'ooo', 'smm'] }, out: 4, why: 'Three walks read moooom and one reads mmoomm. All others differ in some pair of letters, for example mmooom.' },
    { in: { hall: ['dad', 'aaa', 'bad'] }, out: 6, why: 'All six walks count. They read dadad, daaad and dabad, and daaad is there four times.' },
    { in: { hall: ['go', 'on'] }, out: 0, why: 'Each walk begins with g and ends with n.' },
  ],
  hidden: [
    { name: 'A single tile', in: { hall: ['k'] }, breaks: 'A loop that takes at least one step. One letter reads the same both ways, so the answer is 1.' },
    { name: 'One column, no middle tile', in: { hall: ['n', 'o', 'o', 'n'] }, breaks: 'Waiting until both walkers stand on the same tile. With four tiles they end side by side.', catches: ['Lets the walkers meet on one tile only'] },
    { name: 'One row that does not fit', in: { hall: ['tent'] }, breaks: 'Looking at the first and the last letter only. The two in the middle differ.' },
    { name: 'Two walks, one word', in: { hall: ['ee', 'ee'] }, breaks: 'Collecting the words. Both walks read eee, and both count.', catches: ['Counts words instead of walks'] },
    { name: 'One goes right, the other up', in: { hall: ['us', 'uu'] }, breaks: 'Letting both walkers take the same kind of step. The first one goes down here, the second one to the left.', catches: ['Moves both walkers in the same way'] },
    { name: 'They walk past each other', in: { hall: ['sso', 'ous'] }, breaks: 'Comparing only how far apart the two rows are. The first walker stands below the second one here, and no step joins them.', catches: ['Counts walkers that have passed each other'] },
    { name: 'The corners differ', in: { hall: ['pqr', 'qqq', 'rqs'] }, breaks: 'Starting with one pair without looking at the letters on the two corners.', catches: ['Does not compare the two corners'] },
    { name: 'More rows than columns', in: { hall: ['ab', 'ba', 'ab', 'ba', 'aa'] }, breaks: 'Mixing up rows and columns. After one step to the right the first walker can only go down.' },
    { name: 'Largest size, by chance', size: 120, make: 'random', breaks: 'Reading every walk. There are more than 10⁷⁰ of them.', catches: ['every-walk', 'Takes the remainder only at the end'] },
    { name: 'Largest size, a single letter', size: 120, make: (r, n) => ({ hall: r.list(n, () => 'e'.repeat(n)) }), breaks: 'Skipping pairs because their letters differ. Here all are equal and every pair that can still meet is needed.', catches: ['every-walk', 'Takes the remainder only at the end'] },
    { name: 'Largest size, one column less', size: 120, make: (r, n) => ({ hall: r.list(n, (i) => r.list(n - 1, (k) => (i + k === 0 || i + k === 2 * n - 3 ? 'a' : r.pick('aab'))).join('')) }), breaks: 'Meeting on one tile. The walks have an even number of tiles here, so there is no tile in the middle.', catches: ['every-walk', 'Lets the walkers meet on one tile only', 'Takes the remainder only at the end'] },
    { name: 'Largest size, two halves', size: 120, make: (r, n) => ({ hall: r.list(n, (i) => r.list(n, (k) => (i + k < n - 1 ? 'x' : i + k === n - 1 ? 'y' : 'z')).join('')) }), want: ({ hall }) => (hall.length > 1 ? 0 : 1), breaks: 'Noticing only at the very end that nothing fits. The first pair of letters differs already.', catches: ['every-walk'] },
  ],
  random(r, n) {
    const rows = n ?? r.int(1, 4), cols = n ?? r.int(1, 4), from = n ? 'ab' : r.pick(['a', 'ab', 'aab', 'abc'])
    return { hall: r.list(rows, () => r.list(cols, () => r.pick(from)).join('')) }
  },
  approaches: [{ code: { js: `
function mirrorWalks(hall) {
  const M = 1000000007, rows = hall.length, cols = hall[0].length, last = rows + cols - 2;
  const empty = () => Array.from({ length: rows + 1 }, () => new Array(rows + 1).fill(0));
  let pairs = empty();                                       // one more row and column of zeros
  if (hall[0][0] === hall[rows - 1][cols - 1]) pairs[1][rows - 1] = 1;   //@ begin
  for (let s = 1; 2 * s <= last; s++) {
    const more = empty();                                    //@ step
    for (let i = Math.max(0, s - cols + 1); i <= Math.min(s, rows - 1); i++) {
      const here = pairs[i + 1], above = pairs[i];
      const end = Math.min(rows - 1, last - 2 * s + i);
      for (let j = Math.max(i, rows - 1 - s); j <= end; j++) {
        if (hall[i][s - i] !== hall[j][last - s - j]) continue;   //@ same
        more[i + 1][j] = (here[j] + here[j + 1] + above[j] + above[j + 1]) % M;   //@ add
      }
    }
    pairs = more;
  }
  let all = 0;
  for (const line of pairs) for (const count of line) all = (all + count) % M;
  return all;                                                //@ end
}
` } }],
}
