// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['stacks-and-queues', 'dp-grids'],
  call: {
    name: 'largestPanel',
    takes: { roof: { type: 'string[]', label: 'Rows of the roof', least: 1, upTo: 200, most: 6 } },
    gives: 'int',
    valid({ roof }) {
      if (!roof[0].length || roof.some((row) => row.length !== roof[0].length)) return 'Roof: all rows need the same number of tiles, at least one.'
      if (roof[0].length > 200) return 'Roof: at most 200 tiles in a row.'
      if (roof.some((row) => /[^01]/.test(row))) return 'Roof: use 1 for a free tile and 0 for all others.'
    },
  },
  examples: [
    { in: { roof: ['101101', '111110', '011111', '110111'] }, out: 8, why: 'Rows 1 and 2 are free from column 1 to column 4. That makes 2 · 4 = 8 tiles. The panel over rows 1 to 3 and columns 3 and 4 has only 6.' },
    { in: { roof: ['0110', '0110', '0110', '1001'] }, out: 6, why: 'The panel is narrow and high: three rows and two columns.' },
    { in: { roof: ['00', '00'] }, out: 0, why: 'There is no free tile, so no panel fits.' },
  ],
  cases: [
    { name: 'One free tile', in: { roof: ['1'] } },
    { name: 'All tiles free', in: { roof: ['1111', '1111', '1111'] } },
    { name: 'A single row', in: { roof: ['110111'] } },
    { name: 'A single column', in: { roof: ['1', '1', '0', '1'] } },
    { name: 'A hole in the middle', in: { roof: ['11111', '11011', '11111'] } },
    { name: 'Steps up to the right', in: { roof: ['0001', '0011', '0111', '1111'] } },
    { name: 'Steps down to the right', in: { roof: ['1000', '1100', '1110', '1111'] } },
    { name: 'A valley between two towers', in: { roof: ['10001', '10001', '11011', '11111'] } },
    { name: 'Only corners touch', in: { roof: ['1010', '0101', '1010'] } },
    { name: 'The last row does not count', in: { roof: ['01110', '01110', '10001'] } },
  ],
  large: [50, 200],
  random(r, n) {
    const rows = n ?? r.int(2, 5), cols = n ?? r.int(2, 6), full = r.pick(n ? [0.8, 0.95, 0.995] : [0.6, 0.75, 0.85])
    return { roof: r.list(rows, () => r.list(cols, () => (r.chance(full) ? '1' : '0')).join('')) }
  },
  worst: (n) => ({ roof: range(0, n).map(() => '1'.repeat(n)) }),
  approaches: [{ code: { js: `
function largestPanel(roof) {
  const cols = roof[0].length;
  const heights = Array(cols).fill(0);
  let best = 0;
  for (const row of roof) {
    for (let c = 0; c < cols; c++) {
      if (row[c] === "1") heights[c]++;                 //@ grow
      else heights[c] = 0;                              //@ fall
    }
    const stack = [];                                   // [start, height], heights rise
    for (let c = 0; c <= cols; c++) {
      const height = c < cols ? heights[c] : 0;         //@ none
      let start = c;
      while (stack.length > 0 && stack[stack.length - 1][1] >= height) {
        const [from, high] = stack.pop();               //@ close
        best = Math.max(best, high * (c - from));       //@ close
        start = from;
      }
      if (height > 0) stack.push([start, height]);      //@ open
    }
  }
  return best;                                          //@ done
}
` } }],
}
