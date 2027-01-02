// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
function notes(cells, names) {
  const kids = kidsOf(cells), name = [], across = [], open = []
  let k = 0, i = 0
  cells.forEach((v, j) => { if (v !== null) name[j] = names[k++] })
  while (i !== null || open.length) {
    while (i !== null) { open.push(i); i = kids[i][0] }
    const top = open.pop()
    across.push(name[top])
    i = kids[top][1]
  }
  return { rows: names.slice(0, k), across }
}
function hung(rows, across) {
  const place = new Map(across.map((v, i) => [v, i])), kids = [], start = [0], end = [across.length]
  let k = 0
  for (const [i, v] of rows.entries()) {
    while (k < start.length && start[k] === end[k]) k++
    const at = place.get(v)
    if (k === start.length || at < start[k] || at >= end[k]) return null
    if (k) kids[(k - 1) >> 1][(k - 1) % 2] = i
    kids.push([null, null])
    start.push(start[k], at + 1)
    end.push(at, end[k])
    k++
  }
  return kids
}
const line = (n, side) => { const out = [0]; for (let i = 1; i < n; i++) out.push(...(side(i) ? [null, 0] : i < n - 1 ? [0, null] : [0])); return out }
export default {
  level: 'hard',
  sections: ['hashing', 'stacks-and-queues'],
  call: {
    name: 'hangUp',
    takes: {
      rows: { type: 'int[]', label: 'Plates row by row', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 8 },
      across: { type: 'int[]', label: 'Plates from left to right', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'tree',
    valid({ rows, across }) {
      if (rows.length !== across.length) return 'Both notes need the same number of plates.'
      const there = new Set(rows)
      if (there.size < rows.length || new Set(across).size < rows.length) return 'Each plate has a number of its own, so none comes twice in a note.'
      if (across.some((x) => !there.has(x))) return 'Both notes have to name the same plates.'
      return hung(rows, across) ? undefined : 'No chime gives these two notes.'
    },
  },
  examples: [
    { in: { rows: [8, 3, 11, 5, 2, 6], across: [3, 5, 8, 2, 6, 11] }, out: [8, 3, 11, null, 5, 2, null, null, null, null, 6], why: '8 is at the top. 3 and 5 hang farther left, 2, 6 and 11 farther right. The second row is 3 and 11, the third 5 and 2, and 6 hangs at the bottom.' },
    { in: { rows: [4, 9], across: [9, 4] }, out: [4, 9], why: 'The 9 hangs below the 4 and farther left.' },
    { in: { rows: [1, 2, 3], across: [1, 3, 2] }, out: [1, null, 2, 3], why: 'Nothing is farther left than 1. So 2 hangs on its right, and 3 hangs between them, on the left of 2.' },
  ],
  hidden: [
    { name: 'A single plate', in: { rows: [0], across: [0] }, breaks: 'Code that expects something on the left or right of the first plate.' },
    { name: 'Three to the right', in: { rows: [7, 5, 6], across: [7, 5, 6] }, breaks: 'Giving every plate one on the left first. Here the left side is empty every time.', catches: ['Always hangs two plates', 'Gives a plate to an empty stretch'] },
    { name: 'Smaller numbers on the right', in: { rows: [2, 9, 1], across: [9, 2, 1] }, breaks: 'Comparing the numbers. 9 hangs on the left of 2, and 1 on the right.', catches: ['Hangs smaller numbers on the left'] },
    { name: 'One side longer than the other', in: { rows: [10, 20, 30, 40, 50], across: [40, 20, 50, 10, 30] }, breaks: 'Taking the plates after the first one as its whole left side. Behind 10 and 20 comes 30, and that hangs on the right.', catches: ['Reads the rows as branch after branch'] },
    { name: 'A gap in the middle of a row', in: { rows: [1, 4, 6, 3, 8, 5], across: [3, 4, 1, 6, 8, 5] }, breaks: 'Filling each row without a gap. 4 has nothing on its right and 6 nothing on its left.', catches: ['Always hangs two plates', 'Gives a plate to an empty stretch'] },
    { name: 'Full rows', in: { rows: [13, 2, 7, 12, 1, 9, 4], across: [12, 2, 1, 13, 9, 7, 4] }, breaks: 'Reading the first note as if the left side were finished before the right one begins.', catches: ['Reads the rows as branch after branch', 'Hangs smaller numbers on the left'] },
    { name: 'Smallest and largest number', in: { rows: [500000000, 1000000000, 0], across: [1000000000, 500000000, 0] }, breaks: 'Taking the numbers for places in an array, or for an order. The largest one hangs farthest left.', catches: ['Hangs smaller numbers on the left'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Searching the place of every plate anew in `across`. That alone is billions of steps.', catches: ['Reads the rows as branch after branch', 'Gives a plate to an empty stretch'] },
    { name: 'Largest size, every row full', size: 100000, make: (r, n) => notes(range(0, n), r.shuffle(range(0, n))), breaks: 'Small mistakes with the borders of a stretch. The last rows come from tens of thousands of short ones.', catches: ['Hangs smaller numbers on the left'] },
    { name: 'Largest size, one plate in each row', size: 100000, make: (r, n) => notes(line(n, () => r.chance(0.5)), r.shuffle(range(0, n))), breaks: 'Going through all plates that are left again at each plate. It is 100,000 rows deep, which is too much for a recursion as well.', catches: ['two-heaps', 'Always hangs two plates'] },
    { name: 'Largest size, always to the left', size: 100000, make: (r, n) => notes(line(n, () => false), r.shuffle(range(0, n))), breaks: 'Copying the left side of every plate into a new list. The first one has 99,999 entries, the next one 99,998.', catches: ['two-heaps', 'Hangs smaller numbers on the left'] },
  ],
  random(r, n = r.int(1, 8)) {
    return notes(r.tree(n, 1, 1), n > 8 ? r.shuffle(range(0, n)) : r.shuffle(range(0, 20)).slice(0, n))
  },
  worst: (n) => notes(line(n, (i) => i % 2), range(0, n)),
  approaches: [{ code: { js: `
function hangUp(rows, across) {
  const place = new Map(across.map((number, i) => [number, i])); //@ note
  // stretches 2i + 1 and 2i + 2 lie to the left and right of plate i
  const start = [0], end = [across.length], plates = [];     //@ open
  let k = 0;
  for (const number of rows) {
    while (start[k] === end[k]) k++;                         //@ skip
    const plate = new TreeNode(number), at = place.get(number); //@ take
    if (k % 2 === 1) {
      plates[(k - 1) >> 1].left = plate;                     //@ left
    } else if (k > 0) {
      plates[(k - 1) >> 1].right = plate;                    //@ right
    }
    plates.push(plate);
    start.push(start[k], at + 1);                            //@ cut
    end.push(at, end[k]);                                    //@ cut
    k++;
  }
  return plates[0];                                          //@ end
}
` } }],
}
