// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  call: {
    name: 'worthOfLoad',
    takes: {
      goods: { type: 'int[][]', label: 'Goods [kilos, worth, stock]', min: 1, max: 2000, least: 1, upTo: 100, most: 4, width: 3 },
      limit: { type: 'int', label: 'Limit of the mule', min: 0, max: 2000, most: 8 },
    },
    gives: 'int',
    valid: ({ goods }) => (goods.some(([, worth, stock]) => worth > 1000 || stock > 100) ? 'Goods: a sack is worth at most 1,000, and there are at most 100 of a kind.' : undefined),
  },
  examples: [
    { in: { goods: [[1, 2, 5], [2, 5, 2]], limit: 7 }, out: 16, why: 'Both sacks of 2 kilos and three of 1 kilo: 5 + 5 + 2 + 2 + 2 = 16. A third sack of 2 kilos would be better, but there is none.' },
    { in: { goods: [[2, 7, 2], [3, 10, 2]], limit: 6 }, out: 20, why: 'Two sacks of 3 kilos. The lighter ones are worth more per kilo, but there are only two of them, and nothing fits next to them.' },
    { in: { goods: [[3, 5, 90]], limit: 8 }, out: 10, why: 'There are 90 sacks, and the mule can carry two of them.' },
  ],
  hidden: [
    { name: 'Nothing can be carried', in: { goods: [[1, 9, 3]], limit: 0 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'All sacks are too heavy', in: { goods: [[5, 9, 3], [7, 20, 1]], limit: 4 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'All sacks fit', in: { goods: [[1, 3, 2], [2, 4, 2]], limit: 8 }, breaks: 'Code that ties bundles of 1, 2, 4 and does not cut the last one.', catches: ['Fills the row from left to right and forgets the stock', 'Ties bundles of 1, 2, 4 and does not cut the last one', 'Takes one sack of each kind at most'] },
    { name: 'Six sacks, all are needed', in: { goods: [[1, 5, 6], [1, 1, 4]], limit: 8 }, breaks: 'Code that takes one sack of each kind at most.', catches: ['Fills the row from left to right and forgets the stock', 'Ties bundles of 1, 2, 4 and does not cut the last one', 'Takes one sack of each kind at most'] },
    { name: 'Kilos stay free', in: { goods: [[3, 8, 5]], limit: 8 }, breaks: 'Code that takes one sack of each kind at most.', catches: ['Takes one sack of each kind at most'] },
    { name: 'One heavy sack beats many light ones', in: { goods: [[1, 1, 8], [7, 30, 1]], limit: 8 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The better kind comes last', in: { goods: [[2, 3, 4], [2, 9, 3]], limit: 8 }, breaks: 'Code that fills the row from left to right and forgets the stock.', catches: ['Fills the row from left to right and forgets the stock', 'Takes one sack of each kind at most'] },
    { name: 'Two kinds of the same weight', in: { goods: [[3, 4, 1], [3, 5, 1]], limit: 8 }, breaks: 'Code that fills the row from left to right and forgets the stock.', catches: ['Fills the row from left to right and forgets the stock'] },
    { name: 'Four kinds', in: { goods: [[1, 1, 2], [2, 5, 1], [3, 7, 1], [4, 11, 1]], limit: 8 }, breaks: 'Code that takes all it can of the kind with the most worth per kilo.', catches: ['Fills the row from left to right and forgets the stock', 'Takes all it can of the kind with the most worth per kilo'] },
    { name: 'Random, size 100', size: 100, make: 'random', breaks: 'Code that takes all it can of the kind with the most worth per kilo.', catches: ['Fills the row from left to right and forgets the stock', 'Takes all it can of the kind with the most worth per kilo', 'Ties bundles of 1, 2, 4 and does not cut the last one', 'Takes one sack of each kind at most'] },
    { name: 'Hardest, size 100', size: 100, make: 'worst', breaks: 'Code that ties bundles of 1, 2, 4 and does not cut the last one.', catches: ['Fills the row from left to right and forgets the stock', 'Ties bundles of 1, 2, 4 and does not cut the last one', 'Takes one sack of each kind at most'] },
  ],
  random: (r, n) => ({ goods: r.list(n ?? r.int(1, 4), () => (n ? [r.int(1, 60), r.int(1, 1000), r.int(1, 100)] : [r.int(1, 4), r.int(1, 12), r.int(1, 5)])), limit: n ? n * 20 : r.int(3, 8) }),
  worst: (n) => ({ goods: upTo(n).map((i) => (i === 5 ? [2000, 1000, 1] : [1 + (i % 3), 40 + ((i * 7) % 11), 100])), limit: n * 20 }),
  approaches: [{ code: { js: `
function worthOfLoad(goods, limit) {
  const best = new Array(limit + 1).fill(0);         //@ start
  for (const [kilos, worth, stock] of goods) {
    for (let rest = 0; rest < kilos && rest <= limit; rest++) {
      const line = [];                               //@ lane
      let front = 0;
      for (let j = 0, w = rest; w <= limit; j++, w += kilos) {
        const fair = best[w] - j * worth;
        while (line.length > front && line.at(-1).fair <= fair) line.pop();   //@ worse
        line.push({ j, fair });
        if (line[front].j < j - stock) front++;      //@ far
        best[w] = line[front].fair + j * worth;      //@ write
      }
    }
  }
  return best[limit];                                //@ end
}
` } }],
}
