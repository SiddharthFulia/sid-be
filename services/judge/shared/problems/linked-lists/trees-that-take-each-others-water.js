// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['stacks-and-queues', 'arrays'],
  call: {
    name: 'dyingEachYear',
    takes: {
      drink: { type: 'int[]', label: 'Litres each tree drinks', min: 0, max: 2000000000, least: 1, upTo: 200000, most: 8 },
      stand: { type: 'int[]', label: 'Loss each tree can stand', min: 0, max: 2000000000, least: 1, upTo: 200000, most: 8 },
    },
    gives: 'int[]',
    valid: ({ drink, stand }) => (drink.length === stand.length ? undefined : 'Every tree drinks something and can stand something, so both lists have the same length.'),
  },
  examples: [
    { in: { drink: [2, 5, 8, 4, 8, 9, 1], stand: [12, 7, 14, 3, 15, 13, 15] }, out: [2, 1], why: 'Counted from 0, tree 1 loses 2 + 8 = 10 and can stand 7, tree 3 loses 16 and can stand 3. They die together. Now tree 4 stands beside 2 and 5 and loses 8 + 9 = 17, more than its 15. In the third year no tree dies.' },
    { in: { drink: [4, 4, 4, 4], stand: [1, 1, 1, 1] }, out: [4], why: 'Every tree loses too much in the first year, also the two at the ends. That a neighbour dies as well helps none of them: it happens at the same moment.' },
    { in: { drink: [3, 9, 6], stand: [9, 9, 9] }, out: [], why: 'The trees lose 9, 9 and 9 litres. Each of them can stand exactly that much, so none dies.' },
  ],
  hidden: [
    { name: 'A tree alone', in: { drink: [7], stand: [0] }, breaks: 'Code that lets a tree die of a loss it can just stand. This one has no neighbour: it loses 0 litres, and it can stand 0.', catches: ['Lets a tree die of a loss it can just stand'] },
    { name: 'Between two gaps', in: { drink: [9, 5, 2, 5, 9], stand: [20, 1, 12, 1, 20] }, breaks: 'A list of trees to ask without a check for doubles. The tree in the middle stands beside two gaps, is noted twice and then counted twice.', catches: ['Asks one tree twice'] },
    { name: 'The gap opens to the left', in: { drink: [1, 1, 1, 1, 9], stand: [5, 5, 5, 5, 20] }, breaks: 'Asking only the tree behind each gap. Here the last tree drinks a lot, and the row before it dies from the back to the front.', catches: ['Asks only the tree behind a gap'] },
    { name: 'They recover in winter', in: { drink: [3, 1, 9, 1, 3], stand: [9, 14, 1, 14, 9] }, breaks: 'Adding up what a tree has lost since the first year. Only the one in the middle dies. After it no tree loses more than 4 litres in one year.', catches: ['Lets the loss add up over the years'] },
    { name: 'All at once', in: { drink: [6, 6, 6, 6, 6], stand: [3, 3, 3, 3, 3] }, breaks: 'Taking trees out during the year. Then the last one stands alone before it is asked, and nobody takes its water any more.', catches: ['Takes trees out during the year'] },
    { name: 'Two that drink a lot', in: { drink: [2000000000, 0, 2000000000], stand: [0, 2000000000, 5] }, breaks: 'Adding two amounts in 32 bits. 4,000,000,000 becomes a negative number there, and the tree in the middle lives on.', catches: ['Adds two drinkers in 32 bits'] },
    { name: 'Largest size, one in each year', size: 200000, make: 'worst', want: ({ drink }) => Array(drink.length - 1).fill(1), breaks: 'Asking the whole row again in every year. Each year begins with one tree less, and trees die in 199,999 years.', catches: ['look-at-all'] },
    { name: 'Largest size, from the back', size: 200000, make: (r, n) => ({ drink: range(0, n).map((i) => (i === n - 1 ? 10 : 1)), stand: range(0, n).map((i) => (i === n - 1 ? 100 : 5)) }), want: ({ drink }) => Array(drink.length - 1).fill(1), breaks: 'Asking every tree in each year, and also going on only to the right. Here the trees die one by one from the back to the front.', catches: ['look-at-all', 'Asks only the tree behind a gap'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Sums beyond 32 bits, a tree asked twice, one side of a gap forgotten: among so many trees and years each of these slips shows.', catches: ['look-at-all: python', 'Adds two drinkers in 32 bits', 'Asks one tree twice', 'Asks only the tree behind a gap'] },
  ],
  random(r, n = r.int(1, 8)) {
    if (n <= 8) return { drink: r.ints(n, 0, 9), stand: r.ints(n, r.pick([0, 3]), r.pick([8, 14])) }
    return { drink: r.list(n, () => r.int(0, r.chance(0.3) ? 2000000000 : 900000000)), stand: r.ints(n, 1100000000, 2000000000) }
  },
  worst: (n) => ({ drink: range(0, n).map((i) => (i ? 1 : 10)), stand: range(0, n).map((i) => (i ? 5 : 100)) }),
  approaches: [{ code: { js: `
function dyingEachYear(drink, stand) {
  const n = drink.length, counts = [];
  const thirst = [0, ...drink, 0], limit = [0, ...stand, 0];           //@ begin
  const before = thirst.map((_, i) => i - 1);                          //@ begin
  const after = thirst.map((_, i) => i + 1);                           //@ begin
  const gone = thirst.map((_, i) => i === 0 || i === n + 1);           //@ begin
  const noted = Array(n + 2).fill(0);                                  //@ begin
  let ask = drink.map((_, i) => i + 1);                                //@ begin
  while (true) {
    const dry = ask.filter((i) => thirst[before[i]] + thirst[after[i]] > limit[i]);   //@ judge
    if (!dry.length) return counts;                                    //@ end
    counts.push(dry.length);                                           //@ count
    for (const i of dry) {                                             //@ leave
      gone[i] = true;                                                  //@ leave
      after[before[i]] = after[i];                                     //@ leave
      before[after[i]] = before[i];                                    //@ leave
    }
    ask = [];                                                          //@ next
    for (const i of dry) {                                             //@ next
      for (const j of [before[i], after[i]]) {                         //@ next
        if (gone[j] || noted[j] === counts.length) continue;           //@ next
        noted[j] = counts.length;                                      //@ note
        ask.push(j);                                                   //@ note
      }
    }
  }
}
` } }],
}
