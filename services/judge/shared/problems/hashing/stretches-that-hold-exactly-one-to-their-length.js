// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const bothSides = (n) => [...range(1, n + 1).filter((x) => x > 1 && x % 2).reverse(), 1, ...range(1, n + 1).filter((x) => x % 2 === 0)]
export default {
  level: 'very hard',
  sections: ['arrays'],
  call: {
    name: 'completeBooklets',
    takes: { pages: { type: 'int[]', label: 'Page numbers', min: 1, max: 200000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
    valid: ({ pages }) => (pages.some((page) => page > pages.length) ? `With ${pages.length} pages in the row no number can be larger than ${pages.length}.` : undefined),
  },
  examples: [
    { in: { pages: [3, 4, 2, 1, 5, 4, 5] }, out: 4, why: 'The stretches are the single 1, then 2 1, then 3 4 2 1, and with the page behind it 3 4 2 1 5. The pages 4 2 1 are not complete, the 3 is missing.' },
    { in: { pages: [1, 6, 5, 1, 2, 6] }, out: 3, why: 'Each 1 alone, and the pair 1 2. All six pages add up to 21, just as 1 to 6 do, but 1 and 6 come twice.' },
  ],
  hidden: [
    { name: 'One page', in: { pages: [1] }, breaks: 'Counting a single 1 from the left and from the right. It is one booklet, not two.', catches: ['Counts a single 1 from both sides'] },
    { name: 'No page 1', in: { pages: [3, 2, 3, 2] }, breaks: 'Code that waits for a 1 somewhere. There is none, so the answer is 0.' },
    { name: 'Only ones', in: { pages: [1, 1, 1, 1] }, breaks: 'Joining several ones. Each is a booklet of its own, and that makes 4.', catches: ['Counts a single 1 from both sides'] },
    { name: 'Largest page in front', in: { pages: [3, 2, 1] }, breaks: 'Looking only to the right of the 1. Here all larger pages lie to the left.', catches: ['Looks only to the right of the 1', 'Takes only pages in rising order'] },
    { name: 'A number too large on the left', in: { pages: [4, 1, 3, 2] }, breaks: 'Asking only whether a number repeats. 4, 1 and 3 are three different numbers, but not 1 to 3.', catches: ['Checks only that nothing repeats'] },
    { name: 'The right sum', in: { pages: [3, 3, 3, 1, 5] }, breaks: 'Checking a stretch by its sum. 3 + 3 + 3 + 1 + 5 is 15, as much as 1 to 5.', catches: ['Trusts the sum alone'] },
    { name: 'The right sum with a 7', in: { pages: [2, 3, 7, 2, 1, 6, 7] }, breaks: 'Checking by the sum once more. The first six pages add up to 21 like 1 to 6, but the 2 comes twice and there is a 7. All seven have the sum 28 of 1 to 7.', catches: ['Trusts the sum alone'] },
    { name: 'The next booklet right behind', in: { pages: [3, 1, 2, 1, 2] }, breaks: 'Keeping the largest number beyond the next 1. The second 1 2 then seems to need three pages.', catches: ['Keeps the largest page beyond the next 1'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Walking from each start until a number repeats. The booklets here have up to 5,000 pages.', catches: ['every-start', 'Looks only to the right of the 1'] },
    { name: 'Largest size, only ones', size: 200000, make: (r, n) => ({ pages: Array(n).fill(1) }), want: ({ pages }) => pages.length, breaks: 'Beginning anew at each 1 with a walk of its own over the row. There are 200,000 of them.', catches: ['Counts a single 1 from both sides'] },
    { name: 'Largest size, falling', size: 200000, make: (r, n) => ({ pages: range(0, n).map((i) => n - i) }), want: ({ pages }) => pages.length, breaks: 'Any way that looks at pairs of start and end. Nothing repeats in the whole row, so no walk ends early.', catches: ['every-start', 'Looks only to the right of the 1'] },
    { name: 'Largest size, growing on both sides', size: 200000, make: (r, n) => ({ pages: bothSides(n) }), want: ({ pages }) => pages.length, breaks: 'Following only one side. The next larger page lies in front and behind in turns.', catches: ['every-start', 'Looks only to the right of the 1', 'Takes only pages in rising order'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 8), pages = []
    while (pages.length < size) { const booklet = range(1, r.int(1, n ? Math.max(1, Math.floor(n / 40)) : 5) + 1); pages.push(...(r.chance(0.3) ? booklet : r.shuffle(booklet))) }
    pages.length = size
    if (!n && r.chance(0.5)) pages[r.int(0, size - 1)] = r.int(1, size)
    return { pages: pages.map((page) => Math.min(page, size)) }
  },
  worst: (n) => ({ pages: range(0, n).map((i) => n - i) }),
  approaches: [{ code: { js: `
function oneWay(pages) {
  const last = new Array(pages.length + 1).fill(-1), sums = [0];   //@ begin
  let start = 0, largest = 0, found = 0;           //@ begin
  for (let r = 0; r < pages.length; r++) {
    const page = pages[r];
    start = Math.max(start, last[page] + 1);       //@ look
    last[page] = r;                                //@ look
    sums.push(sums[r] + page);                     //@ look
    largest = page === 1 ? 1 : Math.max(largest, page);    //@ look
    const left = r - largest + 1;                  //@ look
    if (largest === 1 || left < start) continue;   //@ look
    if (sums[r + 1] - sums[left] === largest * (largest + 1) / 2) {
      found++;                                     //@ found
    }
  }
  return found;
}

function completeBooklets(pages) {
  let booklets = pages.filter((page) => page === 1).length;        //@ ones
  booklets += oneWay(pages);
  booklets += oneWay([...pages].reverse());        //@ turn
  return booklets;                                 //@ end
}
` } }],
}
