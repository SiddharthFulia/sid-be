// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sliding-window'],
  call: {
    name: 'middleOfWindows',
    takes: {
      nums: { type: 'int[]', label: 'Values', min: -100000, max: 100000, least: 1, upTo: 50000, most: 10 },
      k: { type: 'int', label: 'Window k', min: 1, max: 50000, most: 10 },
    },
    gives: 'double[]',
    valid: ({ nums, k }) => (k > nums.length ? `Window k: the list has only ${nums.length} ${nums.length === 1 ? 'value' : 'values'}, so k can be ${nums.length} at most.` : undefined),
  },
  examples: [
    { in: { nums: [74, 70, 187, 75, 78, 76, 68, 71], k: 3 }, out: [74, 75, 78, 76, 76, 71], why: 'The band slips at 187. In the order 70, 74, 187 the middle is 74, so the slip is never shown. The average of the three would be about 110.' },
    { in: { nums: [8, 2, 9, 4, 3], k: 4 }, out: [6, 3.5], why: 'Sorted, the first window is 2, 4, 8, 9, and halfway between 4 and 8 lies 6. The second one is 2, 3, 4, 9.' },
    { in: { nums: [5, -5, 5], k: 1 }, out: [5, -5, 5], why: 'A window of one place has only one value, and that is the middle.' },
  ],
  cases: [
    { name: 'One value', in: { nums: [42], k: 1 } },
    { name: 'The window covers all', in: { nums: [6, 1, 9, 3], k: 4 } },
    { name: 'Falling values', in: { nums: [9, 8, 6, 5, 3, 1], k: 3 } },
    { name: 'An old value waits in the upper half', in: { nums: [9, 1, 4, 12], k: 2 } },
    { name: 'All the same', in: { nums: [4, 4, 4, 4, 4], k: 3 } },
    { name: 'A mean below zero', in: { nums: [-3, -2, -7, 0, -4], k: 2 } },
    { name: 'Old values pile up in one half', in: { nums: [1, 2, 3, 9, 8, 7, 1, 2, 3], k: 3 } },
    { name: 'Small values far below the top', in: { nums: [5, 1, 2, 8, 9, 7, 6, 3], k: 4 } },
    { name: 'Equal values come and go', in: { nums: [2, 5, 2, 5, 5, 2, 2, 5], k: 4 } },
    { name: 'Smallest and largest values', in: { nums: [100000, -100000, 100000, 100000, -100000, -100000], k: 2 } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 10)) {
    return { nums: r.ints(n, n > 10 ? -999 : r.pick([-9, 0]), n > 10 ? 999 : r.pick([5, 30])), k: n > 10 ? Math.max(1, n >> 3) : r.int(1, Math.min(n, 5)) }
  },
  worst: (n) => ({ nums: range(0, n).map((i) => (i % 2 ? i : -i)), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function middleOfWindows(nums, k) {
  const low = [], high = [];   // low holds negative numbers, so its largest is on top
  const inLow = [], middles = [];
  let more = 0;                // valid values in low minus those in high
  for (let i = 0; i < nums.length; i++) {
    const x = nums[i], start = i - k + 1;
    inLow[i] = low.length === 0 || x <= -low[0][0];           //@ add
    add(inLow[i] ? low : high, [inLow[i] ? -x : x, i]);       //@ add
    more += inLow[i] ? 1 : -1;                                //@ add
    if (start > 0) more -= inLow[start - 1] ? 1 : -1;         //@ leave
    clean(low, start);                                        //@ leave
    clean(high, start);                                       //@ leave
    if (more > 1) {                                           //@ down
      const [value, place] = takeTop(low);
      add(high, [-value, place]);                             //@ down
      inLow[place] = false;
      more -= 2;                                              //@ down
      clean(low, start);                                      //@ down
    } else if (more < 0) {                                    //@ up
      const [value, place] = takeTop(high);
      add(low, [-value, place]);                              //@ up
      inLow[place] = true;
      more += 2;                                              //@ up
      clean(high, start);                                     //@ up
    }
    if (start >= 0 && k % 2 === 1) {
      middles.push(-low[0][0]);                               //@ odd
    } else if (start >= 0) {
      middles.push((high[0][0] - low[0][0]) / 2);             //@ even
    }
  }
  return middles;                                             //@ end
}

function clean(heap, start) {
  while (heap.length > 0 && heap[0][1] < start) takeTop(heap);
}

function add(heap, entry) {
  let i = heap.push(entry) - 1;
  while (i > 0 && heap[i][0] < heap[(i - 1) >> 1][0]) {
    const up = (i - 1) >> 1;
    [heap[i], heap[up]] = [heap[up], heap[i]];
    i = up;
  }
}

function takeTop(heap) {
  const top = heap[0], last = heap.pop();
  if (heap.length === 0) return top;
  heap[0] = last;
  let i = 0;
  while (true) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
    if (child >= heap.length || heap[child][0] >= heap[i][0]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
