// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (q) => 'ABCDEFGH'[q]
export default {
  level: 'hard',
  sections: ['heaps'],
  call: {
    name: 'shortestRule',
    takes: {
      rules: { type: 'int[][]', label: 'Rules: [from, to]', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 5 },
      cars: { type: 'int[]', label: 'Cars, by their mark', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 6 },
    },
    gives: 'int[]',
    valid({ rules }) {
      for (const r of rules) {
        if (r.length !== 2) return 'Rules: each one needs two marks, where it begins and where it ends.'
        if (r[0] >= r[1]) return `Rules: ${r[0]} to ${r[1]} has no length. The end has to be larger than the beginning.`
      }
    },
  },
  examples: [
    { in: { rules: [[4, 8], [1, 10], [9, 12], [3, 5]], cars: [7, 4, 13, 10, 2] }, out: [4, 2, -1, 3, 9], why: 'At mark 4 three rules hold, with 4, 9 and 2 kilometres. The shortest one counts. At mark 13 there is no rule.' },
    { in: { rules: [[2, 6], [6, 20]], cars: [6, 20, 21] }, out: [4, 14, -1], why: 'At mark 6 the first rule still holds and the second one holds already. At mark 20 only the second one does.' },
  ],
  cases: [
    { name: 'One rule, cars at both ends', in: { rules: [[3, 9]], cars: [9, 3, 2, 10] } },
    { name: 'No car stands in any rule', in: { rules: [[5, 6], [8, 9]], cars: [7, 4, 10] } },
    { name: 'Rules inside of rules', in: { rules: [[0, 20], [2, 15], [5, 9], [6, 7]], cars: [6, 8, 12, 18] } },
    { name: 'Two rules of the same length', in: { rules: [[1, 5], [3, 7], [0, 9]], cars: [4, 7, 8] } },
    { name: 'A long rule outlives the short ones', in: { rules: [[0, 90], [1, 3], [10, 14], [20, 29]], cars: [2, 12, 25, 50, 89] } },
    { name: 'Several cars at one mark', in: { rules: [[2, 8], [4, 5]], cars: [5, 5, 3, 5, 3] } },
    { name: 'An older rule is the shorter one', in: { rules: [[2, 6], [5, 15], [4, 30]], cars: [5, 6, 8, 16] } },
    { name: 'All rules begin at the same mark', in: { rules: [[4, 30], [4, 6], [4, 12], [4, 20]], cars: [4, 6, 7, 13, 21] } },
    { name: 'All rules end at the same mark', in: { rules: [[1, 30], [28, 30], [15, 30]], cars: [30, 27, 14, 0] } },
    { name: 'The longest rule possible', in: { rules: [[0, 1000000000], [999999999, 1000000000]], cars: [1000000000, 0, 999999998] } },
    { name: 'A single car where the rule begins', in: { rules: [[5, 9]], cars: [5] } },
  ],
  large: [1000, 50000],
  random(r, size) {
    const n = size ?? r.int(1, 5), top = size === undefined ? r.pick([6, 14]) : 1000000000, wide = size === undefined ? top : r.pick([100000000, 1000000])
    return {
      rules: r.list(n, () => { const from = r.int(0, top - 1); return [from, Math.min(top, from + r.int(1, wide))] }),
      cars: r.list(size ?? r.int(1, 6), () => r.int(0, top)),
    }
  },
  worst: (n) => ({ rules: range(0, n).map((i) => { const k = (i * 7919) % n; return [k * 9000, 1000000000 - k * 9000] }), cars: range(0, n).map((i) => ((i * 6101) % n) * 19000) }),
  approaches: [{ code: { js: `
function shortestRule(rules, cars) {
  const order = cars.map((_, q) => q);
  order.sort((a, b) => cars[a] - cars[b]);       //@ sort
  const marks = order.map((q) => cars[q]), count = cars.length;
  const next = Array.from({ length: count + 1 }, (_, i) => i);   //@ open
  const answer = Array(count).fill(-1);

  function find(i) {
    while (next[i] !== i) {
      next[i] = next[next[i]];
      i = next[i];
    }
    return i;
  }

  const sorted = [...rules].sort((a, b) => a[1] - a[0] - (b[1] - b[0]));   //@ sort
  for (const [from, to] of sorted) {
    let low = 0, high = count;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (marks[middle] < from) low = middle + 1;
      else high = middle;
    }
    let i = find(low);                           //@ search
    while (i < count && marks[i] <= to) {
      answer[order[i]] = to - from;              //@ serve
      next[i] = i + 1;                           //@ serve
      i = find(i + 1);                           //@ skip
    }
  }
  return answer;                                 //@ end
}
` } }],
}
