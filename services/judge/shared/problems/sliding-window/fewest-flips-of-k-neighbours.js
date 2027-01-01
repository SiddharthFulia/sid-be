// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turned = (n, k, starts) => {
  const begins = Array(n + 1).fill(0), row = []
  for (const s of starts) begins[s] ^= 1
  let active = 0
  for (let i = 0; i < n; i++) { active ^= begins[i] ^ (i >= k ? begins[i - k] : 0); row.push(1 - active) }
  return row
}
export default {
  level: 'hard',
  sections: ['arrays', 'greedy'],
  call: {
    name: 'fewestTurns',
    takes: {
      shutters: { type: 'int[]', label: 'Shutters', min: 0, max: 1, least: 1, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'Shutters moved at once', min: 1, max: 100000 },
    },
    gives: 'int',
    valid: ({ shutters, k }) => (k > shutters.length ? `Shutters moved at once: there are only ${shutters.length}.` : undefined),
  },
  examples: [
    { in: { shutters: [1, 0, 0, 1, 1, 1, 0, 1, 1], k: 3 }, out: 3, why: 'Turn 1 to 3, 3 to 5 and 4 to 6. Shutter 3 goes down and up again, and so do 4 and 5. With two turns it does not work.' },
    { in: { shutters: [1, 0, 1, 1], k: 2 }, out: -1, why: 'Each turn moves two shutters. So the number of closed ones stays odd and never gets to 0.' },
    { in: { shutters: [0, 1, 0, 0], k: 1 }, out: 3, why: 'With one shutter at a time, each closed one takes one turn.' },
  ],
  cases: [
    { name: 'All open already', in: { shutters: [1, 1, 1, 1], k: 2 } },
    { name: 'One turn for all', in: { shutters: [0, 0, 0], k: 3 } },
    { name: 'All at once, but not alike', in: { shutters: [0, 1, 0], k: 3 } },
    { name: 'A single closed shutter', in: { shutters: [0], k: 1 } },
    { name: 'Only the last one is closed', in: { shutters: [1, 1, 1, 0], k: 3 } },
    { name: 'Two far apart', in: { shutters: [0, 1, 1, 1, 0], k: 2 } },
    { name: 'Closed in blocks of k', in: { shutters: [0, 0, 1, 0, 0, 0, 0], k: 2 } },
    { name: 'A turn at every place', in: { shutters: [0, 1, 0, 0, 1, 0], k: 3 } },
    { name: 'The right number, the wrong places', in: { shutters: [0, 1, 0, 1, 0, 1], k: 3 } },
  ],
  large: [1000, 20000, 100000],
  random(r, n = r.int(1, 10)) {
    const k = n > 10 ? r.int(2, 500) : r.int(1, Math.min(4, n))
    const row = turned(n, k, r.list(n > 10 ? n >> 2 : r.int(0, 6), () => r.int(0, n - k)))
    if (n <= 10 && r.chance(0.2)) { const at = r.int(0, n - 1); row[at] = 1 - row[at] }
    return { shutters: row, k }
  },
  worst(n) { const k = Math.max(1, n >> 1); return { shutters: turned(n, k, range(0, n - k + 1)), k } },
  approaches: [{ code: { js: `
function fewestTurns(shutters, k) {
  const waiting = new Array(k).fill(-1);
  let turns = 0, before = 1;
  for (let i = 0; i <= shutters.length; i++) {
    const now = shutters[i] ?? 1, group = i % k;
    if (now !== before) {                                  //@ look
      if (waiting[group] < 0) waiting[group] = i;          //@ wait
      else {
        turns += (i - waiting[group]) / k;                 //@ pair
        waiting[group] = -1;
      }
    }
    before = now;
  }
  return waiting.every((at) => at < 0) ? turns : -1;       //@ end
}
` } }],
}
