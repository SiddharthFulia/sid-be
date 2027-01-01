// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['binary-search'],
  call: {
    name: 'fullestRow',
    takes: { plan: { type: 'string[]', label: 'Rows of seats', least: 1, upTo: 1000, most: 7 } },
    gives: 'int',
    valid({ plan }) {
      if (!plan[0].length || plan.some((row) => row.length !== plan[0].length)) return 'Seats: all rows need the same number of seats, at least one.'
      if (plan[0].length > 1000) return 'Seats: at most 1,000 seats in a row.'
      if (plan.some((row) => /[^01]/.test(row))) return 'Seats: use 0 for a free seat and 1 for a taken one.'
      if (plan.some((row) => row.includes('10'))) return 'Seats: in each row all free seats (0) have to come before the taken ones (1).'
    },
  },
  examples: [
    { in: { plan: ['000011', '001111', '000001', '001111', '000111'] }, out: 1, why: 'Rows 1 and 3 both have four guests, more than all others. Row 1 is nearer to the stage.' },
    { in: { plan: ['0001', '0000', '0111'] }, out: 2, why: 'The last row has three guests, the first one only one.' },
    { in: { plan: ['000', '000'] }, out: -1, why: 'Nobody has come, so there is no fullest row.' },
  ],
  cases: [
    { name: 'One taken seat', in: { plan: ['1'] } },
    { name: 'One free seat', in: { plan: ['0'] } },
    { name: 'Everything taken', in: { plan: ['111', '111', '111'] } },
    { name: 'Nobody in four rows', in: { plan: ['00', '00', '00', '00'] } },
    { name: 'A single guest in the last row', in: { plan: ['0000', '0000', '0001'] } },
    { name: 'One more guest in each row', in: { plan: ['0001', '0011', '0111', '1111'] } },
    { name: 'One guest less in each row', in: { plan: ['1111', '0111', '0011', '0001'] } },
    { name: 'All rows equally full', in: { plan: ['00011', '00011', '00011'] } },
    { name: 'A single column', in: { plan: ['0', '1', '0', '1'] } },
    { name: 'Full only at the end', in: { plan: ['00001', '00000', '00111', '00011', '11111'] } },
  ],
  large: [100, 1000],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 6), most = r.pick([cols, Math.ceil(cols / 2), n ? cols : 0])
    return { plan: r.list(rows, () => { const k = r.int(0, most); return '0'.repeat(cols - k) + '1'.repeat(k) }) }
  },
  worst: (n) => ({ plan: range(0, n).map((r) => '0'.repeat(n - 1 - r) + '1'.repeat(r + 1)) }),
  approaches: [{ code: { js: `
function fullestRow(plan) {
  let r = 0, c = plan[0].length - 1;                    //@ begin
  let best = -1;
  while (r < plan.length && c >= 0) {
    if (plan[r][c] === "1") {
      best = r;                                         //@ taken
      c--;                                              //@ left
    } else {
      r++;                                              //@ down
    }
  }
  return best;                                          //@ done
}
` } }],
}
