// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const tableOf = (gear, widest) => {
  const table = [Array(widest + 1).fill(0)]
  for (const [kilos, worth] of gear) table.push(table.at(-1).map((old, w) => (w < kilos ? old : Math.max(old, table.at(-1)[w - kilos] + worth))))
  return table
}
const plan = (gear, widest, limit) => ({ gear, table: tableOf(gear, widest), limit })
export default {
  level: 'easy',
  call: {
    name: 'packedGear',
    takes: {
      gear: { type: 'int[][]', label: 'Things [kilos, worth]', min: 1, max: 1000, least: 1, upTo: 100, most: 4, width: 2 },
      table: { type: 'int[][]', label: 'Finished table', min: 0, max: 100000, least: 2, upTo: 101, most: 5 },
      limit: { type: 'int', label: 'Limit of the case', min: 0, max: 1000, most: 7 },
    },
    gives: 'int[]',
    valid: ({ gear, table, limit }) => (JSON.stringify(table) !== JSON.stringify(tableOf(gear, (table[0]?.length ?? 1) - 1)) ? 'Table: this is not the finished table for these things.' : limit >= table[0].length ? `Limit: the table goes up to ${table[0].length - 1} kilos.` : undefined),
  },
  examples: [
    { in: plan([[4, 11], [3, 9], [2, 5], [1, 2]], 7, 5), out: [1, 2], why: 'Things 1 and 2 weigh 3 + 2 = 5 kilos and are worth 9 + 5 = 14, just what the table says for all four things and 5 kilos.' },
    { in: plan([[5, 6], [3, 4], [3, 5]], 6, 6), out: [1, 2], why: 'Both together are worth 9. Thing 0 would leave only 1 kilo free, and nothing is that light.' },
    { in: plan([[4, 7], [2, 3]], 5, 1), out: [], why: 'The table goes up to 5 kilos, but today only 1 is allowed. For that it says 0, so the case stays empty.' },
  ],
  same: (got, want, { gear, table, limit }) => Array.isArray(got) && new Set(got).size === got.length && got.every((i) => Number.isInteger(i) && i >= 0 && i < gear.length)
    && got.reduce((sum, i) => sum + gear[i][0], 0) <= limit && got.reduce((sum, i) => sum + gear[i][1], 0) === table.at(-1)[limit],
  hidden: [
    { name: 'No kilo allowed', in: plan([[1, 5], [2, 8]], 4, 0), breaks: 'Code that begins in the last column, whatever the limit is.', catches: ['Begins in the last column, whatever the limit is'] },
    { name: 'Everything fits', in: plan([[1, 3], [2, 6], [3, 4]], 7, 6), breaks: 'Code that takes the number of the row for the position of the thing.', catches: ['Takes the number of the row for the position of the thing'] },
    { name: 'One thing that just fits', in: plan([[4, 9]], 6, 4), breaks: 'Code that takes the number of the row for the position of the thing.', catches: ['Takes the number of the row for the position of the thing'] },
    { name: 'Heavier than the table is wide', in: plan([[9, 90], [2, 3]], 5, 5), breaks: 'Code that takes the number of the row for the position of the thing.', catches: ['Takes the number of the row for the position of the thing'] },
    { name: 'Only the first thing', in: plan([[5, 20], [3, 7], [2, 6]], 7, 5), breaks: 'Code that begins in the last column, whatever the limit is.', catches: ['Begins in the last column, whatever the limit is', 'Takes the number of the row for the position of the thing'] },
    { name: 'Only the last thing', in: plan([[3, 2], [2, 4], [4, 5]], 7, 4), breaks: 'Code that stays in the same column after a thing was found.', catches: ['Begins in the last column, whatever the limit is', 'Stays in the same column after a thing was found', 'Takes the number of the row for the position of the thing', 'Goes through the list and packs whatever still fits'] },
    { name: 'The right worth, but too heavy', in: plan([[5, 9], [2, 5], [1, 4]], 6, 3), breaks: 'Code that begins in the last column, whatever the limit is.', catches: ['Begins in the last column, whatever the limit is', 'Takes the number of the row for the position of the thing'] },
    { name: 'Two equal things, room for one', in: plan([[2, 5], [2, 5]], 4, 3), breaks: 'Code that begins in the last column, whatever the limit is.', catches: ['Begins in the last column, whatever the limit is'] },
    { name: 'A small case from a large table', in: plan([[6, 30], [1, 2], [2, 3], [3, 8]], 7, 3), breaks: 'Code that goes through the list and packs whatever still fits.', catches: ['Begins in the last column, whatever the limit is', 'Stays in the same column after a thing was found', 'Takes the number of the row for the position of the thing', 'Goes through the list and packs whatever still fits'] },
    { name: 'A kilo stays free', in: plan([[3, 10], [3, 8], [5, 12]], 7, 7), breaks: 'Code that takes the number of the row for the position of the thing.', catches: ['Takes the number of the row for the position of the thing'] },
    { name: 'A hundred things, all in the bag', in: { gear: Array(100).fill([1, 1000]), table: tableOf(Array(100).fill([1, 1000]), 100), limit: 100 }, breaks: 'Code that stops one row too early and leaves out the first thing. Here every single one is in the bag.', catches: ['Takes the number of the row for the position of the thing'] },
    { name: 'Random, size 100', size: 100, make: 'random', breaks: 'Ways that are right but too slow. “Try selections until the worth is right” runs out of time here.', catches: ['search-for-the-worth', 'Begins in the last column, whatever the limit is', 'Stays in the same column after a thing was found', 'Takes the number of the row for the position of the thing', 'Goes through the list and packs whatever still fits'] },
    { name: 'Hardest, size 100', size: 100, make: 'worst', breaks: 'Code that stays in the same column after a thing was found, or that goes through the list and packs whatever still fits.', catches: ['Stays in the same column after a thing was found', 'Takes the number of the row for the position of the thing', 'Goes through the list and packs whatever still fits'] },
  ],
  random: (r, n) => {
    const gear = r.list(n ?? r.int(1, 4), () => (n ? [r.int(1, 40), r.int(1, 1000)] : [r.int(1, 5), r.int(1, 9)])), widest = n ? n * 10 : r.int(4, 7)
    return plan(gear, widest, r.int(n ? Math.ceil(widest * 0.8) : 1, widest))
  },
  worst: (n) => plan(upTo(n).map((i) => [2 * (9 + (i % 7)), 18 + 2 * (i % 7) + (i === n - 1 ? 1 : 0)]), n > 100 ? 20 : n * 10, n > 100 ? 20 : n * 10),
  approaches: [{ code: { js: `
function packedGear(gear, table, limit) {
  const packed = [];
  let w = limit;                                     //@ start
  for (let i = gear.length; i > 0; i--) {
    if (table[i][w] !== table[i - 1][w]) {           //@ compare
      packed.push(i - 1);                            //@ take
      w -= gear[i - 1][0];                           //@ take
    }
  }
  return packed;                                     //@ end
}
` } }],
}
