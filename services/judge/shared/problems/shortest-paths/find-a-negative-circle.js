// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  call: {
    name: 'endlessCoins',
    takes: {
      n: { type: 'int', label: 'Islands', min: 1, max: 200, most: 7 },
      portals: { type: 'int[][]', label: 'Portals (from, to, price)', min: -100, max: 199, least: 0, upTo: 2000, most: 10 },
    },
    gives: 'bool',
    valid({ n, portals }) {
      const known = new Set()
      for (const portal of portals) {
        if (portal.length !== 3) return 'Each portal needs two islands and a price, such as [0, 3, -5].'
        const [a, b, price] = portal, far = [a, b].find((x) => x < 0 || x >= n)
        if (far !== undefined) return `There is no island ${far}. With ${n} islands the last one is ${n - 1}.`
        if (a === b) return 'A portal leads to another island, not to its own.'
        if (price > 100) return 'A portal costs at most 100 coins.'
        if (known.has(`${a} ${b}`)) return `There are two portals from ${a} to ${b}. One is allowed.`
        known.add(`${a} ${b}`)
      }
    },
  },
  examples: [
    { in: { n: 6, portals: [[0, 1, 3], [1, 2, -2], [3, 1, 5], [2, 0, 1], [5, 3, 1], [4, 5, -4], [5, 2, 3], [3, 4, 2]] }, out: true, why: 'The trip 3, 4, 5, 3 costs 2 - 4 + 1 = -1, so each round brings a coin. The trip 0, 1, 2, 0 costs 3 - 2 + 1 = 2.' },
    { in: { n: 3, portals: [[0, 1, 4], [1, 2, -7], [2, 0, 3]] }, out: false, why: 'The round costs 4 - 7 + 3 = 0. You are back with as many coins as before, not with more.' },
    { in: { n: 4, portals: [[0, 1, -9], [1, 2, -9], [0, 3, -9], [3, 2, -9]] }, out: false, why: 'All portals pay, but none leads back. Nobody can use them twice.' },
  ],
  cases: [
    { name: 'One island', in: { n: 1, portals: [] } },
    { name: 'There and back with a gain', in: { n: 3, portals: [[1, 2, 5], [2, 1, -6]] } },
    { name: 'There and back for nothing', in: { n: 2, portals: [[0, 1, 5], [1, 0, -5]] } },
    { name: 'A long chain listed from its end', in: { n: 5, portals: [[3, 4, -1], [2, 3, -1], [1, 2, -1], [0, 1, -1]] } },
    { name: 'A round through all islands', in: { n: 7, portals: [[5, 6, 3], [4, 5, -8], [3, 4, 2], [2, 3, 2], [1, 2, -3], [0, 1, 1], [6, 0, 2]] } },
    { name: 'A gain only over the shortcut', in: { n: 5, portals: [[0, 1, 2], [1, 2, 3], [2, 3, 2], [3, 0, -6], [1, 3, 3], [3, 4, -20]] } },
    { name: 'Behind the start, no way back', in: { n: 5, portals: [[0, 1, 4], [2, 3, -3], [3, 4, 1], [4, 2, 1], [2, 0, 9]] } },
    { name: 'Two rounds that share an island', in: { n: 5, portals: [[0, 1, 6], [1, 0, -5], [1, 2, -4], [2, 1, 5], [2, 3, 1], [3, 4, -7], [4, 2, 6]] } },
    { name: 'Two portals that just pay', in: { n: 2, portals: [[0, 1, -100], [1, 0, 99]] } },
  ],
  large: [50, 200],
  random(r, n = r.int(2, 6)) {
    const portals = [], known = new Set(), big = n > 7, height = r.ints(n, 0, big ? 60 : 6)
    // Prices made from heights never have a gainful round. Now and then one portal gets cheaper.
    for (let t = 0; t < (big ? 14 * n : 24) && portals.length < (big ? 10 * n : 9); t++) {
      const a = r.int(0, n - 1), b = r.int(0, n - 1)
      if (a === b || known.has(`${a} ${b}`)) continue
      known.add(`${a} ${b}`)
      portals.push([a, b, height[b] - height[a] + r.int(0, big ? 30 : 3)])
    }
    if (r.chance(0.6)) for (const i of r.ints(big ? 3 : 2, 0, Math.max(0, portals.length - 1))) if (portals[i]) portals[i][2] = Math.max(-100, portals[i][2] - r.int(1, big ? 40 : 4))
    return { n, portals }
  },
  worst(n) {
    const portals = []
    for (let i = n - 1; i > 0; i--) portals.push([i - 1, i, -1])
    for (let jump = 1; portals.length < 10 * n && jump < Math.min(n, 60); jump++) for (let a = jump; a < n && portals.length < 10 * n; a++) portals.push([a, a - jump, 100])
    return { n, portals }
  },
  approaches: [{ code: { js: `
function endlessCoins(n, portals) {
  const spent = Array(n).fill(0);                    //@ begin
  for (let round = 1; round <= n; round++) {         //@ next
    let changed = false;                             //@ next
    for (const [a, b, price] of portals) {
      if (spent[a] + price < spent[b]) {             //@ better
        spent[b] = spent[a] + price;                 //@ better
        changed = true;
      }
    }
    if (!changed) return false;                      //@ rest
  }
  return true;                                       //@ gain
}
` } }],
}
