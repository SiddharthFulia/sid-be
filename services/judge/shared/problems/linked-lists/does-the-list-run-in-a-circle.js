// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['hashing', 'two-pointers'],
  call: {
    name: 'runsInCircle',
    takes: { next: { type: 'int[]', label: 'Next station for each station', min: -1, max: 99999, least: 1, upTo: 100000, most: 8 } },
    gives: 'bool',
    valid: ({ next }) => (next.some((x) => x >= next.length) ? `Next station for each station: there are only stations 0 to ${next.length - 1}.` : undefined),
  },
  examples: [
    { in: { next: [3, 5, 1, 1, -1, 2] }, out: true, why: 'The way is 0, 3, 1, 5, 2 and then 1 again. The end at station 4 is never reached.' },
    { in: { next: [2, 0, 3, -1] }, out: false, why: 'The way is 0, 2, 3 and ends there. Station 1 leads back to 0, but you never come to it.' },
    { in: { next: [1, 2, 0] }, out: true, why: 'After station 2 you are back at the start.' },
    { in: { next: [-1] }, out: false, why: 'The first slip says already that the hunt is over.' },
  ],
  cases: [
    { name: 'A station that sends you to itself', in: { next: [0] } },
    { name: 'The last station points to itself', in: { next: [1, 2, 3, 3] } },
    { name: 'Two stations, to and fro', in: { next: [1, 0] } },
    { name: 'Two stations with an end', in: { next: [1, -1] } },
    { name: 'A circle you never come to', in: { next: [2, 3, -1, 1] } },
    { name: 'All stations in one line', in: { next: [1, 2, 3, 4, 5, 6, -1] } },
    { name: 'Backwards to an end', in: { next: [6, -1, 1, 2, 3, 4, 5] } },
    { name: 'A long way, then a small circle', in: { next: [1, 2, 3, 4, 5, 6, 7, 6] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    const way = [0, ...r.shuffle(r.list(n - 1, (i) => i + 1))].slice(0, n > 8 ? n - r.int(0, 9) : r.int(1, n))
    const next = r.list(n, () => r.int(-1, n - 1))
    way.forEach((at, k) => { next[at] = k + 1 < way.length ? way[k + 1] : r.chance(0.5) ? -1 : r.pick(way) })
    return { next }
  },
  worst: (n) => ({ next: Array.from({ length: n }, (_, i) => (i + 1 < n ? i + 1 : -1)) }),
  approaches: [{ code: { js: `
function runsInCircle(next) {
  let slow = 0, fast = 0;            //@ begin
  while (fast !== -1 && next[fast] !== -1) {
    slow = next[slow];               //@ move
    fast = next[next[fast]];         //@ move
    if (slow === fast) return true;  //@ met
  }
  return false;                      //@ end
}
` } }],
}
