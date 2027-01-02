// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
function deep(n, page) {
  const long = n < 4 ? n : Math.min(480, n >> 1), cells = [1]
  for (let i = 1; i < long; i++) cells.push(1, null)
  if (n === long && n > 1) cells.pop()
  for (let i = long; i < n; i++) cells.push(page(i))
  return cells
}
function sumsOf(cells) {
  const kids = kidsOf(cells), sums = cells.slice()
  cells.forEach((v, i) => { for (const k of kids[i]) if (k !== null) sums[k] = sums[i] + cells[k] })
  return sums
}
const ends = (cells) => { const kids = kidsOf(cells); return cells.map((_, i) => i).filter((i) => cells[i] !== null && kids[i].every((k) => k === null)) }
export default {
  level: 'medium',
  sections: ['backtracking'],
  call: {
    name: 'readingsOfLength',
    takes: {
      root: { type: 'tree', label: 'Pages of the chapters', min: 1, max: 1000, least: 0, upTo: 5000, most: 11 },
      pages: { type: 'int', label: 'Pages you want to read', min: 1, max: 500000 },
    },
    gives: 'int[][]',
  },
  same: 'any order',
  examples: [
    { in: { root: [6, 5, 11, 10, 3, null, 4, null, null, 7, 9, 2], pages: 21 }, out: [[6, 5, 10], [6, 5, 3, 7]], why: '6 + 5 + 10 and 6 + 5 + 3 + 7 are both 21. After 6, 11, 4 you have read 21 pages too, but the story goes on with the 2.' },
    { in: { root: [2, 4, 4, 1, 3, 1], pages: 7 }, out: [[2, 4, 1], [2, 4, 1]], why: 'Two different ways can have the same page numbers. Both count.' },
    { in: { root: [9, 3, 5], pages: 9 }, out: [], why: 'The first chapter alone has 9 pages, but it is no end. The two ways have 12 and 14 pages.' },
  ],
  hidden: [
    { name: 'No chapter', in: { root: [], pages: 5 }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One chapter that fits', in: { root: [5], pages: 5 }, breaks: 'Code that puts the list itself into the answer, not a copy.', catches: ['Puts the list itself into the answer, not a copy'] },
    { name: 'One chapter, too short', in: { root: [5], pages: 6 }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Every way fits', in: { root: [1, 2, 2, 3, 3, 3, 3], pages: 6 }, breaks: 'Code that turns back at an end that fits without crossing it out.', catches: ['Puts the list itself into the answer, not a copy', 'Turns back at an end that fits without crossing it out', 'Stops after the first way that fits'] },
    { name: 'Right number, but no end', in: { root: [3, 4, 4, 2, null, null, 5], pages: 7 }, breaks: 'Code that takes every chapter where the pages are used up.', catches: ['Takes every chapter where the pages are used up'] },
    { name: 'Two ends side by side', in: { root: [4, 6, 9, 2, 2, 1, 1], pages: 12 }, breaks: 'Code that stops after the first way that fits.', catches: ['Puts the list itself into the answer, not a copy', 'Turns back at an end that fits without crossing it out', 'Stops after the first way that fits'] },
    { name: 'Chapters with a single choice', in: { root: [1, null, 2, 3, null, null, 4], pages: 10 }, breaks: 'Code that puts the list itself into the answer, not a copy.', catches: ['Puts the list itself into the answer, not a copy'] },
    { name: 'A fit on the far right only', in: { root: [2, 8, 3, 9, 1, 7, 5], pages: 10 }, breaks: 'Code that takes every chapter where the pages are used up.', catches: ['Puts the list itself into the answer, not a copy', 'Takes every chapter where the pages are used up'] },
    { name: '500 chapters with 1,000 pages', in: { root: [1000, ...Array.from({ length: 997 }, (_, i) => (i % 2 ? null : 1000))], pages: 500000 }, breaks: 'Code that puts the list itself into the answer, not a copy.', catches: ['Puts the list itself into the answer, not a copy'] },
    { name: 'A book with one page', in: { root: [1], pages: 1 }, breaks: 'Code that only looks at chapters that have another one before them.', catches: ['Puts the list itself into the answer, not a copy'] },
    { name: 'Random, size 5,000', size: 5000, make: 'random', breaks: 'Code that does much more than it has to. This is the largest size there is.' },
    { name: 'Hardest, size 5,000', size: 5000, make: 'worst', breaks: 'Code that turns back at an end that fits without crossing it out, or that stops after the first way that fits.', catches: ['Puts the list itself into the answer, not a copy', 'Turns back at an end that fits without crossing it out', 'Takes every chapter where the pages are used up', 'Stops after the first way that fits'] },
  ],
  random(r, n = r.int(0, 11)) {
    const cells = r.tree(n, 1, n > 11 ? 60 : 5), sums = sumsOf(cells)
    return { root: cells, pages: n && r.chance(0.8) ? sums[r.pick(ends(cells))] : r.int(1, 20) }
  },
  worst(n) {
    const cells = deep(n, n > 600 ? (i) => 1 + ((i * 7) % 11) : () => 1), sums = sumsOf(cells)
    return { root: cells, pages: sums[ends(cells).at(-1)] }
  },
  approaches: [{ code: { js: `
function readingsOfLength(root, pages) {
  const found = [], way = [];
  function read(node, rest) {
    if (!node || node.value > rest) return;                                 //@ skip
    way.push(node.value);                                                   //@ write
    rest -= node.value;
    if (!node.left && !node.right && rest === 0) found.push(way.slice());   //@ fits keep
    read(node.left, rest);                                                  //@ down
    read(node.right, rest);                                                 //@ down
    way.pop();                                                              //@ erase
  }
  read(root, pages);                                                        //@ begin
  return found;                                                             //@ done
}
` } }],
}
