// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const TOP = 8800
function wayUp(heights, first, last) {
  let low = first, best = [0, first, first]
  for (let i = first; i <= last; i++) { if (heights[i] < heights[low]) low = i; if (heights[i] - heights[low] > best[0]) best = [heights[i] - heights[low], low, i] }
  return best
}
const calls = (r, n, stretch, marker) => r.list(Math.max(1, n >> 2), (i) => (i % 10 === 4 ? ['measure', marker(i), r.int(0, TOP)] : ['climb', ...stretch(i)]))
function onlyFirst({ heights, calls: all }) {
  const rest = heights.slice(1), top = Math.max(...range(0, 1), rest.reduce((a, b) => Math.max(a, b), 0)), best = rest.length ? wayUp(rest, 0, rest.length - 1)[0] : 0
  let first = heights[0]
  return all.map(([verb, , height]) => { if (verb === 'measure') { first = height; return null } return Math.max(best, top - first, 0) })
}
export default {
  level: 'medium',
  sections: ['design', 'arrays'],
  call: {
    kind: 'class',
    name: 'TrailMarkers',
    takes: {
      heights: { type: 'int[]', label: 'Height of each marker', min: 0, max: TOP, least: 1, upTo: 200000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 199999, least: 1, upTo: 50000, most: 7 },
    },
    does: { measure: { takes: { i: 'int', height: 'int' } }, climb: { takes: { first: 'int', last: 'int' }, gives: 'int' } },
    valid({ heights, calls: all }) {
      for (const [verb, a, b] of all) {
        if (a >= heights.length || (verb === 'climb' && b >= heights.length)) return `Calls: the markers go from 0 to ${heights.length - 1}.`
        if (verb === 'climb' && a > b) return `Calls: climb ${a} ${b} ends before it begins.`
        if (verb === 'measure' && b > TOP) return 'Calls: a height goes from 0 to 8,800 metres.'
      }
      return undefined
    },
  },
  examples: [
    { in: { heights: [4, 9, 2, 6, 3, 8, 1, 5], calls: [['climb', 0, 7], ['climb', 5, 6], ['measure', 2, 7], ['climb', 1, 5]] }, out: [6, 0, null, 5], why: 'From 2 up to 8 are 6 metres. The 9 stands before the 1, so these two do not count. From marker 5 to 6 it only goes down. With 7 at marker 2 the best way in 1 to 5 is from 3 up to 8.' },
    { in: { heights: [10, 50, 5, 20], calls: [['climb', 0, 3], ['climb', 2, 2], ['measure', 1, 12], ['climb', 0, 3]] }, out: [40, 0, null, 15], why: 'The lowest marker has 5 metres, but the largest way up starts at 10. A single marker gives 0. When 50 has become 12, the way from 5 up to 20 is the best.' },
  ],
  hidden: [
    { name: 'One marker', in: { heights: [500], calls: [['climb', 0, 0], ['measure', 0, 20], ['climb', 0, 0]] }, breaks: 'Needing two markers. A single one has no way up, so it is 0.' },
    { name: 'Only downhill', in: { heights: [9, 7, 4, 1], calls: [['climb', 0, 3], ['climb', 1, 2]] }, breaks: 'Answering with the smallest loss, or with the 8 metres from the top down to the end.', catches: ['Gives a negative number when it only goes down', 'Takes the highest minus the lowest'] },
    { name: 'The lowest marker comes late', in: { heights: [30, 90, 10, 50], calls: [['climb', 0, 3]] }, breaks: 'Starting at the lowest marker of the stretch. From 10 it goes up 40 metres, from 30 it is 60.', catches: ['Starts at the lowest marker'] },
    { name: 'The highest marker comes first', in: { heights: [8, 1, 3], calls: [['climb', 0, 2], ['climb', 1, 2]] }, breaks: 'Subtracting the lowest from the highest without looking at the order. It is 2, not 7.', catches: ['Takes the highest minus the lowest'] },
    { name: 'Up in small steps', in: { heights: [1, 3, 4, 8], calls: [['climb', 0, 3], ['climb', 0, 2]] }, breaks: 'Comparing neighbours only. The whole way from 1 to 8 counts as one.', catches: ['Compares neighbours only'] },
    { name: 'A dip on the way up', in: { heights: [2, 6, 5, 9], calls: [['climb', 0, 3]] }, breaks: 'Adding up every rise. 4 and 4 are 8 metres walked uphill, but 9 is only 7 above 2.', catches: ['Adds up every rise'] },
    { name: 'From one half into the other', in: { heights: [5, 1, 9, 6], calls: [['climb', 0, 3]] }, breaks: 'Comparing only the best ways of the two halves. Both halves go down, and the way up of 8 metres leads over the border.', catches: ['Forgets the way over the border'] },
    { name: 'A question with parts from both ends', in: { heights: [0, 5, 6, 7, 6, 5, 1, 0], calls: [['climb', 1, 6]] }, breaks: 'Joining the parts in the order in which a tree finds them. Marker 6 is found second, but it is the last one on the way.', catches: ['Joins the parts in the order it finds them'] },
    { name: 'The goal is measured anew', in: { heights: [1, 5, 2, 9], calls: [['climb', 0, 3], ['measure', 3, 0], ['climb', 0, 3], ['measure', 0, 7], ['climb', 0, 3]] }, breaks: 'Mending only the lowest parts of the tree. The old 9 would still count at the root.', catches: ['Does not mend the tree up to the root'] },
    { name: 'Equal heights', in: { heights: [4, 4, 4, 4, 4], calls: [['climb', 0, 4], ['measure', 2, 5], ['climb', 0, 4], ['climb', 2, 4]] }, breaks: 'A level path has no way up. One metre more in the middle counts once, and only from the left.' },
    { name: 'From the sea to the highest peak', in: { heights: [0, 8800], calls: [['climb', 0, 1], ['measure', 0, 8800], ['climb', 0, 1], ['measure', 1, 0], ['climb', 0, 1]] }, breaks: 'A start value for the lowest height that is too small, or one for the highest that is too large.' },
    { name: 'Three thousand markers, by chance', size: 3000, make: 'random', breaks: 'Forgetting a climb that begins in one part and ends in the next, or joining the parts in the wrong order. 750 stretches of every length ask for both.', catches: ['Does not mend the tree up to the root', 'Forgets the way over the border', 'Joins the parts in the order it finds them'] },
    { name: 'Largest size, always the whole path', size: 200000, make: (r, n) => ({ heights: range(0, n).map((i) => r.int(Math.floor(((n - i) * 4000) / n), TOP - Math.floor((i * 4000) / n))), calls: calls(r, n, () => [0, n - 1], () => 0) }), want: onlyFirst, breaks: 'Walking past all 200,000 markers for each of the 45,000 questions.', catches: ['walk-along-the-path'] },
    { name: 'Largest size, nearly the whole path', size: 200000, make: (r, n) => ({ heights: r.ints(n, 0, TOP), calls: calls(r, n, () => [r.int(0, n >> 3), r.int(n - 1 - (n >> 3), n - 1)], () => r.int(0, n - 1)) }), breaks: 'Going from marker to marker. Each stretch has other ends, so old answers do not help either.', catches: ['walk-along-the-path'] },
    { name: 'Largest size, one long way up', size: 200000, make: (r, n) => ({ heights: range(0, n).map((i) => Math.min(TOP, Math.floor((i * 8700) / n) + ((i * 37) % 101))), calls: calls(r, n, (i) => [i % (n >> 3 || 1), n - 1 - ((i * 7) % (n >> 3 || 1))], () => r.int(0, n - 1)) }), breaks: 'Going from marker to marker. Here the best way starts near the first marker of the stretch and ends near the last one.', catches: ['walk-along-the-path'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 8), top = n ? TOP : 12, two = () => { const a = r.int(0, size - 1); return [a, r.int(a, size - 1)] }
    return { heights: r.ints(size, 0, top), calls: n ? calls(r, n, two, () => r.int(0, n - 1)) : r.list(r.int(1, 6), () => (r.int(0, 2) ? ['climb', ...two()] : ['measure', r.int(0, size - 1), r.int(0, top)])) }
  },
  worst: (n) => ({ heights: range(0, n).map((i) => (i * 7919) % 8801), calls: range(0, Math.max(1, n >> 2)).map((i) => (i % 10 === 4 ? ['measure', (i * 31) % n, (i * 17) % 8801] : ['climb', 0, n - 1])) }),
  approaches: [{ code: { js: `
const NONE = 1e9;                   // higher than any marker

// Lowest, highest and best way up of two neighbouring parts
const joined = (a, b) => [
  Math.min(a[0], b[0]),
  Math.max(a[1], b[1]),
  Math.max(a[2], b[2], b[1] - a[0]),
];

class TrailMarkers {
  constructor(heights) {
    this.size = 1;
    while (this.size < heights.length) this.size *= 2;
    this.part = new Array(2 * this.size).fill([NONE, -NONE, 0]);
    heights.forEach((h, i) => { this.part[this.size + i] = [h, h, 0]; });  //@ build
    for (let i = this.size - 1; i > 0; i--) this.join(i);           //@ build
  }
  join(i) {
    this.part[i] = joined(this.part[2 * i], this.part[2 * i + 1]);  //@ mend build
  }
  measure(i, height) {
    let place = i + this.size;                                      //@ leaf
    this.part[place] = [height, height, 0];                         //@ leaf
    while (place > 1) {
      place >>= 1;                                                  //@ mend
      this.join(place);                                             //@ mend
    }
  }
  climb(first, last) {
    let left = [NONE, -NONE, 0], right = [NONE, -NONE, 0];          //@ ends
    let i = first + this.size, j = last + this.size + 1;            //@ ends
    for (; i < j; i >>= 1, j >>= 1) {
      if (i & 1) left = joined(left, this.part[i++]);     // behind    //@ left
      if (j & 1) right = joined(this.part[--j], right);   // in front  //@ right
    }
    return joined(left, right)[2];                                  //@ best
  }
}
` } }],
}
