// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'fewestSwaps',
    takes: { ring: { type: 'int[]', label: 'Places of the ring', min: 0, max: 1, least: 1, upTo: 100000, most: 12 } },
    gives: 'int',
  },
  examples: [
    { in: { ring: [1, 1, 0, 0, 1, 0, 0, 1, 0] }, out: 1, why: 'Swap the horse at place 4 with the bench at place 8. Then the horses stand at the places 7, 8, 0 and 1, over the seam.' },
    { in: { ring: [0, 1, 0, 1, 0, 1, 0, 1] }, out: 2, why: 'Any four places in a row hold two horses and two benches. Both benches have to go out.' },
    { in: { ring: [0, 0, 1, 0] }, out: 0, why: 'A single horse has no gap to any other. There is nothing to do.' },
  ],
  cases: [
    { name: 'One bench', in: { ring: [0] } },
    { name: 'One horse', in: { ring: [1] } },
    { name: 'Only benches', in: { ring: [0, 0, 0, 0, 0] } },
    { name: 'Only horses', in: { ring: [1, 1, 1, 1] } },
    { name: 'Together already, over the seam', in: { ring: [1, 0, 0, 0, 1, 1] } },
    { name: 'Together already, in the middle', in: { ring: [0, 1, 1, 1, 0, 0] } },
    { name: 'One bench among horses', in: { ring: [1, 1, 0, 1, 1, 1] } },
    { name: 'Two groups face each other', in: { ring: [1, 1, 0, 0, 1, 1, 0, 0] } },
    { name: 'The best stretch is in the middle', in: { ring: [1, 0, 0, 1, 1, 0, 1, 0, 0, 0] } },
    { name: 'Only the last start is right', in: { ring: [1, 1, 0, 0, 1, 0, 0, 0, 1] } },
  ],
  large: [1000, 20000, 100000],
  random(r, n = r.chance(0.5) ? r.int(1, 9) : r.int(10, 12)) {
    const turn = r.pick([0.4, 0.5, 0.9])
    let figure = r.int(0, 1)
    return { ring: r.list(n, () => { if (r.chance(turn)) figure = 1 - figure; return figure }) }
  },
  worst: (n) => ({ ring: Array.from({ length: n }, (_, i) => (i % 2 ? 0 : 1)) }),
  approaches: [{ code: { js: `
function fewestSwaps(ring) {
  const n = ring.length;
  const horses = ring.reduce((sum, x) => sum + x, 0);
  let benches = 0;
  for (let i = 0; i < horses; i++) if (ring[i] === 0) benches++;   //@ first
  let best = benches;                                      //@ first
  for (let start = 1; start < n; start++) {
    const into = (start + horses - 1) % n;
    if (ring[start - 1] === 0) benches--;                  //@ leave less
    if (ring[into] === 0) benches++;                       //@ enter more
    best = Math.min(best, benches);                        //@ best
  }
  return best;                                             //@ end
}
` } }],
}
