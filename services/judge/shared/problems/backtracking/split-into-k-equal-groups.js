// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const total = (xs) => xs.reduce((a, b) => a + b, 0)
const range = (n) => Array.from({ length: n }, (_, i) => i)
const HARD = [77, 57, 38, 85, 38, 100, 57, 53, 94, 79, 41, 90, 76, 80, 77, 46]
export default {
  level: 'hard',
  sections: ['dp-advanced'],
  call: {
    name: 'canBalance',
    takes: {
      crates: { type: 'int[]', label: 'Weights of the crates', min: 1, max: 100, least: 1, upTo: 16, most: 7 },
      carts: { type: 'int', label: 'Carts', min: 1, max: 8, most: 4 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { crates: [7, 2, 9, 1, 8, 3, 6], carts: 3 }, out: false, why: 'Each cart would have to carry 36 / 3 = 12. 9, 8, 7 and 6 would each need a cart of their own, because any two of them weigh more than 12.' },
    { in: { crates: [3, 4, 2, 8, 3, 4], carts: 3 }, out: true, why: '8 goes alone, 4 with 4, and 3 with 3 and 2. Each cart carries 8.' },
    { in: { crates: [5, 1, 4, 3], carts: 2 }, out: false, why: 'Together 13, and half of that is no whole number.' },
    { in: { crates: [6, 5, 1, 4, 2], carts: 2 }, out: true, why: '6 + 2 + 1 and 5 + 4 are 9 each.' },
  ],
  cases: [
    { name: 'One cart takes everything', in: { crates: [4, 9, 2], carts: 1 } },
    { name: 'One crate for each cart', in: { crates: [5, 5, 5, 5], carts: 4 } },
    { name: 'More carts than crates', in: { crates: [2, 2], carts: 4 } },
    { name: 'One crate is too heavy', in: { crates: [10, 1, 1], carts: 3 } },
    { name: 'The first cart with room is wrong', in: { crates: [2, 6, 3, 4, 3, 4], carts: 2 } },
    { name: 'The heaviest pair does not go together', in: { crates: [8, 2, 6, 3, 2, 3], carts: 2 } },
    { name: 'All even but the share', in: { crates: [4, 2, 6, 2], carts: 2 } },
    { name: 'One group fits, the rest does not', in: { crates: [6, 6, 5, 1], carts: 3 } },
    { name: 'The largest weights', in: { crates: [100, 60, 40, 100, 30, 70], carts: 4 } },
    { name: 'Eight carts', in: { crates: [8, 1, 7, 8, 2, 6, 8, 8, 8, 8], carts: 8 } },
    { name: 'A single crate on a single cart', in: { crates: [100], carts: 1 } },
    { name: 'Two heavy ones against three', in: { crates: [6, 6, 5, 4, 3], carts: 2 } },
    { name: 'The seven goes with the five', in: { crates: [6, 7, 9, 4, 5, 7], carts: 2 } },
  ],
  large: [10, 16],
  random: (r, n = r.int(1, 7)) => {
    const carts = Math.min(n, n > 8 ? r.int(3, 6) : r.int(1, 4))
    if (r.chance(0.5)) {
      const parts = Array(carts).fill(1), share = n > 8 ? r.int(40, 100) : r.int(6, 12), crates = []
      for (let i = carts; i < n; i++) parts[r.int(0, carts - 1)]++
      for (const m of parts) {
        if (m > share) return { crates: r.ints(n, 1, 9), carts }
        const cuts = r.shuffle(range(share - 1).map((x) => x + 1)).slice(0, m - 1).sort((a, b) => a - b)
        crates.push(...[...cuts, share].map((x, i) => x - (cuts[i - 1] ?? 0)))
      }
      return { crates: r.shuffle(crates), carts }
    }
    const crates = r.ints(n, 1, n > 8 ? 90 : 9)
    crates[0] += (carts - (total(crates) % carts)) % carts
    return { crates, carts }
  },
  worst: (n) => {
    const crates = range(n).map((i) => HARD[i % 16])
    crates[0] -= total(crates) % 4
    return { crates, carts: 4 }
  },
  approaches: [{ code: { js: `
function canBalance(crates, carts) {
  const sorted = [...crates].sort((a, b) => b - a), n = sorted.length;
  const share = sorted.reduce((a, b) => a + b, 0) / carts;    //@ share
  if (!Number.isInteger(share) || sorted[0] > share) return false;   //@ no
  const failed = new Set();

  function load(used, free, open) {
    if (open === 1) return true;                          //@ last
    for (let i = 0; i < n; i++) {
      if (used >> i & 1 || sorted[i] > free) continue;
      const next = used | 1 << i, left = free - sorted[i];   //@ take
      if (!failed.has(next)) {                            //@ known
        if (left && load(next, left, open)) return true;
        if (!left && load(next, share, open - 1)) return true;
      }
      if (free === share) break;                          //@ heaviest
    }
    failed.add(used);                                     //@ fail
    return false;
  }

  return load(0, share, carts);                           //@ end
}
` } }],
}
