// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['arrays', 'stacks-and-queues'],
  call: {
    name: 'windowMaxima',
    takes: {
      nums: { type: 'int[]', label: 'Values', min: -10000, max: 10000, least: 1, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'Window k', min: 1, max: 100000, most: 10 },
    },
    gives: 'int[]',
    valid: ({ nums, k }) => (k > nums.length ? `Window k: the list has only ${nums.length} ${nums.length === 1 ? 'value' : 'values'}, so k can be ${nums.length} at most.` : undefined),
  },
  examples: [
    { in: { nums: [4, 9, 6, 2, 5, 1, 8], k: 3 }, out: [9, 9, 6, 5, 8], why: 'The 9 counts for two windows. When it has left, the 6 is the largest, although a higher value was there before.' },
    { in: { nums: [-3, -5, -1], k: 1 }, out: [-3, -5, -1], why: 'A window of one place shows each value itself. Below zero, the largest is the one closest to zero.' },
    { in: { nums: [7, 7, 3, 2], k: 2 }, out: [7, 7, 3], why: 'When the first 7 leaves, the second one is still there.' },
  ],
  cases: [
    { name: 'One value', in: { nums: [5], k: 1 } },
    { name: 'The window covers all', in: { nums: [3, 8, 2, 6], k: 4 } },
    { name: 'Falling values', in: { nums: [9, 7, 5, 3, 1], k: 2 } },
    { name: 'Rising values', in: { nums: [1, 3, 5, 7, 9], k: 3 } },
    { name: 'All the same', in: { nums: [4, 4, 4, 4], k: 2 } },
    { name: 'All below zero', in: { nums: [-7, -2, -9, -4, -8], k: 2 } },
    { name: 'The largest leaves, smaller ones follow', in: { nums: [10, 3, 5, 4, 2, 1], k: 3 } },
    { name: 'Largest and smallest values', in: { nums: [-10000, 10000, -10000, -10000], k: 2 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 10)) {
    return { nums: r.ints(n, n > 10 ? -10000 : r.pick([-9, 0]), n > 10 ? 10000 : r.pick([4, 30])), k: n > 10 ? n >> 3 : r.int(1, Math.min(n, 5)) }
  },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => 10000 - Math.floor((i * 20000) / n)), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function windowMaxima(nums, k) {
  const queue = [], shown = [];   // places, their values are falling
  let front = 0;
  for (let i = 0; i < nums.length; i++) {
    if (front < queue.length && queue[front] <= i - k) front++;   //@ leave
    while (queue.length > front && nums[queue.at(-1)] <= nums[i]) {   //@ drop
      queue.pop();                                                //@ drop
    }
    queue.push(i);                                                //@ put
    if (i >= k - 1) shown.push(nums[queue[front]]);               //@ show
  }
  return shown;                                                   //@ end
}
` } }],
}
