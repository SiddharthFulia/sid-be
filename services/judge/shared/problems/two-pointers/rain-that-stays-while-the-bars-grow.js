// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const HIGHEST = 1000000000
function grow(heights, count, step) {
  const now = [...heights], steps = []
  for (let k = 0; k < count; k++) {
    const [place, more] = step(k, now)
    if (now[place] + more > HIGHEST) continue
    now[place] += more
    steps.push([place, more])
  }
  return { heights, steps: steps.length ? steps : [[heights.indexOf(Math.min(...heights)), 1]] }
}
export default {
  level: 'very hard',
  sections: ['search-trees', 'stacks-and-queues'],
  call: {
    name: 'waterWhileGrowing',
    takes: {
      heights: { type: 'int[]', label: 'Heights at the beginning', min: 0, max: HIGHEST, least: 1, upTo: 100000, most: 8 },
      steps: { type: 'int[][]', label: 'Steps (place, more)', min: 0, max: HIGHEST, least: 1, upTo: 100000, most: 5 },
    },
    gives: 'long[]',
    valid({ heights, steps }) {
      const now = [...heights]
      for (const step of steps) {
        if (step.length !== 2) return 'A step has two numbers, the place and how much the bar grows.'
        if (step[0] >= now.length) return `The places go from 0 to ${now.length - 1}.`
        if (step[1] < 1) return 'In each step a bar grows by at least 1.'
        if ((now[step[0]] += step[1]) > HIGHEST) return `The bar at place ${step[0]} gets higher than 1,000,000,000.`
      }
      return undefined
    },
  },
  examples: [
    { in: { heights: [3, 0, 2, 5, 1, 0, 2], steps: [[5, 1], [2, 2], [6, 4], [0, 2]] }, out: [6, 5, 11, 14], why: 'The first bar grows below the water and takes the room of 1 square. The second one comes out of it. Then the last bar becomes 6 high, and the water on its left rises from 2 to 5. At last the first bar becomes 5 high, and the water beside it rises from 3 to 5.' },
    { in: { heights: [4, 0, 0, 4], steps: [[1, 6], [3, 1]] }, out: [4, 5], why: 'The new bar of height 6 parts the dip. On its right, place 2 is filled up to 4, and then up to 5.' },
    { in: { heights: [2], steps: [[0, 3]] }, out: [0], why: 'One bar alone holds no water, however high it is.' },
  ],
  hidden: [
    { name: 'From nothing to the greatest height', in: { heights: [0, 5, 0], steps: [[0, 1000000000], [2, 1000000000]] }, breaks: 'Treating the first and the last bar as something else. They hold the water here, and it rises from 0 to nearly a billion in one step.', catches: ['Only takes away the water above the bar', 'Keeps the highest bar of the beginning'] },
    { name: 'The highest bar changes its place', in: { heights: [1, 0, 3, 0, 2], steps: [[0, 4], [4, 5], [2, 5]] }, breaks: 'Walking to the bar that was the highest at the beginning. Here it is place 2, then 0, then 4, and then 2 again.', catches: ['Keeps the highest bar of the beginning'] },
    { name: 'Two bars of the same largest height', in: { heights: [4, 1, 4, 0, 2], steps: [[4, 2], [1, 3], [3, 4], [0, 1]] }, breaks: 'Asking which of two equal bars is the highest. It does not matter, but both dips have to be counted.' },
    { name: 'Up to the surface and beyond', in: { heights: [5, 1, 5], steps: [[1, 3], [1, 1], [1, 1], [1, 2]] }, breaks: 'Counting the water as if the bar below it took no room. It falls from 4 to 1 and to 0, and stays there.', catches: ['Forgets that the bar takes room below the water', 'Forgets the earlier steps'] },
    { name: 'Four stairs in one step', in: { heights: [1, 2, 3, 4, 0, 9], steps: [[0, 6], [3, 4]] }, breaks: 'Lifting only the stair of the bar itself. The first bar rises above all four stairs behind it, and water stands on each of them.', catches: ['Lifts one stair and swallows none'] },
    { name: 'A flat row that gets two edges', in: { heights: [2, 2, 2, 2, 2], steps: [[1, 3], [4, 1], [4, 1], [0, 9]] }, breaks: 'Beginning with no water and adding only what a bar has lost. All water here comes from edges that grow.', catches: ['Only takes away the water above the bar', 'Forgets the earlier steps'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going through all bars after each step, and a sum that does not fit into 32 bits.', catches: ['walk-in-from-both-ends', 'Adds up in 32 bits'] },
    { name: 'Largest size, a staircase is swallowed', size: 100000, make: (r, n) => grow(range(0, n).map((i) => 9000 * i), n, () => [r.int(0, n - 1), r.int(1, 1000000)]), breaks: 'Leaving swallowed stairs in the tree. At the beginning each of the 100,000 bars is a stair of its own.', catches: ['walk-in-from-both-ends', 'Adds up in 32 bits'] },
    { name: 'Largest size, as much water as possible', size: 100000, make: (r, n) => grow([HIGHEST, ...range(2, n).map(() => 0), HIGHEST], n, () => [r.int(1, n - 2), r.int(1, 1000)]), breaks: 'Adding up in 32 bits. Nearly 100 trillion squares of water lie between the two edges.', catches: ['walk-in-from-both-ends', 'Forgets that the bar takes room below the water', 'Adds up in 32 bits'] },
    { name: 'Largest size, the first bar grows by 1', size: 100000, make: 'worst', want: ({ heights, steps }) => steps.map((_, k) => (k + 1) * (heights.length - 2)), breaks: 'Writing the edge of every place anew. Each step raises the water over the whole row.', catches: ['walk-in-from-both-ends', 'repaint-what-rises', 'Only takes away the water above the bar'] },
    { name: 'Largest size, the two ends take turns', size: 100000, make: (r, n) => grow(range(0, n).map(() => 0), n, (k) => [k % 2 ? n - 1 : 0, k ? 2 : 1]), want: ({ heights, steps }) => steps.map((_, k) => k * (heights.length - 2)), breaks: 'Keeping one place as the highest. The two ends take turns, and every step lifts the whole row on one side.', catches: ['walk-in-from-both-ends', 'repaint-what-rises'] },
  ],
  random(r, n = 0) {
    if (n) return grow(r.ints(n, 0, HIGHEST / 2), n, () => [r.int(0, n - 1), r.int(1, HIGHEST / 20)])
    const size = r.int(1, 8), top = r.pick([0, 2, 5]), more = r.pick([1, 3, 6])
    return { heights: r.ints(size, 0, top), steps: r.list(r.int(1, 5), () => [r.pick([0, size - 1, r.int(0, size - 1)]), r.int(1, more)]) }
  },
  worst: (n) => ({ heights: range(0, n).map((i) => (i === n - 1 ? HIGHEST : 0)), steps: range(0, n).map(() => [0, 1]) }),
  approaches: [{ code: { js: `
class Stairs {
  constructor(heights) {
    this.n = heights.length;
    this.size = 1;
    while (this.size < this.n) this.size *= 2;
    this.high = [...heights];                           // of the stair that begins here
    this.behind = new Int32Array(this.n);               // where the next stair begins
    this.last = new Int32Array(2 * this.size).fill(-1); // the last stair in each part
    this.total = 0;
    let stair = 0;
    for (let i = 0; i < this.n; i++) {
      if (i === 0 || heights[i] > heights[stair]) {
        this.behind[stair] = i;                         //@ build
        this.last[i + this.size] = stair = i;           //@ build
      }
      this.total += heights[stair];                     //@ build
    }
    this.behind[stair] = this.n;                        //@ build
    for (let node = this.size - 1; node > 0; node--) this.join(node);
  }

  join(node) {
    this.last[node] = Math.max(this.last[2 * node], this.last[2 * node + 1]);
  }

  find(place) {
    let node = place + this.size;                       //@ find
    if (this.last[node] >= 0) return place;
    while (node % 2 === 0 || this.last[node - 1] < 0) node >>= 1;
    return this.last[node - 1];
  }

  mark(place, stair) {
    let node = place + this.size;
    this.last[node] = stair;
    while (node > 1) this.join(node >>= 1);
  }

  lift(place, height) {
    const { n, high, behind } = this;
    const stair = this.find(place);                     //@ find
    if (high[stair] >= height) return;                  //@ find
    if (stair < place) {
      high[place] = high[stair];                        //@ cut
      behind[place] = behind[stair];                    //@ cut
      behind[stair] = place;                            //@ cut
      this.mark(place, place);                          //@ cut
    }
    this.total += (height - high[place]) * (behind[place] - place);   //@ lift
    high[place] = height;                               //@ lift
    while (behind[place] < n && high[behind[place]] <= height) {
      const lower = behind[place];                      //@ swallow
      this.total += (height - high[lower]) * (behind[lower] - lower);   //@ swallow
      behind[place] = behind[lower];                    //@ swallow
      this.mark(lower, -1);                             //@ swallow
    }
  }
}

function waterWhileGrowing(heights, steps) {
  const n = heights.length, bars = [...heights], answer = [];
  const left = new Stairs(bars), right = new Stairs([...bars].reverse());   //@ build
  let highest = 0, filled = 0;
  for (const height of bars) {
    highest = Math.max(highest, height);                //@ build
    filled += height;                                   //@ build
  }
  for (const [place, more] of steps) {
    bars[place] += more;                                //@ grow
    filled += more;                                     //@ grow
    highest = Math.max(highest, bars[place]);           //@ grow
    left.lift(place, bars[place]);                      //@ left
    right.lift(n - 1 - place, bars[place]);             //@ right
    answer.push(left.total + right.total - n * highest - filled);   //@ note
  }
  return answer;
}
` } }],
}
