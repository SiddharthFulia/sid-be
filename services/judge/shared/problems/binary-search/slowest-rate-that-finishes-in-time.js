// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'slowestRate',
    takes: {
      loads: { type: 'int[]', label: 'Kilograms of each kind', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 6 },
      hours: { type: 'int', label: 'Hours', min: 1, max: 1000000, most: 40 },
    },
    gives: 'int',
    valid: ({ loads, hours }) => hours < loads.length ? `Hours: ${loads.length} kinds of grain need at least ${loads.length} hours, one for each.` : undefined,
  },
  examples: [
    { in: { loads: [13, 3, 9, 7], hours: 8 }, out: 5, why: 'With 5 kilograms an hour the kinds take 3, 1, 2 and 2 hours, which is 8 in all. With 4 they would take 4, 1, 3 and 2, and that is 10.' },
    { in: { loads: [10, 6], hours: 2 }, out: 10, why: 'There is one hour for each kind, so the larger one has to go in at once.' },
    { in: { loads: [4, 2, 3], hours: 20 }, out: 1, why: 'Time enough: one kilogram an hour takes 9 hours.' },
  ],
  cases: [
    { name: 'One kind, one hour', in: { loads: [7], hours: 1 } },
    { name: 'One kind, some hours', in: { loads: [10], hours: 4 } },
    { name: 'One hour more than kinds', in: { loads: [8, 5, 9], hours: 4 } },
    { name: 'All kinds alike', in: { loads: [6, 6, 6, 6], hours: 10 } },
    { name: 'One large kind among small ones', in: { loads: [1, 1, 30, 1, 1], hours: 10 } },
    { name: 'The even share fits exactly', in: { loads: [4, 8, 12], hours: 6 } },
    { name: 'One kilogram each', in: { loads: [1, 1, 1], hours: 3 } },
    { name: 'Three of the largest loads', in: { loads: [1000000000, 1000000000, 1000000000], hours: 1000000 } },
    { name: 'More time than anybody needs', in: { loads: [5, 2], hours: 1000000 } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (!n) { const loads = r.ints(r.int(1, 5), 1, 20); return { loads, hours: loads.length + r.int(0, 9) } }
    return { loads: r.ints(n, 1, n > 10000 ? 1000000000 : 1000000), hours: n + r.int(0, 3 * n) }
  },
  worst: (n) => ({ loads: range(0, n).map((i) => 100000 - i), hours: 10 * n }),
  approaches: [{ code: { js: `
function slowestRate(loads, hours) {
  let lo = 0, hi = 0;                         //@ begin
  for (const load of loads) if (load > hi) hi = load;   //@ begin
  while (hi - lo > 1) {
    const rate = Math.floor((lo + hi) / 2);
    if (hoursNeeded(loads, rate) <= hours) hi = rate;   //@ enough
    else lo = rate;                           //@ slow
  }
  return hi;                                  //@ done
}

function hoursNeeded(loads, rate) {
  let needed = 0;
  for (const load of loads) {
    needed += Math.ceil(load / rate);
  }
  return needed;
}
` } }],
}
