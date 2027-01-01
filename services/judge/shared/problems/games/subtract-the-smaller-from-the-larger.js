// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = (a, b) => (b ? `${a} × ${b}` : 'nothing')
const GOLD = (1 + Math.sqrt(5)) / 2
export default {
  level: 'medium',
  call: {
    name: 'canRosaWin',
    takes: {
      length: { type: 'int', label: 'Length of the sheet', min: 1, max: 1000000000, most: 12 },
      width: { type: 'int', label: 'Width of the sheet', min: 1, max: 1000000000, most: 12 },
    },
    gives: 'bool',
    valid: ({ length, width }) => (length >= width ? undefined : 'The length is the long side, so it cannot be smaller than the width.'),
  },
  examples: [
    { in: { length: 7, width: 5 }, out: false, why: 'Rosa can only cut one square of 5. A sheet of 5 × 2 is left. Emil cuts one square of 2, Rosa has to cut the next one, and 2 × 1 is left for him. He cuts both squares and wins.' },
    { in: { length: 12, width: 7 }, out: true, why: 'Rosa cuts one square, and 7 × 5 is left for Emil. We know from the first example that this is lost for the one whose turn it is.' },
    { in: { length: 6, width: 3 }, out: true, why: 'Two squares of 3 fit exactly. Rosa cuts both at once, and nothing is left.' },
    { in: { length: 4, width: 4 }, out: true, why: 'The sheet is a square itself, so Rosa takes all of it.' },
  ],
  cases: [
    { name: 'One tiny square', in: { length: 1, width: 1 } },
    { name: 'A narrow strip', in: { length: 11, width: 1 } },
    { name: 'One forced cut, then a choice', in: { length: 9, width: 7 } },
    { name: 'Forced cuts up to the end', in: { length: 8, width: 5 } },
    { name: 'One more forced cut', in: { length: 13, width: 8 } },
    { name: 'Both sides can be divided by 6', in: { length: 72, width: 42 } },
    { name: 'Just below the border', in: { length: 377, width: 233 } },
    { name: 'Just above the border', in: { length: 610, width: 377 } },
    { name: 'Too close below for decimals', in: { length: 433494437, width: 267914296 } },
    { name: 'Too close above for decimals', in: { length: 701408733, width: 433494437 } },
  ],
  large: [1000000, 1000000000],
  random(r, size) {
    const length = size ? r.int(Math.floor(size / 2), size) : r.int(1, 12)
    if (!size || r.chance(0.3)) return { length, width: r.int(1, length) }
    return { length, width: Math.max(1, Math.round(length / GOLD) + r.int(-3, 3)) }
  },
  worst: (n) => ({ length: n, width: Math.max(1, Math.round(n / GOLD)) }),
  approaches: [{ code: { js: `
function canRosaWin(length, width) {
  if (length === width) return true;                   //@ square
  const a = BigInt(length), b = BigInt(width);
  return a * (a - b) > b * b;                          //@ compare
}
` } }],
}
