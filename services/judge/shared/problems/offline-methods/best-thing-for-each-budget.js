// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['binary-search'],
  call: {
    name: 'bestSounds',
    takes: {
      models: { type: 'int[][]', label: 'Models: [price, sound]', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 7 },
      budgets: { type: 'int[]', label: 'Budgets', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
    valid({ models }) {
      if (models.some((m) => m.length !== 2)) return 'Models: each one needs two numbers, the price and the sound.'
    },
  },
  examples: [
    { in: { models: [[30, 5], [12, 3], [45, 4], [20, 7], [60, 9]], budgets: [25, 10, 45, 100] }, out: [7, 0, 7, 9], why: 'With 25 one can buy the models for 12 and 20, and the second one sounds better: 7. For 10 there is nothing. With 45 the dearest one within reach has only a 4, so the guitar for 20 stays the best.' },
    { in: { models: [[8, 2], [15, 6]], budgets: [15, 14] }, out: [6, 2], why: 'A model may cost exactly the budget. One coin less, and only the cheap one is left.' },
  ],
  cases: [
    { name: 'One model, just affordable', in: { models: [[50, 4]], budgets: [50] } },
    { name: 'Nobody has enough money', in: { models: [[90, 4], [70, 8]], budgets: [10, 69] } },
    { name: 'Dearer is always better', in: { models: [[10, 1], [20, 2], [30, 3], [40, 4]], budgets: [35, 10, 40] } },
    { name: 'The cheapest sounds best', in: { models: [[40, 1], [30, 2], [20, 3], [10, 9]], budgets: [40, 25, 10] } },
    { name: 'Several models for one price', in: { models: [[10, 3], [10, 8], [10, 5], [20, 6]], budgets: [10, 9, 20] } },
    { name: 'The same budget several times', in: { models: [[5, 2], [9, 7]], budgets: [9, 6, 9, 4, 6] } },
    { name: 'Budgets from rich to poor', in: { models: [[3, 1], [6, 5], [9, 2], [12, 8]], budgets: [12, 9, 6, 3, 1] } },
    { name: 'Largest numbers', in: { models: [[1000000000, 1000000000], [999999999, 7]], budgets: [999999999, 1000000000, 1] } },
  ],
  large: [1000, 100000],
  random(r, size) {
    const top = size === undefined ? r.pick([9, 40, 300]) : 1000000000
    return { models: r.list(size ?? r.int(1, 7), () => [r.int(1, top), r.int(1, top)]), budgets: r.ints(size ?? r.int(1, 6), 1, Math.round(top * 1.1) > 1000000000 ? 1000000000 : Math.round(top * 1.1)) }
  },
  worst: (n) => ({ models: range(0, n).map((i) => { const price = 1 + ((i * 7919) % 1000003) * 900; return [price, 1 + Math.floor(price / 3) + ((i * 104729) % 100003)] }), budgets: range(0, n).map((i) => 1 + ((i * 611953) % 1000003) * 900) }),
  approaches: [{ code: { js: `
function bestSounds(models, budgets) {
  const sorted = [...models].sort((a, b) => a[0] - b[0]);   //@ sort
  const best = [0], answer = [];
  for (const [, sound] of sorted) {
    best.push(Math.max(best[best.length - 1], sound));   //@ note
  }
  for (const money of budgets) {
    let k = 0, high = sorted.length;
    while (k < high) {                           //@ search
      const middle = (k + high) >> 1;
      if (sorted[middle][0] <= money) k = middle + 1;   //@ search
      else high = middle;                        //@ search
    }
    answer.push(best[k]);                        //@ read
  }
  return answer;
}
` } }],
}
