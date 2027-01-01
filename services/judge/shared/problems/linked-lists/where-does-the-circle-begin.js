// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['two-pointers'],
  call: {
    name: 'circleStart',
    takes: { next: { type: 'int[]', label: 'Song after each song', min: -1, max: 99999, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
    valid: ({ next }) => (next.some((x) => x >= next.length) ? `Song after each song: there are only songs 0 to ${next.length - 1}.` : undefined),
  },
  examples: [
    { in: { next: [4, 5, 1, 2, 3, 3] }, out: 3, why: 'The player goes 0, 4, 3, 2, 1, 5 and then 3 again. Songs 0 and 4 are played once, from 3 on it repeats.' },
    { in: { next: [2, 0, 1] }, out: 0, why: 'All songs belong to the circle, so the first one to come again is the very first.' },
    { in: { next: [2, 1, -1] }, out: -1, why: 'After songs 0 and 2 the music stops. Song 1 would repeat for ever, but it is never played.' },
  ],
  cases: [
    { name: 'A single song on repeat', in: { next: [0] } },
    { name: 'A single song, then silence', in: { next: [-1] } },
    { name: 'Only the last song repeats', in: { next: [1, 2, 3, 3] } },
    { name: 'A long way in, a circle of two', in: { next: [1, 2, 3, 4, 5, 6, 5] } },
    { name: 'One song before a large circle', in: { next: [1, 2, 3, 4, 5, 6, 1] } },
    { name: 'All songs in one circle', in: { next: [3, 0, 1, 2] } },
    { name: 'A way in as long as the circle', in: { next: [1, 2, 3, 4, 5, 3] } },
    { name: 'Other songs lead into the circle', in: { next: [2, 3, 4, 2, 5, 2] } },
    { name: 'No repetition', in: { next: [4, -1, 1, 2, 3] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    const way = [0, ...r.shuffle(r.list(n - 1, (i) => i + 1))].slice(0, n > 8 ? n - r.int(0, 9) : r.int(1, n))
    const next = r.list(n, () => r.int(-1, n - 1))
    way.forEach((at, k) => { next[at] = k + 1 < way.length ? way[k + 1] : r.chance(0.2) ? -1 : r.pick(way) })
    return { next }
  },
  worst: (n) => ({ next: Array.from({ length: n }, (_, i) => (i + 1 < n ? i + 1 : Math.floor(n / 2))) }),
  approaches: [{ code: { js: `
function circleStart(next) {
  let slow = 0, fast = 0;
  do {
    if (fast === -1 || next[fast] === -1) return -1;  //@ stops
    slow = next[slow];                                //@ meet
    fast = next[next[fast]];                          //@ meet
  } while (slow !== fast);

  let first = 0;                                      //@ back
  while (first !== slow) {
    first = next[first];                              //@ walk
    slow = next[slow];                                //@ walk
  }
  return first;                                       //@ end
}
` } }],
}
