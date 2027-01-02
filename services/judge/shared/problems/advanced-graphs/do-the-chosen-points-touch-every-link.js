// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const name = ([a, b]) => `${a}–${b}`
const count = (k, one) => (k === 1 ? `1 ${one}` : `${k} ${one}s`)
function town(r, corners, streets, bins) {
  return { corners, streets: r.list(streets, () => [r.int(0, corners - 1), r.int(0, corners - 1)]), bins: r.shuffle(upTo(corners)).slice(0, bins) }
}
function manyBins(r, n) {
  const bins = upTo(n).filter((c) => c % 10), free = Math.ceil(n / 10), last = Math.max(1, Math.floor(n / 100))
  return { corners: n, streets: r.list(2 * n, () => [10 * r.int(0, free - 1), n - r.int(1, last)]), bins }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'streetsWithoutBin',
    takes: {
      corners: { type: 'int', label: 'Corners', min: 1, max: 100000, most: 8 },
      streets: { type: 'int[][]', label: 'Streets', min: 0, max: 99999, least: 0, upTo: 200000, most: 11 },
      bins: { type: 'int[]', label: 'Corners with a bin', min: 0, max: 99999, least: 0, upTo: 100000, most: 8 },
    },
    gives: 'int[][]',
    valid({ corners, streets, bins }) {
      if (streets.some((s) => s.length !== 2)) return 'Each street needs two corners, such as [0, 3].'
      const far = streets.flat().find((c) => c >= corners) ?? bins.find((c) => c >= corners)
      if (far !== undefined) return `There is no corner ${far}. With ${count(corners, 'corner')} the last one is ${corners - 1}.`
      if (new Set(bins).size < bins.length) return 'Name each corner with a bin only once.'
    },
  },
  examples: [
    { in: { corners: 7, streets: [[0, 1], [1, 4], [4, 3], [3, 0], [2, 1], [5, 4], [4, 3], [2, 5], [6, 3]], bins: [2, 0, 5] }, out: [[1, 4], [4, 3], [4, 3], [6, 3]], why: 'None of the corners 1, 3, 4 and 6 has a bin. There are two streets between 4 and 3, so this pair is in the answer twice.' },
    { in: { corners: 5, streets: [[3, 1], [1, 0], [4, 3]], bins: [1, 3] }, out: [], why: 'Every street has a bin at one end at least. Corner 2 has no street, so it does not matter that there is no bin.' },
    { in: { corners: 4, streets: [[2, 2], [0, 3], [1, 2], [0, 0]], bins: [0, 1] }, out: [[2, 2]], why: 'The street [2, 2] begins and ends at corner 2, and there is no bin. The street [0, 0] has one.' },
  ],
  hidden: [
    { name: 'No street at all', in: { corners: 1, streets: [], bins: [] }, breaks: 'Code that takes a first street or a first bin for granted.' },
    { name: 'The town has no bins yet', in: { corners: 4, streets: [[1, 3], [3, 0], [0, 2]], bins: [] }, breaks: 'Code that expects a bin somewhere. All three streets are in the answer.', catches: ['Stops at the first street without a bin'] },
    { name: 'Only corner 0 has a bin', in: { corners: 5, streets: [[0, 4], [2, 0], [3, 1], [0, 1]], bins: [0] }, breaks: 'Treating corner 0 as "nothing found". The bin there serves three streets.', catches: ['Takes corner 0 for nothing found', 'Demands a bin at both ends'] },
    { name: 'The bin is always at the second corner', in: { corners: 6, streets: [[0, 3], [1, 4], [2, 3], [5, 4]], bins: [4, 3] }, breaks: 'Looking at the first corner only. Every street is served from its other end.', catches: ['Looks only at the first corner', 'Demands a bin at both ends'] },
    { name: 'Bins far away from the streets', in: { corners: 8, streets: [[0, 1], [2, 7], [1, 2]], bins: [7, 6, 5] }, breaks: 'Mixing up the place in the list with the corner. The list has the places 0, 1 and 2, but it names other corners.', catches: ['Marks the places in the list'] },
    { name: 'Three streets side by side', in: { corners: 4, streets: [[3, 2], [2, 3], [3, 2], [1, 0]], bins: [1] }, breaks: 'Putting the answer into a set. Three streets join 2 and 3, and all three have no bin.', catches: ['Leaves out streets that are not new'] },
    { name: 'Round the block', in: { corners: 5, streets: [[4, 4], [0, 0], [3, 3], [1, 0], [4, 4]], bins: [3] }, breaks: 'Leaving out streets that come back to their corner. They can be without a bin like any other street.', catches: ['Leaves out streets round a block', 'Leaves out streets that are not new'] },
    { name: 'Largest size, many bins', size: 100000, make: (r, n) => manyBins(r, n), want: ({ streets }) => streets.filter(([a, b]) => a % 10 === 0 && b % 10 === 0), breaks: 'Searching the list for each end of a street. There are 90,000 bins and 200,000 streets.', catches: ['search-the-bins', 'Looks only at the first corner'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => town(r, n, 2 * n, Math.floor(0.85 * n)), breaks: 'Mixing up numbers somewhere between 0 and 99,999.', catches: ['search-the-bins: js, python, cpp', 'Marks the places in the list', 'Demands a bin at both ends'], near: ['search-the-bins: java'] },
    { name: 'Largest size, a bin at every corner', size: 100000, make: (r, n) => ({ ...town(r, n, 2 * n, 0), bins: r.shuffle(upTo(n)) }), want: () => [], breaks: 'Searching the list for each end of a street. Each corner is somewhere in it, on average in the middle.', catches: ['search-the-bins: js, python, cpp'], near: ['search-the-bins: java'] },
  ],
  random(r, n) {
    const corners = n ?? r.int(1, 8)
    return town(r, corners, n ? 2 * n : r.int(0, 10), n ? n >> 1 : r.int(0, Math.ceil(corners / 2)))
  },
  worst: (n) => ({ corners: n, streets: upTo(2 * n).map((i) => [i % 2, (i >> 1) % 2]), bins: upTo(Math.max(0, n - 2)).map((c) => c + 2) }),
  approaches: [{ code: { js: `
function streetsWithoutBin(corners, streets, bins) {
  const hasBin = Array(corners).fill(false);
  for (const corner of bins) hasBin[corner] = true;   //@ mark
  const open = [];
  for (const [a, b] of streets) {
    if (!hasBin[a] && !hasBin[b]) {               //@ look
      open.push([a, b]);                          //@ none
    }
  }
  return open;                                    //@ end
}
` } }],
}
