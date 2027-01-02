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
  hidden: [
    { name: 'One chapter', in: { chapters: [7], discs: 1 }, breaks: 'Code that gives a chapter that is too long a disc of its own.', catches: ['Gives a chapter that is too long a disc of its own'] },
    { name: 'One disc for all', in: { chapters: [3, 6, 2, 4], discs: 1 }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'More discs than chapters', in: { chapters: [4, 6, 5], discs: 100000 }, breaks: 'Code that gives a chapter that is too long a disc of its own.', catches: ['Gives a chapter that is too long a disc of its own'] },
    { name: 'A long chapter at the end', in: { chapters: [1, 2, 1, 2, 30], discs: 2 }, breaks: 'Code that closes a disc as soon as it has reached the average.', catches: ['Closes a disc as soon as it has reached the average', 'Gives a chapter that is too long a disc of its own'] },
    { name: 'A long chapter in the middle', in: { chapters: [3, 3, 20, 3, 3], discs: 4 }, breaks: 'Code that closes a disc as soon as it has reached the average, or that gives a chapter that is too long a disc of its own.', catches: ['Closes a disc as soon as it has reached the average', 'Gives a chapter that is too long a disc of its own'] },
    { name: 'Chapters that get shorter', in: { chapters: [9, 8, 7, 6, 5, 4, 3], discs: 3 }, breaks: 'Code that changes the order to fill the discs evenly.', catches: ['Takes the average for each disc, rounded up', 'Changes the order to fill the discs evenly', 'Closes a disc as soon as it has reached the average'] },
    { name: 'The even cut fits exactly', in: { chapters: [6, 4, 5, 5, 2, 8], discs: 3 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'The longest chapters', in: { chapters: [10000, 10000, 10000], discs: 2 }, breaks: 'Code that takes the average for each disc, rounded up.', catches: ['Takes the average for each disc, rounded up'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Raise the playing time until it is enough” and “Fill a table, one disc more in each row” run out of time here in some languages.', catches: ['raise-the-limit: python', 'table-of-discs', 'Takes the average for each disc, rounded up', 'Closes a disc as soon as it has reached the average'], near: ['raise-the-limit: js'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: '“Raise the playing time until it is enough” and “Fill a table, one disc more in each row” run out of time here in some languages.', catches: ['raise-the-limit: python', 'table-of-discs', 'Takes the average for each disc, rounded up'], near: ['raise-the-limit: js, cpp'] },
  ],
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
