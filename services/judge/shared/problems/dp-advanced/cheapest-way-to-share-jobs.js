// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['advanced-graphs'],
  call: {
    name: 'cheapestShare',
    takes: { prices: { type: 'int[][]', label: 'Prices, a row for each helper', min: 0, max: 1000, least: 1, upTo: 100, most: 4 } },
    gives: 'int',
    valid: ({ prices }) => (prices.some((row) => row.length !== prices.length) ? 'Prices: there have to be as many jobs as helpers.' : undefined),
  },
  examples: [
    { in: { prices: [[4, 5, 3], [3, 6, 1], [7, 9, 2]] }, out: 10, why: 'Helper 1 does B for 5, helper 2 does A for 3 and helper 3 does C for 2. Each of them asks least for C, but only one can have it.' },
    { in: { prices: [[6, 2], [9, 4]] }, out: 10, why: 'A for 6 and B for 4. If helper 1 takes the job for 2 euros, helper 2 is left with the one for 9.' },
    { in: { prices: [[8]] }, out: 8, why: 'One helper and one job.' },
  ],
  hidden: [
    { name: 'All prices are equal', in: { prices: [[5, 5, 5], [5, 5, 5], [5, 5, 5]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Everybody has another favourite', in: { prices: [[9, 1, 8], [2, 7, 9], [6, 8, 3]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'All want the same job', in: { prices: [[1, 4, 9], [1, 5, 8], [1, 6, 6]] }, breaks: 'Code that lets each helper in turn take his cheapest free job.', catches: ['Lets each helper in turn take his cheapest free job', 'Always takes the lowest price that is still possible'] },
    { name: 'The cheapest pair is a trap', in: { prices: [[1, 2], [2, 9]] }, breaks: 'Code that adds the lowest price of each job.', catches: ['Lets each helper in turn take his cheapest free job', 'Always takes the lowest price that is still possible', 'Adds the lowest price of each job'] },
    { name: 'Two swaps do not help, three do', in: { prices: [[2, 1, 9], [9, 2, 1], [1, 9, 2]] }, breaks: 'Code that swaps two helpers as long as it gets cheaper.', catches: ['Swaps two helpers as long as it gets cheaper'] },
    { name: 'Some work for nothing', in: { prices: [[0, 3, 0], [0, 0, 7], [4, 0, 0]] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'One very dear helper', in: { prices: [[1000, 900], [3, 1]] }, breaks: 'Code that always takes the lowest price that is still possible.', catches: ['Always takes the lowest price that is still possible', 'Adds the lowest price of each job'] },
    { name: 'Four helpers in a circle', in: { prices: [[5, 4, 9, 9], [9, 5, 4, 9], [9, 9, 5, 4], [4, 9, 9, 5]] }, breaks: 'Code that swaps two helpers as long as it gets cheaper.', catches: ['Swaps two helpers as long as it gets cheaper'] },
    { name: 'A long chain of moves', in: { prices: [[1, 2, 9, 9], [1, 3, 4, 9], [9, 1, 3, 5], [1, 9, 2, 8]] }, breaks: 'Code that lets each helper in turn take his cheapest free job, or that adds the lowest price of each job.', catches: ['Lets each helper in turn take his cheapest free job', 'Always takes the lowest price that is still possible', 'Adds the lowest price of each job'] },
    { name: 'Random, size 100', size: 100, make: 'random', breaks: 'Ways that are right but too slow. “Try every way to share” and “The lowest price for each set of jobs” do not get through here.', catches: ['every-way-to-share', 'lowest-price-for-each-set', 'Lets each helper in turn take his cheapest free job', 'Always takes the lowest price that is still possible', 'Adds the lowest price of each job', 'Swaps two helpers as long as it gets cheaper'] },
    { name: 'Hardest, size 100', size: 100, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every way to share” and “The lowest price for each set of jobs” do not get through here.', catches: ['every-way-to-share', 'lowest-price-for-each-set', 'Lets each helper in turn take his cheapest free job', 'Always takes the lowest price that is still possible', 'Adds the lowest price of each job'] },
  ],
  random: (r, n) => { const size = n ?? r.int(1, 4), most = n ? 99 : r.pick([9, 20]); return { prices: r.list(size, () => r.ints(size, 1, most)) } },
  worst: (n) => ({ prices: upTo(n).map((h) => upTo(n).map((j) => 1 + Math.floor(((h + 1) * (j + 1) * 999) / (n * n)))) }),
  approaches: [{ code: { js: `
function cheapestShare(prices) {
  const n = prices.length, zeros = () => new Array(n).fill(0);
  const ofHelper = zeros(), ofJob = zeros(), owner = new Array(n).fill(-1);   //@ begin
  for (let start = 0; start < n; start++) {
    const over = new Array(n).fill(Infinity), came = new Array(n).fill(-1);
    const seen = new Array(n).fill(false);
    let helper = start, last = -1;
    while (helper >= 0) {
      let nearest = -1;
      for (let j = 0; j < n; j++) {
        if (seen[j]) continue;
        const rest = prices[helper][j] - ofHelper[helper] - ofJob[j];   //@ look
        if (rest < over[j]) {
          over[j] = rest;
          came[j] = last;
        }
        if (nearest < 0 || over[j] < over[nearest]) nearest = j;
      }
      const raised = over[nearest];
      ofHelper[start] += raised;                         //@ raise
      for (let j = 0; j < n; j++) {
        if (seen[j]) {
          ofHelper[owner[j]] += raised;                  //@ others
          ofJob[j] -= raised;                            //@ others
        } else over[j] -= raised;
      }
      seen[nearest] = true;
      last = nearest;
      helper = owner[nearest];
    }
    while (last >= 0) {
      const before = came[last];
      owner[last] = before < 0 ? start : owner[before];  //@ swap
      last = before;
    }
  }
  return [...ofHelper, ...ofJob].reduce((sum, share) => sum + share, 0);   //@ end
}
` } }],
}
