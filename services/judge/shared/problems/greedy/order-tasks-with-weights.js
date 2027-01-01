// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['sorting'],
  call: {
    name: 'smallestCost',
    takes: { boats: { type: 'int[][]', label: 'Boats, days and fee', min: 1, max: 1000, least: 1, upTo: 20000, most: 6 } },
    gives: 'long',
    valid({ boats }) {
      const odd = boats.find((x) => x.length !== 2)
      if (odd) return `[${odd.join(', ')}] is no boat. Write two numbers, the days and the fee.`
    },
  },
  examples: [
    { in: { boats: [[1, 2], [3, 3], [2, 8], [4, 6]] }, out: 94, why: 'The order [2, 8], [1, 2], [4, 6], [3, 3]. They are ready after 2, 3, 7 and 10 days: 16 + 6 + 42 + 30.' },
    { in: { boats: [[4, 1], [1, 1], [2, 1]] }, out: 11, why: 'With equal fees the shortest repair goes first: 1 + 3 + 7.' },
    { in: { boats: [[2, 4], [1, 2]] }, out: 14, why: 'Here both orders cost the same, 8 + 6 or 2 + 12.' },
  ],
  cases: [
    { name: 'One boat', in: { boats: [[5, 3]] } },
    { name: 'All equally long', in: { boats: [[2, 1], [2, 5], [2, 3]] } },
    { name: 'All alike', in: { boats: [[3, 2], [3, 2], [3, 2]] } },
    { name: 'A long one with a high fee', in: { boats: [[1, 1], [6, 9], [2, 2]] } },
    { name: 'Close together', in: { boats: [[5, 8], [3, 5], [8, 13], [2, 3]] } },
    { name: 'More days than fee', in: { boats: [[7, 2], [9, 5], [8, 3], [6, 5]] } },
    { name: 'In the right order from the start', in: { boats: [[1, 9], [2, 8], [3, 6], [5, 5], [7, 1]] } },
    { name: 'In the wrong order from the start', in: { boats: [[7, 1], [5, 5], [3, 6], [2, 8], [1, 9]] } },
    { name: 'The largest and the smallest numbers', in: { boats: [[1000, 1000], [1, 1000], [1000, 1], [1, 1], [999, 1000]] } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(3, 6)) {
    const [d, f] = n > 6 ? [1000, 1000] : [7, 9]
    return { boats: r.list(n, () => [r.int(1, d), r.int(1, f)]) }
  },
  worst: (n) => ({ boats: Array.from({ length: n }, (_, i) => [1 + ((i * 7919) % 997), 1 + Math.floor((i * 990) / n)]) }),
  approaches: [{ code: { js: `
function smallestCost(boats) {
  const compare = (a, b) => a[0] * b[1] - b[0] * a[1];       //@ compare
  const order = [...boats].sort(compare);                    //@ sort
  let total = 0, day = 0;
  for (const [days, fee] of order) {
    day += days;                                             //@ sum
    total += fee * day;                                      //@ sum
  }
  return total;                                              //@ end
}
` } }],
}
