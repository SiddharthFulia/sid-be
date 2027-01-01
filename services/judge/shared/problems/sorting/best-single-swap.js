// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['range-queries', 'offline-methods'],
  call: {
    name: 'fewestWrongPairs',
    takes: { pipes: { type: 'int[]', label: 'Lengths from left to right', min: 1, max: 1000000000, least: 2, upTo: 100000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { pipes: [15, 34, 52, 34, 67, 52, 21, 67] }, out: 3, why: 'At first 7 pairs are wrong. Swap the 52 at the third place with the 21. Then 34 still stands before 21, and 67 before two pipes of 52.' },
    { in: { pipes: [12, 25, 33, 40] }, out: 0, why: 'No pair is wrong. Every swap would do harm, so leave the row as it is.' },
    { in: { pipes: [83, 61, 47, 30, 9] }, out: 3, why: 'All 10 pairs are wrong. Swap the two at the ends, and only 61, 47 and 30 still stand backwards to each other.' },
  ],
  hidden: [
    { name: 'Two pipes in order', in: { pipes: [4, 9] }, breaks: 'Swapping although nothing is wrong. That would make one wrong pair out of none.', catches: ['Swaps even when nothing is wrong'] },
    { name: 'Two pipes in the wrong order', in: { pipes: [9, 4] }, breaks: 'Counting only what lies between the two. The pair itself is mended as well.' },
    { name: 'All of one length', in: { pipes: [6, 6, 6, 6] }, breaks: 'Counting equal lengths as wrong. Here every swap changes nothing, and nothing has to change.' },
    { name: 'A longer row in order', in: { pipes: [3, 8, 14, 20, 27] }, breaks: 'Taking the best of all swaps even if each one does harm. Leaving the row alone is allowed.', catches: ['Swaps even when nothing is wrong'] },
    { name: 'Backwards', in: { pipes: [60, 50, 40, 30, 20, 10] }, breaks: 'Forgetting that a pipe between the two was wrong with both of them. The swap of the two ends mends 9 pairs.', catches: ['Swaps only two neighbours', 'Counts every pipe in the box once'] },
    { name: 'As long as the longer one', in: { pipes: [7, 7, 7, 2] }, breaks: 'Counting the two pipes of 7 in the middle twice or not at all. Each of them was wrong only with the 2.', catches: ['Leaves out pipes as long as one of the two', 'Counts pipes of equal length twice'] },
    { name: 'As long as the shorter one', in: { pipes: [9, 4, 4, 4] }, breaks: 'Looking for equal lengths only at the upper edge of the box. Here they lie on the lower one.', catches: ['Leaves out pipes as long as one of the two', 'Counts pipes of equal length twice'] },
    { name: 'The largest difference side by side', in: { pipes: [11, 66, 24, 57, 45, 38] }, breaks: 'Swapping 66 with 24 because they differ most. Nothing stands between them, while 66 with 38 has two pipes in the box.', catches: ['Swaps the two that differ most'] },
    { name: 'Far apart, but nothing in the box', in: { pipes: [14, 23, 67, 41, 32, 55] }, breaks: 'Swapping 67 with 55 because they stand farthest apart. The two pipes between them are shorter than both, so nothing is won there.', catches: ['Swaps the two that stand farthest apart'] },
    { name: 'Smallest and largest lengths', in: { pipes: [1000000000, 2, 999999999, 1] }, breaks: 'Starting the search for the longest or the shortest pipe with a number that is itself a length.' },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ pipes: r.ints(n, 1, 2000) }), breaks: 'Walking through the row again for each wrong pair. There are about 2.5 billion of them.', catches: ['every-pair'] },
    { name: 'Largest size, backwards', size: 100000, make: (r, n) => ({ pipes: r.list(n, (i) => 5 * (n - i) + r.int(1, 5)) }), want: ({ pipes: { length: n } }) => (n * (n - 1)) / 2 - 2 * n + 3, breaks: 'Keeping the number of wrong pairs in 32 bits. Nearly 5 billion are left.', catches: ['every-pair'] },
    { name: 'Largest size, two halves exchanged', size: 100000, make: (r, n) => ({ pipes: r.list(n, (i) => 5 * ((i + (n >> 1)) % n) + r.int(1, 5)) }), want: ({ pipes: { length: n } }) => (n - (n >> 1)) * (n >> 1) - 1, breaks: 'Trying every useful left pipe with every useful right one. Each half has 50,000 of them.', catches: ['every-pair', 'only-useful-partners'] },
    { name: 'Largest size, one length in the middle', size: 100000, make: (r, n) => { const part = Math.floor(n / 3); return { pipes: r.list(n, (i) => (i < part ? n + 3 * i + r.int(2, 4) : i < n - part ? n + 1 : 3 * (i - n + part) + r.int(1, 3))) } }, want: ({ pipes: { length: n } }) => { const part = Math.floor(n / 3), middle = n - 2 * part; return part * part + 2 * part * middle - 1 - 2 * middle }, breaks: 'Walking anew from each useful left pipe. All of them have the same 33,334 pipes in every box.', catches: ['every-pair', 'only-useful-partners'] },
    { name: 'Largest size, useful pipes everywhere', size: 100000, make: (r, n) => { const wide = Math.max(1, n >> 4); return { pipes: r.list(n, (i) => { const at = Math.floor(i / 5); return i % 5 === 0 ? 4 * (at + wide) + 3 : i % 5 === 4 ? 4 * at + 1 : 4 * (at + r.int(0, wide)) + r.pick([1, 3]) }) } }, breaks: 'Changing the count of every right pipe one by one. A pipe in the middle lies in the boxes of thousands of them, and many are as long as a corner.', catches: ['every-pair', 'only-useful-partners'] },
  ],
  random: (r, n = r.int(2, 8)) => ({ pipes: n > 8 ? r.ints(n, 1, 1000000000) : r.ints(n, 1, r.pick([4, 6, 20])) }),
  worst: (n) => { const part = Math.floor(n / 3); return { pipes: range(0, n).map((i) => (i < part ? 2 * n + i : i < n - part ? 2 * n - i : i - n + part + 1)) } },
  approaches: [{ code: { js: `
function countWrong(row, size) {
  const tree = new Int32Array(size + 1);
  let wrong = 0;
  row.forEach((rank, k) => {
    wrong += k;
    for (let i = rank; i > 0; i -= i & -i) wrong -= tree[i];
    for (let i = rank; i <= size; i += i & -i) tree[i]++;
  });
  return wrong;
}

function fewestWrongPairs(pipes) {
  const lengths = [...new Set(pipes)].sort((a, b) => a - b);   //@ start
  const ranks = new Map(lengths.map((length, r) => [length, r + 1]));   //@ start
  const row = pipes.map((length) => ranks.get(length));  //@ start
  const n = row.length, size = lengths.length;           //@ start
  const wrong = countWrong(row, size);                   //@ start
  if (wrong === 0) {                                     //@ start
    return 0;                                            //@ sorted
  }
  const isLeft = new Uint8Array(n), isRight = new Uint8Array(n);   //@ partners
  const lefts = new Int32Array(size + 2), rights = new Int32Array(size + 2);   //@ partners
  let longest = 0, shortest = size + 1;                  //@ partners
  for (let k = 0; k < n; k++) {                          //@ partners
    if (row[k] > longest) {                              //@ partners
      longest = row[k];                                  //@ partners
      isLeft[k] = lefts[longest + 1] = 1;                //@ partners
    }
  }
  for (let k = n - 1; k >= 0; k--) {                     //@ partners
    if (row[k] < shortest) {                             //@ partners
      shortest = row[k];                                 //@ partners
      isRight[k] = rights[shortest + 1] = 1;             //@ partners
    }
  }
  // From here on lefts[r] is the number of useful left pipes with a rank below r
  for (let r = 1; r < size + 2; r++) {                   //@ partners
    lefts[r] += lefts[r - 1];                            //@ partners
    rights[r] += rights[r - 1];                          //@ partners
  }
  const changes = Array.from({ length: lefts[size + 1] + 1 }, () => []);   //@ partners
  let ahead = 0, behind = 0;                             //@ partners
  for (let k = 0; k < n; k++) {
    ahead += isLeft[k];                                  //@ note
    behind += isRight[k];                                //@ note
    for (let edge = 0; edge < 2 && !isLeft[k]; edge++) { //@ note
      const first = lefts[row[k] + edge], stop = rights[row[k] + edge];   //@ note
      if (first < ahead && behind < stop) {              //@ note
        changes[first].push([behind, 1], [stop, -1]);    //@ note
        changes[ahead].push([behind, -1], [stop, 1]);    //@ note
      }
    }
  }
  let leaves = 1, fullest = 0;
  while (leaves <= rights[size + 1]) leaves *= 2;
  const total = new Int32Array(2 * leaves), most = new Int32Array(2 * leaves);
  for (const now of changes) {
    for (const [column, change] of now) {
      let node = column + leaves;                        //@ change
      total[node] += change;                             //@ change
      most[node] += change;                              //@ change
      while (node > 1) {                                 //@ change
        node >>= 1;                                      //@ change
        total[node] += change;                           //@ change
        most[node] = Math.max(most[2 * node], total[2 * node] + most[2 * node + 1]);   //@ change
      }
    }
    fullest = Math.max(fullest, most[1]);                //@ sweep
  }
  return wrong - 1 - fullest;                            //@ end
}
` } }],
}
