// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const beds = (n) => `${n} ${n === 1 ? 'bed' : 'beds'}`
export default {
  level: 'very hard',
  sections: ['sorting', 'greedy'],
  call: {
    name: 'mostPlants',
    takes: {
      heights: { type: 'int[]', label: 'Heights of the plants', min: 1, max: 1000000, least: 1, upTo: 50000, most: 9 },
      beds: { type: 'int', label: 'Number of beds', min: 1, max: 20, most: 4 },
    },
    gives: 'int',
  },
  examples: [
    { in: { heights: [9, 10, 14, 8, 3, 12, 12, 14], beds: 2 }, out: 7, why: 'One bed takes 9, 10, 14, 14 and the other one 8, 12, 12. Only the 3 goes back. All eight would need three beds, because 14, 8, 3 falls twice.' },
    { in: { heights: [5, 5, 2, 5], beds: 3 }, out: 4, why: 'Equal heights may stand side by side. Two beds are enough, and the third one stays empty.' },
    { in: { heights: [31, 26, 18, 11, 7], beds: 3 }, out: 3, why: 'Every plant is lower than all before it. So no bed gets more than one.' },
  ],
  hidden: [
    { name: 'A single plant', in: { heights: [6], beds: 1 }, breaks: 'Comparing with a plant to the left. There is none, and the answer is 1.' },
    { name: 'Four of the same height', in: { heights: [4, 4, 4, 4], beds: 1 }, breaks: 'Treating an equal height as a step down. All four may stand in one bed.', catches: ['Counts equal heights as a step down'] },
    { name: 'One tall plant too early', in: { heights: [1, 8, 2, 3, 4], beds: 1 }, breaks: 'Planting whatever fits. With the 8 in the ground nothing fits behind it any more.', catches: ['Plants whatever fits'] },
    { name: 'One long row and little else', in: { heights: [13, 8, 5, 6, 7, 2], beds: 2 }, breaks: 'Taking twice the longest row. 5, 6, 7 fills one bed, and of 13, 8, 2 the other one gets only a single plant.', catches: ['Multiplies the longest row'] },
    { name: 'The longest row takes too much', in: { heights: [6, 15, 10, 14, 3, 10, 1, 11], beds: 2 }, breaks: 'Filling the first bed as full as possible. 6, 10, 10, 11 leaves 15, 14, 3, 1, and that gives only one plant more.', catches: ['Fills one bed after the other'] },
    { name: 'The same with three beds', in: { heights: [2, 2, 4, 3, 1, 2, 3, 4], beds: 3 }, breaks: 'Again the longest row first. If it is 2, 2, 2, 3, 4, then 4, 3, 1 are left, and they need three beds of their own.', catches: ['Fills one bed after the other'] },
    { name: 'The pushed number is worth more', in: { heights: [4, 1, 3, 4, 2, 2], beds: 2 }, breaks: 'Sending the new plant on and forgetting the one that lost its place. The 3 and the 4 still count in the second row.', catches: ['Sends the new plant on to the next row'] },
    { name: 'Low plants in the middle', in: { heights: [5, 7, 12, 9, 6, 8], beds: 1 }, breaks: 'Letting only the last one of a row be replaced. The 6 belongs in the place of the 7, and then the 8 fits behind it.', catches: ['Pushes out the last one of a row'] },
    { name: 'More beds than plants', in: { heights: [9, 2, 7], beds: 20 }, breaks: 'Counting places in the beds. There are only three plants, and most beds stay empty.' },
    { name: 'A hundred and fifty plants', size: 150, make: (r, n) => ({ heights: r.ints(n, 1, 60), beds: 2 }), breaks: 'Deciding plant by plant what fits now. A tall plant that goes into the ground early shuts out many later ones.', catches: ['Plants whatever fits'] },
    { name: 'Largest size, one very long row', size: 50000, make: (r, n) => { const m = Math.max(1, n >> 3); return { heights: [7, 1, 2, 5, 0, 3, 4, 6].flatMap((v) => range(0, m).map((i) => v * m + i + 1)).slice(0, Math.max(n, 1)), beds: 2 } }, want: ({ heights }) => (heights.length / 8) * 7, breaks: 'The longest row first, in large. It takes five eighths of the plants and leaves only one more eighth for the other bed. Seven eighths are possible.', catches: ['all-ends', 'Fills one bed after the other'] },
    { name: 'Largest size, always lower', size: 50000, make: (r, n) => ({ heights: [...range(0, n - 1).map((i) => 1000000 - 20 * i), 1], beds: 20 }), want: () => 20, breaks: 'Noting every set of last plants. Each bed gets one plant, and any 20 of the 50,000 will do.', catches: ['all-ends'] },
    { name: 'Largest size, all of one height', size: 50000, make: (r, n) => ({ heights: Array(n).fill(1), beds: 20 }), want: ({ heights }) => heights.length, breaks: 'Equal heights as a step down again. Each bed would get one plant, and in truth a single bed takes them all.', catches: ['Counts equal heights as a step down'] },
    { name: 'Largest size, a single bed', size: 50000, make: (r, n) => ({ heights: r.ints(n, 1, 1000000), beds: 1 }), breaks: 'Comparing each plant with all ends noted so far. Even one bed can end at any of tens of thousands of heights.', catches: ['all-ends', 'Plants whatever fits', 'Pushes out the last one of a row'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Noting every way in which the beds can end. With 20 beds there are far more of them than any memory holds.', catches: ['all-ends', 'Plants whatever fits', 'Multiplies the longest row'] },
  ],
  random: (r, n) => (n ? { heights: r.ints(n, 1, 1000000), beds: 20 } : { heights: r.ints(r.int(1, 8), 1, r.pick([4, 12])), beds: r.int(1, 3) }),
  worst: (n) => ({ heights: range(0, n).map((i) => ((i * 7919) % 1000003) % 1000000 + 1), beds: 20 }),
  approaches: [{ code: { js: `
function mostPlants(heights, beds) {
  const rows = Array.from({ length: beds }, () => []);
  for (let h of heights) {                   //@ take
    for (const row of rows) {
      let low = 0, high = row.length;        //@ look
      while (low < high) {                   // the first one that is larger than h
        const mid = (low + high) >> 1;
        if (row[mid] > h) high = mid;
        else low = mid + 1;
      }
      if (low === row.length) {
        row.push(h);                         //@ append
        break;
      }
      const out = row[low];                  //@ push
      row[low] = h;                          //@ push
      h = out;                               //@ push
    }
  }
  return rows.reduce((sum, row) => sum + row.length, 0);               //@ done
}
` } }],
}
