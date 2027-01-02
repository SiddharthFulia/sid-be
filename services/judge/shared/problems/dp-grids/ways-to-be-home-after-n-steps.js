// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const M = 1000000007
const chosen = (n) => { if (n % 2) return 0; let out = 1n; for (let i = 1n; i <= BigInt(n / 2); i++) out = (out * (BigInt(n) + 1n - i)) / i; return Number(out % BigInt(M)) }
export default {
  level: 'easy',
  sections: ['dp-advanced'],
  call: {
    name: 'waysHome',
    takes: { n: { type: 'int', label: 'Steps', min: 0, max: 1000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 4 }, out: 6, why: 'With R for right and L for left: RRLL, RLRL, RLLR, LRRL, LRLR and LLRR. The other 10 of the 16 walks end somewhere else.' },
    { in: { n: 3 }, out: 0, why: 'After 3 steps you are 1 or 3 houses away, never at the door.' },
    { in: { n: 6 }, out: 20, why: 'Any 3 of the 6 steps can be the ones to the left, and that is possible in 20 ways.' },
  ],
  hidden: [
    { name: 'No step at all', in: { n: 0 }, breaks: 'Giving back 0 because nobody walks. You are at the door already, and that is one way.', catches: ['Nothing to count without a step'] },
    { name: 'A single step', in: { n: 1 }, breaks: 'Halving the steps and rounding down. After one step you stand next door, on one side or the other.', catches: ['Halves an odd number of steps'] },
    { name: 'Out and back', in: { n: 2 }, breaks: 'A street that begins at your door. You can go out to the left just as well, so there are 2 ways.', catches: ['The street begins at the door', 'The street is one house too short'] },
    { name: 'An odd number', in: { n: 7 }, breaks: 'Halving 7 to 3 and choosing 3 steps to the left. Then 4 go to the right, and you end one house away.', catches: ['Halves an odd number of steps'] },
    { name: 'Eight steps', in: { n: 8 }, breaks: 'Writing the new numbers into the row that is still being read. The house on the left has changed by then.', catches: ['Writes into the row it reads from', 'The street is one house too short'] },
    { name: 'More than 32 bits', size: 36, make: (r, n) => ({ n }), want: ({ n }) => chosen(n), breaks: 'Adding up in 32 bits without remainders. There are 9,075,135,300 ways.', catches: ['every-walk: js, python, java', 'The street begins at the door'] },
    { name: 'More than 17 digits', size: 80, make: (r, n) => ({ n }), want: ({ n }) => chosen(n), breaks: 'Taking the remainder only at the end. JavaScript numbers are not exact any more by then.', catches: ['every-walk', 'Takes the remainder only at the end'] },
    { name: 'Largest size', size: 1000, make: (r, n) => ({ n }), want: ({ n }) => chosen(n), breaks: 'Following every walk. The number of walks has 302 digits.', catches: ['every-walk', 'Takes the remainder only at the end', 'Writes into the row it reads from'] },
    { name: 'Largest odd size', size: 999, make: (r, n) => ({ n: n - 1 + (n % 2) }), want: () => 0, breaks: 'Looking for a walk until one is found. With an odd number of steps none ever ends at the door.', catches: ['every-walk', 'Halves an odd number of steps'] },
    { name: 'A little less than the largest', size: 998, make: (r, n) => ({ n: n - (n % 2) }), want: ({ n }) => chosen(n), breaks: 'A street that ends one house too early on both sides. Two walks are missing: straight out and straight back.', catches: ['every-walk', 'The street is one house too short'] },
  ],
  random: (r, n) => ({ n: n ?? r.int(0, 10) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function waysHome(n) {
  const far = Math.floor(n / 2), door = far + 1;
  let ways = new Array(2 * far + 3).fill(0);
  ways[door] = 1;                                          //@ begin
  for (let step = 1; step <= n; step++) {
    const after = new Array(2 * far + 3).fill(0);
    for (let h = 1; h <= 2 * far + 1; h++) {
      after[h] = (ways[h - 1] + ways[h + 1]) % 1000000007;   //@ add
    }
    ways = after;
  }
  return ways[door];                                       //@ end
}
` } }],
}
