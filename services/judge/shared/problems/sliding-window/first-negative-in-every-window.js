// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['stacks-and-queues'],
  call: {
    name: 'firstDescents',
    takes: {
      climbs: { type: 'int[]', label: 'Metres per km', min: -1000, max: 1000, least: 1, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'Display covers k', min: 1, max: 100000, most: 10 },
    },
    gives: 'int[]',
    valid: ({ climbs, k }) => (k > climbs.length ? `Display covers k: the route has only ${climbs.length} km, so k can be ${climbs.length} at most.` : undefined),
  },
  examples: [
    { in: { climbs: [4, -2, 6, 3, 5, -1, -8, 7, 2], k: 3 }, out: [-2, -2, 0, -1, -1, -1, -8], why: 'From kilometre 4 on the display covers 5, −1 and −8. The −8 is steeper, but the −1 comes first.' },
    { in: { climbs: [0, 0, -5], k: 2 }, out: [0, -5], why: 'The first two kilometres are level, and that is no descent.' },
    { in: { climbs: [-4, -4, 9], k: 1 }, out: [-4, -4, 0], why: 'With k = 1 the display only knows the kilometre you are riding.' },
  ],
  cases: [
    { name: 'One kilometre uphill', in: { climbs: [3], k: 1 } },
    { name: 'One kilometre downhill', in: { climbs: [-3], k: 1 } },
    { name: 'The display covers everything', in: { climbs: [2, 8, -6, -9], k: 4 } },
    { name: 'Only uphill', in: { climbs: [1, 5, 2, 7, 3], k: 2 } },
    { name: 'Only downhill', in: { climbs: [-9, -7, -5, -3, -1], k: 3 } },
    { name: 'Level all the way', in: { climbs: [0, 0, 0, 0], k: 3 } },
    { name: 'One descent at the start', in: { climbs: [-6, 1, 1, 1, 1], k: 2 } },
    { name: 'One descent at the end', in: { climbs: [1, 1, 1, 1, -6], k: 2 } },
    { name: 'Descents exactly k apart', in: { climbs: [-1, 4, 4, -2, 4, 4, -3], k: 3 } },
    { name: 'Smallest and largest numbers', in: { climbs: [1000, -1000, 1000, -1000], k: 2 } },
  ],
  large: [1000, 20000, 100000],
  random(r, n = r.int(1, 10)) {
    if (n > 10) return { climbs: r.ints(n, -1000, 1000), k: n >> 1 }
    const down = r.pick([0.2, 0.4, 0.7])
    return { climbs: r.list(n, () => (r.chance(down) ? -r.int(1, 9) : r.int(0, 9))), k: r.int(1, Math.min(n, 4)) }
  },
  worst: (n) => ({ climbs: Array.from({ length: n }, (_, i) => (i === Math.floor(n * 0.8) ? -7 : i === n - 1 ? -9 : 1)), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function firstDescents(climbs, k) {
  const shown = [];
  let next = 0;                                            //@ begin
  for (let start = 0; start + k <= climbs.length; start++) {
    if (next < start) next = start;
    while (next < climbs.length && climbs[next] >= 0) next++;   //@ search
    shown.push(next < start + k ? climbs[next] : 0);       //@ show
  }
  return shown;                                            //@ end
}
` } }],
}
