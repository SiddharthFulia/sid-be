// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['range-queries'],
  call: {
    name: 'harvests',
    takes: {
      pears: { type: 'int[][]', label: 'Kilograms per tree, row by row', min: 0, max: 999, least: 1, upTo: 200, most: 5 },
      plots: { type: 'int[][]', label: 'Plots: top, left, bottom, right', min: 0, max: 199, least: 1, upTo: 20000, most: 4 },
    },
    gives: 'int[]',
    valid({ pears, plots }) {
      const rows = pears.length, cols = pears[0].length
      if (!cols || pears.some((row) => row.length !== cols)) return 'Pears: all rows need the same number of trees, at least one.'
      if (cols > 200) return 'Pears: at most 200 trees in a row.'
      for (const p of plots) {
        if (p.length !== 4) return 'Plots: each one needs four numbers, top, left, bottom and right.'
        if (p[2] >= rows || p[3] >= cols) return `Plots: [${p.join(', ')}] ends outside of the orchard.`
        if (p[0] > p[2] || p[1] > p[3]) return `Plots: [${p.join(', ')}] ends before it begins.`
      }
    },
  },
  examples: [
    { in: { pears: [[3, 1, 4, 2, 5], [2, 6, 0, 3, 1], [5, 2, 7, 1, 4], [1, 3, 2, 8, 2]], plots: [[1, 2, 3, 3], [0, 1, 1, 4], [2, 1, 2, 1]] }, out: [21, 22, 2], why: 'The first plot has rows 1 to 3 and columns 2 and 3: 0 + 3 + 7 + 1 + 2 + 8 = 21. The second one is the upper right part. The last one is a single tree.' },
    { in: { pears: [[10, 20], [30, 40]], plots: [[0, 0, 1, 1], [0, 0, 0, 1], [0, 1, 1, 1]] }, out: [100, 30, 60], why: 'The whole orchard, then its first row, then its second column.' },
    { in: { pears: [[4, 0, 9]], plots: [[0, 1, 0, 2], [0, 1, 0, 1]] }, out: [9, 0], why: 'With one row this is the sum of a stretch of a list. A tree may also have given nothing.' },
  ],
  cases: [
    { name: 'One tree', in: { pears: [[7]], plots: [[0, 0, 0, 0]] } },
    { name: 'Every tree as a plot of its own', in: { pears: [[1, 2, 3], [4, 5, 6]], plots: range(0, 2).flatMap((r) => range(0, 3).map((c) => [r, c, r, c])) } },
    { name: 'Plots at all four corners', in: { pears: [[1, 2, 4], [8, 16, 32], [64, 128, 256]], plots: [[0, 0, 1, 1], [0, 1, 1, 2], [1, 0, 2, 1], [1, 1, 2, 2]] } },
    { name: 'The middle only', in: { pears: [[9, 9, 9, 9], [9, 1, 2, 9], [9, 9, 9, 9]], plots: [[1, 1, 1, 2]] } },
    { name: 'Whole rows and whole columns', in: { pears: [[5, 6, 7], [8, 9, 1], [2, 3, 4]], plots: [[1, 0, 1, 2], [0, 1, 2, 1], [0, 0, 2, 2]] } },
    { name: 'A single column', in: { pears: [[3], [1], [4], [1]], plots: [[1, 0, 2, 0], [0, 0, 3, 0]] } },
    { name: 'No pears at all', in: { pears: [[0, 0], [0, 0]], plots: [[0, 0, 1, 1], [1, 1, 1, 1]] } },
    { name: 'The best trees', in: { pears: [[999, 999], [999, 999]], plots: [[0, 0, 1, 1], [0, 0, 1, 1]] } },
  ],
  large: [100, 200],
  random(r, n) {
    const rows = n ?? r.int(1, 4), cols = n ?? r.int(1, 5)
    const two = (end) => { const a = r.int(0, end - 1); return [a, r.int(a, end - 1)] }
    return {
      pears: r.list(rows, () => r.ints(cols, 0, n ? 999 : 9)),
      plots: r.list(n ? (n < 100 ? n : 100 * n) : r.int(1, 4), () => { const [top, bottom] = two(rows), [left, right] = two(cols); return [top, left, bottom, right] }),
    }
  },
  worst: (n) => ({ pears: range(0, n).map((r) => range(0, n).map((c) => (r * 31 + c * 17) % 1000)), plots: range(0, n < 100 ? n : 100 * n).map((i) => [i % 2, (i >> 1) % 2, n - 1, n - 1]) }),
  approaches: [{ code: { js: `
function harvests(pears, plots) {
  const cols = pears[0].length;
  const totals = [Array(cols + 1).fill(0)];             //@ zeros
  for (const row of pears) {
    const last = totals[totals.length - 1], line = [0];
    let run = 0;
    for (let c = 0; c < cols; c++) {
      run += row[c];                                    //@ run
      line.push(last[c + 1] + run);                     //@ fill
    }
    totals.push(line);
  }

  const answers = [];
  for (const [top, left, bottom, right] of plots) {
    const whole = totals[bottom + 1][right + 1];        //@ whole
    const above = totals[top][right + 1];               //@ above
    const before = totals[bottom + 1][left];            //@ before
    const twice = totals[top][left];                    //@ twice
    answers.push(whole - above - before + twice);       //@ answer
  }
  return answers;
}
` } }],
}
