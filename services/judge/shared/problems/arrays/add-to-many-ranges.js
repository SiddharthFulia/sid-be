// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['range-queries', 'offline-methods'],
  call: {
    name: 'heightsAfter',
    takes: {
      sections: { type: 'int', label: 'Number of sections', min: 1, max: 100000, most: 8 },
      orders: { type: 'int[][]', label: 'Orders: first, last, cm', min: -1000, max: 99999, least: 0, upTo: 100000, most: 5 },
    },
    gives: 'int[]',
    valid({ sections, orders }) {
      const show = (o) => `[${o.join(', ')}]`
      const short = orders.find((o) => o.length !== 3)
      if (short) return `Orders: ${show(short)} needs three numbers, such as [1, 4, 3].`
      const odd = orders.find(([first, last]) => first < 0 || first > last)
      if (odd) return `Orders: ${show(odd)} has to begin at 0 or later and may not end before it begins.`
      const far = orders.find(([, last]) => last >= sections)
      if (far) return `Orders: ${show(far)} goes too far, the last section is ${sections - 1}.`
      const much = orders.find(([, , cm]) => cm > 1000)
      if (much) return `Orders: ${show(much)} adds more than 1,000.`
    },
  },
  examples: [
    { in: { sections: 8, orders: [[1, 4, 3], [3, 6, 2], [0, 3, -1], [6, 7, 4]] }, out: [-1, 2, 2, 4, 5, 2, 6, 4], why: 'Section 3 lies in the first three orders: 3 + 2 − 1 = 4. Section 7 only belongs to the last one.' },
    { in: { sections: 5, orders: [[1, 3, 2], [1, 1, 5]] }, out: [0, 7, 2, 2, 0], why: 'Both orders begin at section 1, so it gets 2 + 5. Sections 0 and 4 are in no order and stay at 0.' },
    { in: { sections: 3, orders: [] }, out: [0, 0, 0], why: 'No order came in, so the road is as flat as before.' },
  ],
  cases: [
    { name: 'One section', in: { sections: 1, orders: [[0, 0, 7], [0, 0, -9]] } },
    { name: 'The whole road at once', in: { sections: 5, orders: [[0, 4, 6]] } },
    { name: 'Only the last section', in: { sections: 4, orders: [[3, 3, 8]] } },
    { name: 'One ends, the next begins', in: { sections: 6, orders: [[0, 2, 5], [3, 5, 5]] } },
    { name: 'Raised and dug down again', in: { sections: 4, orders: [[1, 2, 9], [1, 2, -9]] } },
    { name: 'The same order three times', in: { sections: 4, orders: [[1, 2, 4], [1, 2, 4], [1, 2, 4]] } },
    { name: 'Three orders end at one section', in: { sections: 6, orders: [[0, 3, 1], [2, 3, 10], [3, 3, 100]] } },
    { name: 'Largest amounts', in: { sections: 5, orders: [[0, 3, 1000], [2, 4, -1000], [1, 2, 1000]] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    const big = n > 8, far = big ? 1000 : 9
    return { sections: n, orders: r.list(big ? n : r.int(0, 5), () => { const a = r.int(0, n - 1); return [a, r.chance(0.2) ? n - 1 : r.int(a, n - 1), r.int(-far, far)] }) }
  },
  worst: (n) => ({ sections: n, orders: Array.from({ length: n }, (_, i) => [0, n - 1, i % 3 ? 5 : -7]) }),
  approaches: [{ code: { js: `
function heightsAfter(sections, orders) {
  const change = Array(sections + 1).fill(0);    //@ boxes
  for (const [first, last, cm] of orders) {      //@ order
    change[first] += cm;                         //@ begin
    change[last + 1] -= cm;                      //@ over
  }

  const road = [];
  let height = 0;
  for (let i = 0; i < sections; i++) {
    height += change[i];                         //@ sum
    road.push(height);                           //@ sum
  }
  return road;                                   //@ end
}
` } }],
}
