// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['arrays'],
  call: {
    name: 'widestGap',
    takes: { lamps: { type: 'int[]', label: 'Lamps', min: 0, max: 1000000000, least: 2, upTo: 50000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { lamps: [23, 45, 3, 37, 9, 20, 6] }, out: 14, why: 'Along the road the lamps stand at 3, 6, 9, 20, 23, 37 and 45. From 23 to 37 it is dark for 14 metres, longer than anywhere else.' },
    { in: { lamps: [40, 10, 30, 20] }, out: 10, why: 'The lamps stand 10 metres apart everywhere, so the widest gap is as large as all the others.' },
    { in: { lamps: [7, 7, 7] }, out: 0, why: 'Three people have reported the same lamp. There is no second one, so no gap.' },
  ],
  cases: [
    { name: 'Two lamps', in: { lamps: [80, 15] } },
    { name: 'All in the same place', in: { lamps: [4, 4, 4, 4] } },
    { name: 'Two places, many reports', in: { lamps: [9, 2, 9, 9, 2, 2] } },
    { name: 'The gap is at the very end', in: { lamps: [6, 60, 5, 7, 4] } },
    { name: 'A gap between two full pieces', in: { lamps: [0, 4, 10, 14, 20, 24, 30] } },
    { name: 'Numbers of different length', in: { lamps: [9, 100, 95, 11, 98] } },
    { name: 'Every metre has a lamp', in: { lamps: [3, 6, 1, 5, 2, 4] } },
    { name: 'From one end to the other', in: { lamps: [1000000000, 0, 499999999] } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(2, 8)) => ({ lamps: r.ints(n, 0, n > 8 ? 1000000000 : r.pick([9, 30, 99])) }),
  worst: (n) => ({ lamps: range(0, n).map((i) => ((i * 7919) % n) * 20000 + ((i * i) % 9973)) }),
  approaches: [{ code: { js: `
function widestGap(lamps) {
  const n = lamps.length;
  let low = lamps[0], high = lamps[0];
  for (const x of lamps) {
    low = Math.min(low, x);                      //@ ends
    high = Math.max(high, x);                    //@ ends
  }
  if (low === high) return 0;                    //@ same
  const width = Math.ceil((high - low) / (n - 1));   //@ width
  const lows = Array(n).fill(Infinity), highs = Array(n).fill(-1);
  for (const x of lamps) {
    const b = Math.floor((x - low) / width);     //@ piece
    lows[b] = Math.min(lows[b], x);              //@ low
    highs[b] = Math.max(highs[b], x);            //@ high
  }
  let widest = 0, last = low;
  for (let b = 0; b < n; b++) {
    if (highs[b] < 0) continue;                  //@ empty
    widest = Math.max(widest, lows[b] - last);   //@ gap
    last = highs[b];                             //@ gap
  }
  return widest;                                 //@ end
}
` } }],
}
