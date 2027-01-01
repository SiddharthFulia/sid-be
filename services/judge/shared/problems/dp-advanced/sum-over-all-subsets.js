// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['bits'],
  call: {
    name: 'possibleOrders',
    takes: { orders: { type: 'int[]', label: 'Orders of each combination', min: 0, max: 1000, least: 1, upTo: 32768, most: 8 } },
    gives: 'int[]',
    valid: ({ orders }) => (Number.isInteger(Math.log2(orders.length)) ? undefined : 'Orders: b toppings make 2 · 2 · 2 … combinations, so there have to be 1, 2, 4, 8 … numbers.'),
  },
  examples: [
    { in: { orders: [2, 5, 3, 1, 6, 0, 1, 4] }, out: [2, 7, 5, 11, 8, 13, 12, 22], why: 'With apple and nuts, number 3, you can make the plain ones, those with apple, those with nuts and those with both: 2 + 5 + 3 + 1 = 11. With all three toppings every order is possible.' },
    { in: { orders: [4, 1, 7, 3] }, out: [4, 5, 11, 15], why: 'Two toppings. Number 2 is the second topping alone, so 4 + 7. The guest who wanted only the first one goes without.' },
    { in: { orders: [0, 0, 0, 0, 0, 0, 0, 9] }, out: [0, 0, 0, 0, 0, 0, 0, 9], why: 'Everybody wanted all three toppings. If one is missing, no order is possible.' },
    { in: { orders: [6] }, out: [6], why: 'No toppings at all. There is only the plain crêpe.' },
  ],
  cases: [
    { name: 'One topping', in: { orders: [3, 8] } },
    { name: 'Everybody wants it plain', in: { orders: [5, 0, 0, 0] } },
    { name: 'Each combination once', in: { orders: upTo(16).map(() => 1) } },
    { name: 'Nobody came', in: { orders: [0, 0, 0, 0] } },
    { name: 'Only single toppings', in: { orders: [0, 1, 10, 0, 100, 0, 0, 0] } },
    { name: 'As many as possible', in: { orders: [1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000] } },
    { name: 'Two toppings that never meet', in: { orders: [1, 2, 0, 0, 4, 0, 0, 0] } },
    { name: 'Four toppings, all different', in: { orders: upTo(16).map((p) => (p * 7 + 3) % 17) } },
    { name: 'Five toppings', in: { orders: upTo(32).map((p) => (p * p + 5) % 23) } },
  ],
  large: [256, 32768],
  random: (r, n) => { const size = n ? 2 ** Math.floor(Math.log2(n)) : r.pick([2, 4, 4, 8, 8]); return { orders: r.ints(size, 0, n ? 1000 : 9) } },
  worst: (n) => ({ orders: upTo(2 ** Math.floor(Math.log2(n))).map((p) => (p * 37 + 11) % 1001) }),
  approaches: [{ code: { js: `
function possibleOrders(orders) {
  const sums = [...orders];                      //@ start
  for (let topping = 1; topping < sums.length; topping *= 2) {   //@ round
    for (let have = 0; have < sums.length; have++) {
      if (have & topping) {
        sums[have] += sums[have - topping];      //@ add
      }
    }
  }
  return sums;                                   //@ end
}
` } }],
}
