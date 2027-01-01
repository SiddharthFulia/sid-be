// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const discs = (n) => (n === 1 ? '1 disc' : `${n} discs`)
const fill = (chapters, limit) => {
  let disc = 0, used = 0
  return chapters.map((x) => { if (used + x > limit) { disc++; used = 0 } used += x; return disc })
}
export default {
  level: 'medium',
  sections: ['dp-grids'],
  call: {
    name: 'playingTime',
    takes: {
      chapters: { type: 'int[]', label: 'Chapters in seconds', min: 1, max: 10000, least: 1, upTo: 100000, most: 8 },
      discs: { type: 'int', label: 'Discs', min: 1, max: 100000, most: 8 },
    },
    gives: 'int',
  },
  examples: [
    { in: { chapters: [4, 1, 8, 7, 3, 2], discs: 3 }, out: 12, why: '4 and 1 on the first disc, 8 alone on the second, 7, 3 and 2 on the third. They play 5, 8 and 12 seconds. With 11 seconds a fourth disc would be needed.' },
    { in: { chapters: [5, 5, 5, 5, 5], discs: 2 }, out: 15, why: 'Half of 25 would be 12.5, but a chapter cannot be cut. One disc has to take three of them.' },
    { in: { chapters: [2, 9, 3], discs: 3 }, out: 9, why: 'There is a disc for each chapter. The longest chapter has to fit as a whole.' },
  ],
  cases: [
    { name: 'One chapter', in: { chapters: [7], discs: 1 } },
    { name: 'One disc for all', in: { chapters: [3, 6, 2, 4], discs: 1 } },
    { name: 'More discs than chapters', in: { chapters: [4, 6, 5], discs: 100000 } },
    { name: 'A long chapter at the end', in: { chapters: [1, 2, 1, 2, 30], discs: 2 } },
    { name: 'A long chapter in the middle', in: { chapters: [3, 3, 20, 3, 3], discs: 4 } },
    { name: 'Chapters that get shorter', in: { chapters: [9, 8, 7, 6, 5, 4, 3], discs: 3 } },
    { name: 'The even cut fits exactly', in: { chapters: [6, 4, 5, 5, 2, 8], discs: 3 } },
    { name: 'The longest chapters', in: { chapters: [10000, 10000, 10000], discs: 2 } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (!n) return { chapters: r.ints(r.int(1, 7), 1, 9), discs: r.int(1, 4) }
    return { chapters: r.ints(n, 1, 10000), discs: Math.floor(n / 20) }
  },
  worst: (n) => ({ chapters: Array(n).fill(10000), discs: Math.max(1, Math.floor(n * 0.4)) }),
  approaches: [{ code: { js: `
function playingTime(chapters, discs) {
  let longest = 0, total = 0;
  for (const length of chapters) {
    if (length > longest) longest = length;
    total += length;
  }
  let lo = longest - 1, hi = total;           //@ begin
  while (hi - lo > 1) {
    const middle = Math.floor((lo + hi) / 2);
    if (discsNeeded(chapters, middle) <= discs) hi = middle;   //@ enough
    else lo = middle;                         //@ short
  }
  return hi;                                  //@ done
}

function discsNeeded(chapters, limit) {
  let needed = 1, used = 0;
  for (const length of chapters) {
    if (used + length > limit) {
      needed++;
      used = 0;
    }
    used += length;
  }
  return needed;
}
` } }],
}
