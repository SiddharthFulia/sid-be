// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const sum = (xs) => xs.reduce((s, x) => s + x, 0)
const beats = (x) => `${x} beat${x === 1 ? '' : 's'}`
export default {
  level: 'very hard',
  sections: ['arrays', 'hashing'],
  call: {
    name: 'equalPassages',
    takes: {
      first: { type: 'int[]', label: 'Beats of the first song', min: 1, max: 100000, least: 1, upTo: 100000, most: 7 },
      second: { type: 'int[]', label: 'Beats of the second song', min: 1, max: 100000, least: 1, upTo: 100000, most: 7 },
    },
    gives: 'int[]',
    valid: ({ first, second }) => (first.length !== second.length ? 'Both songs need the same number of parts.' : [first, second].some((song) => song.some((x) => x > song.length)) ? `With ${first.length} parts in a song, each part lasts at most ${beats(first.length)}.` : undefined),
  },
  same: (got, want, { first, second }) => {
    if (!Array.isArray(got) || got.length !== 4 || !got.every(Number.isInteger)) return false
    const [a, b, c, d] = got, n = first.length
    return a >= 0 && a <= b && b < n && c >= 0 && c <= d && d < n && sum(first.slice(a, b + 1)) === sum(second.slice(c, d + 1))
  },
  examples: [
    { in: { first: [3, 1, 4, 3, 1], second: [5, 2, 2, 5, 2] }, out: [1, 4, 0, 2], why: 'Parts 1 to 4 of the first song last 1 + 4 + 3 + 1 = 9 beats, parts 0 to 2 of the second 5 + 2 + 2 = 9. Another right answer is [2, 2, 1, 2] with 4 beats.' },
    { in: { first: [3, 3, 3], second: [2, 2, 2] }, out: [0, 1, 0, 2], why: 'Two parts of 3 beats are as long as three parts of 2 beats. Here no shorter passages fit.' },
    { in: { first: [4, 2, 4, 1], second: [3, 3, 1, 3] }, out: [3, 3, 2, 2], why: 'A passage can be a single part: part 3 of the first song and part 2 of the second last 1 beat each.' },
  ],
  hidden: [
    { name: 'A single part in each song', in: { first: [1], second: [1] }, breaks: 'Leaving out the beginning. There is one end behind it, and its gap 0 needs the beginning as a partner.', catches: ['Forgets the gap 0 at the beginning'] },
    { name: 'The same songs twice', in: { first: [1, 2], second: [1, 2] }, breaks: 'Going on only when the gap is larger than the next part. Then the gaps are 0, 1 and 2, all different, and the walk finds nothing.', catches: ['Keeps a gap as long as the next part'] },
    { name: 'They meet only at the very end', in: { first: [3, 3, 3, 3], second: [4, 4, 4, 4] }, breaks: 'Forgetting the gap 0 at the beginning. The gaps behind it are 3, 2, 1 and then 0, so only the beginning can be its partner.', catches: ['Forgets the gap 0 at the beginning', 'Keeps a gap as long as the next part'] },
    { name: 'Nothing fits from the beginning', in: { first: [1, 3, 4, 4], second: [3, 4, 4, 3] }, breaks: 'Letting both songs begin at part 0. Their ends 1, 4, 8, 12 and 3, 7, 11, 14 never agree.', catches: ['Lets both songs begin at part 0'] },
    { name: 'The first song is much longer', in: { first: [5, 5, 5, 5, 5], second: [2, 2, 2, 1, 1] }, breaks: 'Going through the longer song. The other one is over soon, and from then on the gap grows by 5 each time.', catches: ['Does not ask which song is longer', 'Lets both songs begin at part 0'] },
    { name: 'The second song is over early', in: { first: [3, 3, 3], second: [1, 3, 1] }, breaks: 'Going through the longer song once more. The gaps would be 0, 2, 1 and 4, and no hole belongs to a gap of 4.', catches: ['Does not ask which song is longer'] },
    { name: 'Changed places and back', in: { first: [4, 4, 2, 4], second: [2, 1, 1, 4] }, breaks: 'Changing the songs so that the shorter one comes first, and then giving back the answer without changing it again.', catches: ['Gives the songs back in changed places'] },
    { name: 'Largest size, they meet only at the end', size: 100000, make: (r, n) => ({ first: Array(n).fill(n - 1), second: Array(n).fill(n) }), breaks: 'Comparing each gap with all gaps before. They are all different until the last one is 0 again, as at the beginning.', catches: ['every-passage', 'Forgets the gap 0 at the beginning', 'Keeps a gap as long as the next part'] },
    { name: 'Largest size, one short part at the end', size: 100000, make: (r, n) => ({ first: Array(n).fill(n), second: [...Array(n - 1).fill(n - 1), n >> 1] }), breaks: 'Trying passages from short to long. The shortest pair needs half of the first song and the last part of the second.', catches: ['every-passage', 'Lets both songs begin at part 0', 'Gives the songs back in changed places'] },
    { name: 'Largest size, too long for 32 bits', size: 100000, make: (r, n) => ({ first: Array(n).fill(n), second: [...Array(n - 2).fill(Math.floor(n / 5) + 1), 1, 1] }), breaks: 'Adding up a song in 32 bits. The 10,000,000,000 beats of the first then look like 1,410,065,408, fewer than in the second.', catches: ['every-passage', 'Adds up the songs in 32 bits', 'Does not ask which song is longer', 'Gives the songs back in changed places'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Noting all sums of the first song before looking at the second. There are 5 billion of them.' },
  ],
  random: (r, n = r.int(1, 6)) => ({ first: r.ints(n, 1, n), second: r.ints(n, 1, n) }),
  worst: (n) => ({ first: Array(n).fill(n), second: [...Array(n - 1).fill(n - 1), n >> 1] }),
  approaches: [{ code: { js: `
function equalPassages(first, second) {
  const total = (song) => song.reduce((s, x) => s + x, 0);  //@ compare
  if (total(first) > total(second)) {                     //@ compare
    const [a, b, c, d] = equalPassages(second, first);    //@ swap
    return [c, d, a, b];                                  //@ swap
  }
  const n = first.length, hole = Array(n).fill(null);     //@ begin
  hole[0] = [0, 0];                                       //@ begin
  let gap = 0, k = 0;                                     //@ begin
  for (let i = 1; i <= n; i++) {
    gap += first[i - 1];                                  //@ add
    while (k < n && gap >= second[k]) {                   //@ add
      gap -= second[k];                                   //@ drop
      k++;                                                //@ drop
    }
    if (hole[gap]) {                                      //@ add
      const [p, q] = hole[gap];                           //@ hit
      return [p, i - 1, q, k - 1];                        //@ hit
    }
    hole[gap] = [i, k];                                   //@ keep
  }
}
` } }],
}
