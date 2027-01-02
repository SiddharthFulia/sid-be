// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const HEAVY = 2147483647
export default {
  level: 'hard',
  sections: ['two-pointers', 'sorting'],
  call: {
    name: 'checkNumber',
    takes: { crates: { type: 'int[]', label: 'Weights of the crates', min: 0, max: HEAVY, least: 1, upTo: 250000, most: 6 } },
    gives: 'long',
  },
  examples: [
    { in: { crates: [6, 11, 3, 13] }, out: 13, why: 'The scale prints 17, 9, 19, 14, 24 and 16. Their XOR is 13.' },
    { in: { crates: [4, 4, 1] }, out: 8, why: 'The sums are 8, 5 and 5. The two fives cancel out.' },
    { in: { crates: [9] }, out: 0, why: 'There is no second crate, so nothing is printed.' },
  ],
  hidden: [
    { name: 'Two crates of 1', in: { crates: [1, 1] }, breaks: 'Forgetting the carry. Two ones cancel out at their own place, but one goes up to the next.', catches: ['Leaves out the carries'] },
    { name: 'The carry comes from far below', in: { crates: [5, 3] }, breaks: 'Looking for a carry only one place lower. 5 + 3 is 8, because the last place pushes through all others.', catches: ['Looks for a carry only one place lower'] },
    { name: 'Three of the same', in: { crates: [6, 6, 6] }, breaks: 'Counting different weights only. All three pairs exist, each prints 12, and three times 12 leaves 12.', catches: ['Weighs equal crates only once'] },
    { name: 'Some weigh nothing', in: { crates: [0, 7, 0] }, breaks: 'Putting a crate on the scale twice. With itself the 7 prints 14, and no real pair here does that.', catches: ['Weighs each crate with itself too'] },
    { name: 'The two heaviest', in: { crates: [2147483647, 2147483647] }, breaks: 'Sums in 32 bits. This one is 4,294,967,294, and with a sign it turns into −2.', catches: ['Keeps the sign of a 32-bit number'] },
    { name: 'Just over the edge', in: { crates: [1, 2147483647] }, breaks: 'Dropping the carry out of the highest place. The sum is 2,147,483,648, a single one that no weight has.', catches: ['Keeps the sign of a 32-bit number', 'Leaves out the carries'] },
    { name: 'One pair is too heavy', in: { crates: [300000000, 2000000000, 100000000] }, breaks: 'A minus sign that comes from one sum only. 2,300,000,000 lies above the largest 32-bit number, the other two sums below it.', catches: ['Keeps the sign of a 32-bit number'] },
    { name: 'Two thousand by chance', size: 2000, make: 'random', breaks: 'Any slip in the counting: one carry too many or too few turns a place of the answer over.', catches: ['Leaves out the carries', 'Looks for a carry only one place lower', 'Weighs each crate with itself too'] },
    { name: 'Largest size, by chance', size: 250000, make: 'random', breaks: 'Looking at every pair. These are more than 31 billion additions.', catches: ['every-pair'] },
    { name: 'Largest size, backwards', size: 250000, make: (r, n) => ({ crates: Array.from({ length: n }, (_, i) => (n - i) * 8000) }), breaks: 'Two pointers on a list that has not been sorted. Here the heaviest crate stands at the front.', catches: ['every-pair'] },
    { name: 'Largest size, nearly all equal', size: 250000, make: (r, n) => ({ crates: [0, ...Array(n - 1).fill(HEAVY)] }), want: () => 2147483649, breaks: 'Counting in 32 bits. The 249,999 heavy crates make more than 31 billion pairs, and at every place all of them carry.', catches: ['every-pair', 'Keeps the sign of a 32-bit number', 'Weighs equal crates only once'] },
  ],
  random: (r, n) => ({ crates: r.ints(n || r.int(1, 6), 0, n ? HEAVY : r.pick([3, 7, 15, 31])) }),
  worst: (n) => ({ crates: Array.from({ length: n }, (_, i) => ((i * 48271) % 65521) * 32749) }),
  approaches: [{ code: { js: `
function checkNumber(crates) {
  const n = crates.length;
  let rests = [...crates].sort((a, b) => a - b), answer = 0;   //@ begin
  for (let place = 30; place >= 0; place--) {
    const worth = 2 ** place;
    let m = 0;
    while (m < n && rests[m] < worth) m++;
    const zeros = rests.slice(0, m);           //@ split
    const ones = rests.slice(m).map((x) => x - worth);   //@ split
    if ((ones.length * (n - 1)) % 2 === 1) answer ^= worth;   //@ split own
    let carries = (ones.length * (ones.length - 1)) / 2, j = m;   //@ carry
    for (const rest of ones) {
      while (j > 0 && zeros[j - 1] + rest >= worth) j--;
      carries += m - j;                        //@ mixed
    }
    if (carries % 2 === 1) answer ^= 2 * worth;   //@ pass
    rests = merge(zeros, ones);                //@ merge
  }
  return answer >>> 0;                         //@ end
}

function merge(a, b) {
  const all = new Array(a.length + b.length);
  for (let i = 0, j = 0, k = 0; k < all.length; k++) {
    all[k] = j === b.length || (i < a.length && a[i] <= b[j]) ? a[i++] : b[j++];
  }
  return all;
}
` } }],
}
