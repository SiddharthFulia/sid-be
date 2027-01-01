// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['two-pointers', 'greedy'],
  call: {
    name: 'fewestSwaps',
    takes: { row: { type: 'string', label: 'Colours of the coats', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 200000, most: 9 } },
    gives: 'long',
  },
  examples: [
    { in: { row: 'rgrrbrb' }, out: 5, why: 'Five swaps lead to “rrbgbrr”. Green is there only once, so it has to end up in the middle. But whoever walks it there first needs more.' },
    { in: { row: 'byybgg' }, out: 4, why: 'Blue and yellow mirror each other already. One green coat walks past all four of them to the front: “gbyybg”.' },
    { in: { row: 'rggb' }, out: -1, why: 'Red and blue come only once each. Just one coat can stand in the middle, so the other one has nobody opposite.' },
  ],
  hidden: [
    { name: 'One person', in: { row: 'k' }, breaks: 'Looking for a partner for everybody. One coat alone is a finished row.' },
    { name: 'Two different coats', in: { row: 'xy' }, breaks: 'Giving a number when there is no such row. Neither coat has a partner, and two people leave no middle.', catches: ['Does not look whether it can work'] },
    { name: 'The lonely coat stands in front', in: { row: 'wrrbb' }, breaks: 'Walking the white coat to the middle first. It passes both red ones, and one of them has to come back: 6 swaps, not 4.', catches: ['Walks the lonely coat to the middle first', 'Leaves out the way of the lonely coat'] },
    { name: 'The lonely coat is third', in: { row: 'aaxbbcc' }, breaks: 'The same mistake, not at the very front. Walking the x to the middle at once leads to 11 swaps, and 9 are enough.', catches: ['Walks the lonely coat to the middle first'] },
    { name: 'Finished before it begins', in: { row: 'rbrbr' }, breaks: 'Taking the nearest coat of the same colour as the partner. Then the first two red ones are pulled apart without need.', catches: ['Takes the nearest partner, not the last one'] },
    { name: 'Everybody in the same coat', in: { row: 'zzzzzz' }, breaks: 'Counting swaps between equal coats. Nobody has to move here.' },
    { name: 'Three colours, side by side', in: { row: 'aabbcc' }, breaks: 'Distances measured in the first row. Everybody who walks moves others along, and the sum comes out as 10, not 6.', catches: ['Measures in the row as it was at first', 'Counts opposite coats that differ'] },
    { name: 'Three lonely coats, odd length', in: { row: 'abcdd' }, breaks: 'Allowing any number of lonely coats as soon as the length is odd. The middle has room for one of the three.', catches: ['Does not look whether it can work'] },
    { name: 'Mirrored already, ten colours', in: { row: 'jihgfedcbaabcdefghij' }, breaks: 'Sorting or moving somebody without need. Every couple stands inside the one before.' },
    { name: 'Largest odd size, the lonely one first', size: 199999, make: (r, n) => { const half = r.word((n - 1) >> 1, 'bcdefghij'); return { row: `a${half}${[...half].reverse().join('')}`.slice(0, 2 * half.length + 1) } }, want: ({ row }) => (row.length - 1) / 2, breaks: 'Searching the whole row in every round for the partner of the one coat that has none.', catches: ['move-by-move', 'every-two-couples'] },
    { name: 'Largest size, one colour', size: 200000, make: (r, n) => ({ row: 'q'.repeat(n) }), want: () => 0, breaks: 'Comparing 100,000 couples with each other, 5 billion times, only to find that nobody has to move.', catches: ['every-two-couples'] },
    { name: 'Largest size, two blocks', size: 200000, make: (r, n) => ({ row: 'a'.repeat(2 * (n >> 2)) + 'b'.repeat(n - 2 * (n >> 2)) }), want: ({ row }) => { const a = row.lastIndexOf('a') + 1, b = row.length - a; return 2 * (a / 2) * (b >> 1) + (b % 2 ? a / 2 : 0) }, breaks: 'Carrying out the swaps one by one. There are 5 billion of them, which is also more than 32 bits hold.', catches: ['move-by-move', 'every-two-couples', 'Counts in 32 bits'] },
    { name: 'Largest size, sorted by colour', size: 200000, make: 'worst', want: ({ row }) => { const halves = [...new Set(row)].map((c) => (row.lastIndexOf(c) - row.indexOf(c) + 1) >> 1), all = halves.reduce((s, x) => s + x, 0); return all * all - halves.reduce((s, x) => s + x * x, 0) + (row.length % 2 ? all - halves.at(-1) : 0) }, breaks: 'The most swaps there can be, over 9.6 billion. Nearly every couple stands beside nearly every other one.', catches: ['move-by-move', 'every-two-couples', 'Counts in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Comparing every two couples, 5 billion times, although fewer than 70 million swaps are needed. Python cannot even carry out those in time.', catches: ['every-two-couples', 'move-by-move: python', 'Counts opposite coats that differ'] },
  ],
  random(r, n = r.int(1, 9)) {
    if (n < 10 && r.chance(0.12)) return { row: r.word(n, 'abc') }
    const half = r.word(n >> 1, n > 9 ? 'abcdefghijklmnopqrstuvwxyz' : r.pick(['ab', 'abc', 'abcd']))
    return { row: r.shuffle([...half, ...half, ...(n % 2 ? r.pick(['a', 'b', 'x']) : '')]).join('') }
  },
  worst(n) {
    const half = n >> 1
    return { row: Array.from({ length: half }, (_, i) => String.fromCharCode(97 + Math.floor((i * 26) / half)).repeat(2)).join('') + (n % 2 ? 'z' : '') }
  },
  approaches: [{ code: { js: `
function fewestSwaps(row) {
  const n = row.length, coats = new Array(n);
  const last = new Array(26).fill(-1), before = new Array(n);   //@ last
  for (let i = 0; i < n; i++) {                              //@ last
    coats[i] = row.charCodeAt(i) - 97;
    before[i] = last[coats[i]];                              //@ last
    last[coats[i]] = i;                                      //@ last
  }
  const goal = new Array(n).fill(-1);
  let left = 0, lonely = false;
  for (let i = 0; i < n; i++) {
    if (goal[i] >= 0) continue;
    const partner = last[coats[i]];                          //@ partner
    last[coats[i]] = before[partner];                        //@ partner
    if (partner > i) {
      goal[i] = left;                                        //@ pair
      goal[partner] = n - 1 - left;                          //@ pair
      left++;                                                //@ pair
    } else if (lonely) {
      return -1;                                             //@ stuck
    } else {
      goal[i] = n >> 1;                                      //@ middle
      lonely = true;                                         //@ middle
    }
  }
  const tree = new Array(n + 1).fill(0);
  let swaps = 0;
  for (let i = 0; i < n; i++) {
    swaps += i;                                              //@ count
    for (let at = goal[i] + 1; at > 0; at -= at & -at) swaps -= tree[at];   //@ count
    for (let at = goal[i] + 1; at <= n; at += at & -at) tree[at]++;         //@ count
  }
  return swaps;                                              //@ end
}
` } }],
}
