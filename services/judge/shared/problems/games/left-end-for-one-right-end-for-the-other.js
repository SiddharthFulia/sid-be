// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const sum = (xs) => xs.reduce((a, b) => a + b, 0)
function cut(r, n, rows, coin) {
  const at = [0, ...r.shuffle(upTo(n - 1)).slice(0, rows - 1).map((x) => x + 1).sort((a, b) => a - b), n]
  return at.slice(1).map((to, i) => upTo(to - at[i]).map(coin))
}
export default {
  level: 'medium',
  sections: ['greedy', 'sorting'],
  call: {
    name: 'coinsOfBoth',
    takes: { rows: { type: 'int[][]', label: 'Coins in each row', min: 1, max: 1000000, least: 1, upTo: 1000, most: 4 } },
    gives: 'long[]',
    valid: ({ rows }) => (rows.some((row) => !row.length) ? 'Each row needs at least one coin.' : sum(rows.map((row) => row.length)) > 100000 ? 'At most 100,000 coins in all rows together.' : undefined),
  },
  examples: [
    { in: { rows: [[4], [5, 2], [3, 9, 6]] }, out: [17, 12], why: 'Mara first takes the 3, the smallest coin she can reach. It opens the way to the 9, and Jon cannot keep her from it. In the end she has 3, 9 and 5.' },
    { in: { rows: [[2, 3, 8, 7]] }, out: [5, 15], why: 'With a single row there is nothing to decide. Mara takes 2 and 3, Jon takes 7 and 8.' },
    { in: { rows: [[6], [8], [1]] }, out: [9, 6], why: 'Each row is one coin, and both can reach it. Mara takes the 8, Jon the 6, and the 1 is left for Mara.' },
  ],
  hidden: [
    { name: 'One coin', in: { rows: [[7]] }, breaks: 'Forgetting that the middle coin of a row belongs to somebody. Mara begins and takes it.' },
    { name: 'The large coin lies behind a small one', in: { rows: [[1, 9, 7], [5, 4]] }, breaks: 'Always taking the coin that is worth most at the moment. Mara would take the 5 first, Jon the 7, and then the 9 is his.', catches: ['Takes the larger coin each time'] },
    { name: 'Two odd rows', in: { rows: [[2, 6, 3], [4, 8, 1]] }, breaks: 'Giving all middle coins to Mara because she begins. After her first move it is Jon who can start the other row.', catches: ['Gives every middle coin to Mara'] },
    { name: 'The larger middle comes last', in: { rows: [[2, 3, 1], [4, 8, 2]] }, breaks: 'Dealing the middle coins in the order of the rows. Mara goes for the 8 first and not for the 3.', catches: ['Deals the middle coins row by row', 'Gives the small middle coins first'] },
    { name: 'Only even rows', in: { rows: [[3, 1, 9, 9], [2, 8]] }, breaks: 'Looking for a middle coin in a row with an even number. There is none, so nothing is open here.', catches: ['Finds a middle in even rows too'] },
    { name: 'Single coins only', in: { rows: [[3], [9], [5], [7]] }, breaks: 'Dealing them as they lie there. All coins are open from the start, and both take the largest one each time.', catches: ['Deals the middle coins row by row', 'Gives every middle coin to Mara'] },
    { name: 'Jon gets more', in: { rows: [[1, 1, 2, 8, 9]] }, breaks: 'Expecting that the one who begins cannot get less. In a single row the places are fixed.' },
    { name: 'Equal middles', in: { rows: [[4, 6, 1], [6], [2, 6, 5]] }, breaks: 'Dealing three equal middle coins to one person. It does not matter which comes first, but they still take turns.', catches: ['Gives every middle coin to Mara'] },
    { name: 'Fourteen coins', size: 14, make: (r, n) => ({ rows: cut(r, n, Math.min(4, n), () => r.int(1, 99)) }), breaks: 'A rule that only holds for two or three short rows. This one is still small enough to be played through in full.' },
    { name: 'A thousand single coins', size: 1000, make: (r, n) => ({ rows: upTo(n).map(() => [r.int(1, 1000000)]) }), breaks: 'Searching through the positions. The number of positions has 302 digits.', catches: ['search-all-games', 'Deals the middle coins row by row'] },
    { name: 'Two very long rows', size: 100000, make: (r, n) => ({ rows: [n >> 1, n - (n >> 1)].map((k) => upTo(k).map((i) => (i < k >> 1 ? 1 : 1000000))) }), want: () => [50000, 50000000000], breaks: 'Sums kept in 32 bits. Jon’s half alone is worth 50 billion.', catches: ['search-all-games'] },
    { name: 'Most coins, by chance', size: 100000, make: (r, n) => ({ rows: cut(r, n, Math.min(1000, n), () => r.int(1, 1000000)) }), breaks: 'Playing the game out with a look at all rows for each move, or a small slip in one of the thousand rows.', catches: ['search-all-games', 'Takes the larger coin each time', 'Finds a middle in even rows too'] },
  ],
  random: (r, n = r.int(1, 7)) => ({ rows: cut(r, n, r.int(1, Math.min(n, n > 7 ? 1000 : 3)), () => r.int(1, n > 7 ? 1000000 : 9)) }),
  worst: (n) => ({ rows: upTo(Math.min(n, 1000)).map((i) => upTo(Math.floor(n / Math.min(n, 1000))).map((k) => ((i * 37 + k * 11) % 90) + 1)) }),
  approaches: [{ code: { js: `
function coinsOfBoth(rows) {
  let mara = 0, jon = 0;                             //@ begin
  const middles = [];                                //@ begin
  for (const row of rows) {
    const half = Math.floor(row.length / 2);         //@ halves
    for (let i = 0; i < half; i++) {                 //@ halves
      mara += row[i];                                //@ halves
      jon += row[row.length - 1 - i];                //@ halves
    }
    if (row.length % 2 === 1) middles.push(row[half]);   //@ middle
  }
  middles.sort((a, b) => b - a);                     //@ sort
  for (let i = 0; i < middles.length; i++) {
    if (i % 2 === 0) mara += middles[i];             //@ hers
    else jon += middles[i];                          //@ his
  }
  return [mara, jon];                                //@ end
}
` } }],
}
