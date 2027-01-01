// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'mostDumplings',
    takes: { plates: { type: 'int[]', label: 'Dumplings on the plates', min: 1, max: 10000, least: 1, upTo: 100, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { plates: [7, 6, 5, 2, 9, 8, 9] }, out: 29, why: 'The first takes one plate only. Two plates would bring 13 at once, but then the other one may take four and gets 24 in one go.' },
    { in: { plates: [1, 5, 8, 2, 3, 4, 7, 8] }, out: 21, why: 'The first takes 1 + 5, the other one takes four plates with 17, and the last two bring 7 + 8. That makes 21. Beginning with one plate brings only 17.' },
    { in: { plates: [5, 1, 6] }, out: 6, why: 'With 2 plates the first gets 5 + 1 = 6, and so does the other one. With 1 plate it would be 5 against 7.' },
    { in: { plates: [4, 9] }, out: 13, why: 'Two plates are allowed right away, so the first takes them all.' },
  ],
  cases: [
    { name: 'One plate', in: { plates: [8] } },
    { name: 'One plate too many', in: { plates: [1, 1, 1] } },
    { name: 'All plates are equal', in: { plates: [2, 2, 2, 2, 2, 2, 2, 2] } },
    { name: 'The feast is at the end', in: { plates: [1, 1, 1, 1, 1, 90] } },
    { name: 'The feast is at the front', in: { plates: [90, 1, 1, 1, 1, 1] } },
    { name: 'A small turn after a large one', in: { plates: [6, 5, 4, 2, 1, 3, 7, 7] } },
    { name: 'The large turn still counts', in: { plates: [6, 8, 3, 7, 4, 2, 7, 8, 4] } },
    { name: 'Ten plates', in: { plates: [3, 9, 2, 7, 5, 8, 1, 6, 4, 9] } },
    { name: 'Full plates', in: { plates: [10000, 1, 10000, 10000] } },
  ],
  large: [15, 100],
  random: (r, n) => ({ plates: n ? r.ints(n, 1, 10000) : r.ints(r.int(1, 8), 1, 9) }),
  worst: (n) => ({ plates: upTo(n).map((i) => ((i * 7919) % 97) + 1) }),
  approaches: [{ code: { js: `
function mostDumplings(plates) {
  const n = plates.length;
  const rest = Array(n + 1).fill(0);
  const most = plates.map(() => Array(n + 1).fill(0));   //@ begin
  for (let start = n - 1; start >= 0; start--) {
    rest[start] = rest[start + 1] + plates[start];
    for (let m = 1; m <= n; m++) {
      if (start + 2 * m >= n) {
        most[start][m] = rest[start];                  //@ all
        continue;
      }
      let other = rest[start];
      for (let x = 1; x <= 2 * m; x++) {
        other = Math.min(other, most[start + x][Math.max(m, x)]);   //@ try
      }
      most[start][m] = rest[start] - other;            //@ rest
    }
  }
  return most[0][1];                                   //@ end
}
` } }],
}
