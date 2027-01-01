// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'speciesOnScreen',
    takes: {
      birds: { type: 'int[]', label: 'Species of each bird', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'Birds in the window k', min: 1, max: 100000, most: 10 },
    },
    gives: 'int[]',
    valid: ({ birds, k }) => (k > birds.length ? `Birds in the window k: the list has only ${birds.length} ${birds.length === 1 ? 'bird' : 'birds'}, so k can be ${birds.length} at most.` : undefined),
  },
  examples: [
    { in: { birds: [4, 7, 4, 4, 4, 9, 7], k: 3 }, out: [2, 2, 1, 2, 3], why: 'The third window holds 4, 4, 4, which is a single species. When a 4 leaves it, two others are still there, so the 4 goes on counting.' },
    { in: { birds: [6, 1, 6, 1], k: 4 }, out: [2], why: 'The window covers the whole list, so there is only one number.' },
    { in: { birds: [5, 5, 8], k: 1 }, out: [1, 1, 1], why: 'With one bird in the window there is always exactly one species.' },
  ],
  cases: [
    { name: 'One bird', in: { birds: [3], k: 1 } },
    { name: 'All of one species', in: { birds: [2, 2, 2, 2, 2], k: 3 } },
    { name: 'All of them different', in: { birds: [1, 2, 3, 4, 5], k: 2 } },
    { name: 'A species comes back in the next window', in: { birds: [1, 2, 3, 1, 2, 3], k: 3 } },
    { name: 'A species is gone for a while', in: { birds: [8, 3, 3, 3, 8, 3], k: 3 } },
    { name: 'The first two are equal', in: { birds: [5, 5, 1, 2, 5], k: 3 } },
    { name: 'The same bird comes and goes', in: { birds: [1, 9, 1, 9, 1, 9, 1], k: 2 } },
    { name: 'Smallest and largest number', in: { birds: [0, 1000000000, 0, 999999999, 1000000000], k: 3 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => ({ birds: r.ints(n, 1, n > 10 ? 300 : r.pick([2, 3, 5])), k: n > 10 ? n >> 3 : r.int(1, n) }),
  worst: (n) => ({ birds: Array.from({ length: n }, (_, i) => (i * i) % 1009), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function speciesOnScreen(birds, k) {
  const count = new Map(), screen = [];            //@ begin
  for (let i = 0; i < birds.length; i++) {
    count.set(birds[i], (count.get(birds[i]) ?? 0) + 1);   //@ take
    if (i >= k) {
      const old = birds[i - k], rest = count.get(old) - 1;   //@ drop
      if (rest > 0) count.set(old, rest);          //@ drop
      else count.delete(old);                      //@ gone
    }
    if (i >= k - 1) screen.push(count.size);       //@ show
  }
  return screen;                                   //@ end
}
` } }],
}
