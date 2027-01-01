// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'largestSet',
    takes: { cups: { type: 'int[]', label: 'Sizes of the cups', min: 1, max: 200000, least: 1, upTo: 10000, most: 8 } },
    gives: 'int[]',
    valid: ({ cups }) => (new Set(cups).size < cups.length ? 'Every size may be there only once.' : undefined),
  },
  examples: [
    { in: { cups: [9, 2, 16, 6, 3, 8, 48] }, out: [2, 8, 16, 48], why: '2 fills 8, 16 and 48, 8 fills 16 and 48, and 16 fills 48. No five cups fit together like that.' },
    { in: { cups: [10, 4, 6, 15] }, out: [4], why: 'None of these divides another one, so a set has one cup. Any of the four is right.' },
    { in: { cups: [35, 5, 1, 7] }, out: [1, 5, 35], why: '1, 7, 35 is right as well. 5 and 7 both fill the 35, but not each other.' },
  ],
  cases: [
    { name: 'One cup', in: { cups: [7] } },
    { name: 'Each twice as large', in: { cups: [32, 1, 8, 2, 16, 4] } },
    { name: 'The largest cup fits nothing', in: { cups: [2, 4, 8, 11] } },
    { name: 'Many divisors, short sets', in: { cups: [2, 3, 5, 7, 210] } },
    { name: 'The nearest multiple is a dead end', in: { cups: [2, 6, 8, 16, 32] } },
    { name: 'Better without the smallest', in: { cups: [2, 3, 9, 27, 81] } },
    { name: 'Largest first', in: { cups: [24, 12, 6, 3] } },
    { name: 'Smallest and largest size', in: { cups: [200000, 1, 100000, 3] } },
    { name: 'Eighteen in one set', in: { cups: range(0, 18).map((k) => 2 ** k) } },
  ],
  large: [500, 10000],
  random(r, n = null) {
    if (!n) return { cups: r.shuffle(range(1, r.pick([10, 17, 25]))).slice(0, r.int(1, 8)) }
    const cups = new Set()
    while (cups.size < n) cups.add(r.int(1, 200000))
    return { cups: [...cups] }
  },
  worst: (n) => ({ cups: range(0, n).map((i) => n - i) }),
  same: (got, want, { cups }) => Array.isArray(got) && got.length === want.length && new Set(got).size === got.length && got.every((a) => cups.includes(a) && got.every((b) => a % b === 0 || b % a === 0)),
  approaches: [{ code: { js: `
function largestSet(cups) {
  const largest = cups.reduce((a, b) => Math.max(a, b));
  const best = new Array(largest + 1).fill(0), before = new Array(largest + 1).fill(0);
  for (const cup of cups) best[cup] = 1;             //@ begin
  let end = cups[0];
  for (let cup = 1; cup <= largest; cup++) {
    if (best[cup] === 0) continue;
    if (best[cup] > best[end]) end = cup;
    for (let size = 2 * cup; size <= largest; size += cup) {   //@ hand
      if (best[size] > 0 && best[cup] + 1 > best[size]) {   //@ offer
        best[size] = best[cup] + 1;                  //@ better
        before[size] = cup;
      }
    }
  }
  const chosen = [];
  for (let cup = end; cup > 0; cup = before[cup]) chosen.push(cup);   //@ walk
  return chosen;                                     //@ end
}
` } }],
}
