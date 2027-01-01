// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'countRuns',
    takes: {
      socks: { type: 'int[]', label: 'Socks per drawer', min: 0, max: 1000, least: 1, upTo: 100000, most: 9 },
      k: { type: 'int', label: 'Single socks k', min: 1, max: 100000 },
    },
    gives: 'long',
  },
  examples: [
    { in: { socks: [2, 4, 3, 6, 5, 2, 7, 4], k: 2 }, out: 10, why: 'Six runs contain the 3 and the 5 but not the 7. Four runs contain the 5 and the 7 but not the 3.' },
    { in: { socks: [0, 9, 0], k: 1 }, out: 4, why: 'The 9 alone, with the empty drawer on the left, with the one on the right, and with both.' },
    { in: { socks: [8, 5, 6, 4], k: 2 }, out: 0, why: 'Only one drawer has an odd number, so no run comes to two single socks.' },
  ],
  cases: [
    { name: 'One drawer, odd', in: { socks: [1], k: 1 } },
    { name: 'One drawer, empty', in: { socks: [0], k: 1 } },
    { name: 'All even', in: { socks: [2, 4, 6, 8], k: 1 } },
    { name: 'All odd', in: { socks: [1, 3, 5, 7, 9], k: 2 } },
    { name: 'More asked for than there are', in: { socks: [1, 3, 5], k: 100000 } },
    { name: 'As many as there are', in: { socks: [6, 1, 2, 3, 8, 4], k: 2 } },
    { name: 'Even drawers only between', in: { socks: [5, 2, 2, 2, 5], k: 1 } },
    { name: 'One odd number in the middle', in: { socks: [2, 2, 2, 7, 2, 2, 2], k: 1 } },
    { name: 'Smallest and largest number', in: { socks: [0, 1000, 999, 1000], k: 1 } },
  ],
  large: [1000, 20000, 100000],
  random: (r, n = r.int(1, 9)) => ({ socks: n > 10 ? r.ints(n, 0, 1000) : r.list(n, () => (r.chance(0.55) ? 2 * r.int(0, 4) : 2 * r.int(0, 4) + 1)), k: n > 10 ? 25 : r.int(1, 3) }),
  worst: (n) => ({ socks: Array.from({ length: n }, (_, i) => (i === n >> 1 ? 7 : 2)), k: 1 }),
  approaches: [{ code: { js: `
function countRuns(socks, k) {
  const odd = [-1];                                        //@ note
  socks.forEach((x, i) => { if (x % 2 === 1) odd.push(i); });   //@ note
  odd.push(socks.length);                                  //@ note
  let total = 0;
  for (let g = 1; g + k < odd.length; g++) {               //@ group
    const left = odd[g] - odd[g - 1];                      //@ sides
    const right = odd[g + k] - odd[g + k - 1];             //@ sides
    total += left * right;                                 //@ times
  }
  return total;                                            //@ end
}
` } }],
}
