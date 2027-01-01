// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['offline-methods'],
  call: {
    name: 'weakestPlanks',
    takes: {
      planks: { type: 'int[]', label: 'Kilograms each plank holds', min: 1, max: 999, least: 1, upTo: 50000, most: 8 },
      stretches: { type: 'int[][]', label: 'Stretches, first and last plank', min: 0, max: 49999, least: 1, upTo: 50000, most: 5 },
    },
    gives: 'int[]',
    valid({ planks, stretches }) {
      for (const s of stretches) {
        if (s.length !== 2) return 'Stretches: each one needs two places, the first and the last plank.'
        if (s[1] >= planks.length) return `Stretches: there is no plank ${s[1]}. The last one is ${planks.length - 1}.`
        if (s[0] > s[1]) return `Stretches: [${s.join(', ')}] ends before it begins.`
      }
      return undefined
    },
  },
  examples: [
    { in: { planks: [34, 21, 57, 40, 62, 25, 48, 36], stretches: [[2, 6], [3, 5], [2, 4]] }, out: [25, 25, 40], why: 'Planks 2 to 6 hold 57, 40, 62, 25 and 48, the weakest 25. Planks 3 to 5 end with the same 25. Planks 2 to 4 stop just before it.' },
    { in: { planks: [80, 15, 90], stretches: [[0, 0], [0, 2], [2, 2], [1, 2]] }, out: [80, 15, 90, 15], why: 'A stretch may be a single plank. Then the answer is what this plank holds.' },
    { in: { planks: [70, 70, 60, 70], stretches: [[0, 1], [0, 3]] }, out: [70, 60], why: 'Asked for are the kilograms, not the place of the plank. So it does not matter that 70 occurs twice in the first stretch.' },
  ],
  cases: [
    { name: 'One plank', in: { planks: [7], stretches: [[0, 0]] } },
    { name: 'All stretches from the first plank', in: { planks: [90, 80, 70, 60, 50, 40, 30, 20], stretches: range(0, 8).map((b) => [0, b]) } },
    { name: 'All stretches up to the last plank', in: { planks: [20, 30, 40, 50, 60, 70, 80, 90], stretches: range(0, 8).map((a) => [a, 7]) } },
    { name: 'All stretches of five planks', in: { planks: [30, 10, 50, 20, 40], stretches: range(0, 5).flatMap((a) => range(a, 5).map((b) => [a, b])) } },
    { name: 'The weakest planks lie just outside', in: { planks: [1, 55, 66, 77, 2, 88], stretches: [[1, 3], [5, 5], [2, 3]] } },
    { name: 'All equally strong', in: { planks: [500, 500, 500, 500, 500, 500], stretches: [[0, 5], [2, 4], [3, 3]] } },
    { name: 'Weakest and strongest', in: { planks: [999, 999, 1, 999, 999], stretches: [[0, 1], [0, 4], [3, 4], [2, 2]] } },
    { name: 'The same stretch twice', in: { planks: [45, 35, 65, 25], stretches: [[1, 2], [1, 2], [0, 3]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const many = n ?? r.int(1, 8)
    return {
      planks: n ? r.ints(n, 1, 999) : r.ints(many, 10, 99),
      stretches: r.list(n ?? r.int(1, 5), () => { const a = r.int(0, many - 1); return [a, r.int(a, many - 1)] }),
    }
  },
  worst: (n) => ({ planks: range(0, n).map((i) => 999 - (i % 990)), stretches: range(0, n).map((i) => [Math.min(i % 3, n - 1), n - 1]) }),
  approaches: [{ code: { js: `
function weakestPlanks(planks, stretches) {
  const table = [planks];                               //@ begin
  for (let size = 1; 2 * size <= planks.length; size *= 2) {
    const half = table[table.length - 1], row = [];
    for (let i = 0; i + size < half.length; i++) {
      row.push(half[i + size] < half[i] ? half[i + size] : half[i]);   //@ row
    }
    table.push(row);
  }

  const answers = [];
  for (const [first, last] of stretches) {
    const k = 31 - Math.clz32(last - first + 1);        //@ size
    const left = table[k][first], right = table[k][last - (1 << k) + 1];   //@ pieces
    answers.push(Math.min(left, right));                //@ pieces
  }
  return answers;                                       //@ done
}
` } }],
}
