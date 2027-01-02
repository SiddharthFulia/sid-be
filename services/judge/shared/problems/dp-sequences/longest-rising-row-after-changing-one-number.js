// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['offline-methods', 'range-queries'],
  call: {
    name: 'longestAfterEach',
    takes: {
      heights: { type: 'int[]', label: 'Heights of the trees', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 7 },
      ideas: { type: 'int[][]', label: 'Ideas: place, new height', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 3 },
    },
    gives: 'int[]',
    valid({ heights, ideas }) {
      if (ideas.some((idea) => idea.length !== 2)) return 'Each idea has two numbers: a place and a height.'
      if (ideas.some(([p]) => p >= heights.length)) return `An idea names a place that is not there. The last one is ${heights.length - 1}.`
      if (ideas.some(([, x]) => x < 1)) return 'A tree is at least 1 tall.'
      return undefined
    },
  },
  examples: [
    { in: { heights: [3, 1, 5, 4, 8, 6, 9], ideas: [[1, 4], [6, 2], [4, 7]] }, out: [5, 3, 4], why: 'Now 3, 5, 8, 9 get lanterns. With a 4 at place 1 it is 3, 4, 5, 8, 9. Without the 9 only three are left. With a 7 instead of the 8 there are still four.' },
    { in: { heights: [4, 8, 6], ideas: [[0, 9], [2, 10], [1, 5]] }, out: [1, 3, 3], why: '9, 8, 6 only falls, so one lantern. 4, 8, 10 and 4, 5, 6 both rise all the way.' },
    { in: { heights: [2, 2, 7, 5], ideas: [[0, 1], [2, 2]] }, out: [3, 2], why: '1, 2, 7 works, but 2, 2 does not, because the second lantern would hang at the same height.' },
  ],
  hidden: [
    { name: 'A single tree', in: { heights: [1000000000], ideas: [[0, 1]] }, breaks: 'Counting the old tree as one in front of the new one or behind it. It is gone, and the new tree stands alone.' },
    { name: 'Ideas that would fit together', in: { heights: [10, 20, 15, 5, 40], ideas: [[3, 30], [0, 12], [2, 25]] }, breaks: 'Keeping the changes. All three together would allow five lanterns, but each alone allows 4, 3 and 4.', catches: ['Keeps the changes'] },
    { name: 'A tree that others can replace', in: { heights: [10, 20, 30, 25, 40], ideas: [[2, 5], [3, 1]] }, breaks: 'Taking off a lantern whenever the old tree stood in a longest row. If the 30 goes, the 25 takes its part.', catches: ['Takes one off for every useful tree'] },
    { name: 'A tree that nobody can replace', in: { heights: [10, 20, 30, 25, 40], ideas: [[1, 50], [4, 3], [0, 60]] }, breaks: 'Believing that the old number of lanterns can always be kept. Without the 20 only three rise.', catches: ['Never takes one off'] },
    { name: 'A tall tree that leads nowhere', in: { heights: [5, 50, 12, 20, 33], ideas: [[2, 1], [1, 3]] }, breaks: 'Counting the 50 as a stand-in for the 12. Both can be the second in a row, but behind the 50 nothing follows.', catches: ['Counts trees that lead nowhere'] },
    { name: 'Better without the new tree', in: { heights: [6, 7, 8, 9], ideas: [[0, 20], [3, 2], [1, 8]] }, breaks: 'Insisting on a lantern for the new tree. The 20 would stand alone, and 7, 8, 9 are better.', catches: ['Always uses the new tree'] },
    { name: 'The same height next to it', in: { heights: [4, 7, 7, 9], ideas: [[1, 4], [2, 9], [0, 7]] }, breaks: 'Letting two lanterns hang at the same height. The new tree has equal ones in front, behind or on both sides.', catches: ['Allows equal heights'] },
    { name: 'The same tree again', in: { heights: [3, 8, 5], ideas: [[1, 8], [0, 3]] }, breaks: 'Taking a lantern off because the old tree goes, and forgetting that an equal one comes.' },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Measuring the avenue again for each idea. Already a thousand ideas would take seconds.', catches: ['measure-again', 'Always uses the new tree'] },
    { name: 'Largest size, long rows', size: 100000, make: 'worst', breaks: 'A list of the trees in front that is searched one by one. The rows here have tens of thousands of trees.', catches: ['measure-again', 'Takes one off for every useful tree', 'Never takes one off'] },
    { name: 'Largest size, every tree is needed', size: 100000, make: (r, n) => ({ heights: range(0, n).map((i) => 10 * i + 5), ideas: Array.from({ length: n }, (_, j) => [r.int(0, n - 1), j % 2 ? r.int(1, 10 * n) : 1000000000]) }), want: ({ heights, ideas }) => ideas.map(([p, x]) => heights.length - (x > (p ? heights[p - 1] : 0) && x < (heights[p + 1] ?? 1000000001) ? 0 : 1)), breaks: 'Going back from the end of the row for each idea. The only longest row has 100,000 trees.', catches: ['measure-again', 'Never takes one off'] },
    { name: 'Largest size, all ideas for one place', size: 100000, make: (r, n) => ({ heights: range(0, n).map((i) => (i % 2 ? 500000000 - i : 400000000 + i)), ideas: Array.from({ length: n }, () => [n >> 1, r.int(1, 1000000000)]) }), breaks: 'Starting a new walk for each idea, even if the place is the same. All answers belong to one moment of the walk.', catches: ['measure-again'] },
    { name: 'Largest size, few heights', size: 100000, make: (r, n) => ({ heights: r.ints(n, 1, 12), ideas: Array.from({ length: n }, () => [r.int(0, n - 1), r.int(1, 13)]) }), breaks: 'Equal heights everywhere. A search for “not larger” instead of “smaller” counts rows of thousands of equal trees.', catches: ['measure-again', 'Allows equal heights'] },
  ],
  random: (r, n = null) => {
    if (n) return { heights: r.ints(n, 1, 1000000000), ideas: Array.from({ length: n }, () => [r.int(0, n - 1), r.int(1, 1000000000)]) }
    const size = r.int(2, 7), top = r.pick([5, 9, 12])
    return { heights: r.ints(size, 1, top), ideas: Array.from({ length: r.int(1, 3) }, () => [r.int(0, size - 1), r.int(1, top + 1)]) }
  },
  worst: (n) => ({ heights: range(0, n).map((i) => (i % 5 === 3 ? 7 * i + 12 : i % 5 === 4 ? 7 * i - 4 : 7 * i + 1)), ideas: range(0, n).map((j) => [(j * 7919) % n, 1 + ((j * 104729) % (7 * n + 9))]) }),
  approaches: [{ code: { js: `
function firstNotBelow(ends, x) {
  let low = 0, high = ends.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (ends[mid] < x) low = mid + 1; else high = mid;
  }
  return low;
}

function walk(heights, ideas, asked, sign) {
  const n = heights.length, ends = [];                 //@ begin
  const own = new Array(n), got = new Array(ideas.length);
  for (let step = 0; step < n; step++) {
    const p = sign > 0 ? step : n - 1 - step;
    for (const j of asked[p]) {
      got[j] = firstNotBelow(ends, sign * ideas[j][1]);  //@ ask
    }
    const x = sign * heights[p], at = firstNotBelow(ends, x);  //@ enter
    ends[at] = x;                                      //@ enter
    own[p] = at + 1;                                   //@ enter
  }
  return [own, got];
}

function longestAfterEach(heights, ideas) {
  const n = heights.length, asked = heights.map(() => []);
  ideas.forEach(([p], j) => asked[p].push(j));
  const [front, left] = walk(heights, ideas, asked, 1);
  const [back, right] = walk(heights, ideas, asked, -1);  //@ turn
  const longest = front.reduce((a, b) => Math.max(a, b));  //@ useful
  const many = new Array(n + 1).fill(0);
  for (let p = 0; p < n; p++) {
    if (front[p] + back[p] - 1 === longest) many[front[p]]++;  //@ useful
  }
  return ideas.map(([p], j) => {
    const needed = front[p] + back[p] - 1 === longest && many[front[p]] === 1;  //@ answer
    return Math.max(longest - (needed ? 1 : 0), left[j] + 1 + right[j]);  //@ answer
  });
}
` } }],
}
