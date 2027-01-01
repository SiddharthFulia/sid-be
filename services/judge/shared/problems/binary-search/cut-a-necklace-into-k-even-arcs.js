// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const sum = (list) => list.reduce((a, b) => a + b, 0)
export default {
  level: 'very hard',
  sections: ['arrays', 'offline-methods'],
  call: {
    name: 'cutNecklace',
    takes: {
      beads: { type: 'int[]', label: 'Weights of the beads', min: 1, max: 10000, least: 2, upTo: 40000, most: 8 },
      k: { type: 'int', label: 'Number of arcs', min: 1, max: 40000, most: 8 },
    },
    gives: 'int[]',
    valid: ({ beads, k }) => (k > beads.length ? 'There are not enough beads for so many arcs.' : undefined),
  },
  examples: [
    { in: { beads: [14, 1, 7, 9, 4, 12, 5, 7], k: 3 }, out: [17, 3], why: 'One best way: 1 + 7 + 9 = 17, then 4 + 12 + 5 = 21, then 7 + 14 = 21. The last arc runs over the end of the list. Three gaps are cut in no best way: the one before the first 14, the one before 9 and the one before 5.' },
    { in: { beads: [1, 9, 2, 8, 3, 7], k: 3 }, out: [10, 3], why: 'All beads weigh 30, so each arc needs exactly 10. Only 1 + 9, 2 + 8 and 3 + 7 do that, and the other three gaps stay whole.' },
    { in: { beads: [6, 6, 6, 6], k: 2 }, out: [12, 0], why: 'Two beads in each arc. There are two ways to do it, and together they cut every gap.' },
  ],
  hidden: [
    { name: 'Two beads', in: { beads: [5, 9], k: 2 }, breaks: 'Dividing 14 by 2. The beads cannot be split, so the lighter one counts.', catches: ['Divides the weight evenly'] },
    { name: 'A single arc', in: { beads: [3, 8, 2], k: 1 }, breaks: 'Thinking that one arc needs no cut. One cut opens the necklace, and it can be at any gap.', catches: ['Counts the gaps of one best way'] },
    { name: 'Every bead alone', in: { beads: [4, 2, 7, 3, 5], k: 5 }, breaks: 'An arc of two beads somewhere. With five arcs every gap is cut.' },
    { name: 'Three beads, two arcs', in: { beads: [2, 4, 1], k: 2 }, breaks: 'Beginning at the first bead. 2 and 4 + 1 leave only 2 for the lighter arc, but 4 and 1 + 2 give it 3.', catches: ['Fixes the first cut before the first bead'] },
    { name: 'One heavy arc over the end', in: { beads: [4, 3, 9, 1, 8, 5], k: 3 }, breaks: 'Letting no arc run over the end of the list. The best way puts 5 and 4 together.', catches: ['Fixes the first cut before the first bead'] },
    { name: 'All beads alike', in: { beads: [5, 5, 5, 5, 5, 5], k: 3 }, breaks: 'Looking at one best way only. Each way cuts three gaps, but two ways share the six gaps between them.', catches: ['Counts the gaps of one best way'] },
    { name: 'Five of seven', in: { beads: [5, 3, 9, 4, 4, 8, 9], k: 3 }, breaks: 'Returning how many gaps can be cut. Five can, two cannot, and the two are asked for.', catches: ['Counts the gaps that can be cut', 'Fixes the first cut before the first bead'] },
    { name: 'Sixty beads', size: 60, make: (r, n) => ({ beads: r.ints(n, 1, 99), k: Math.max(2, Math.floor(n / 7)) }), breaks: 'Forgetting the last arc. It has to weigh enough as well, and it ends where the first one began.', catches: ['Leaves the last arc unchecked'] },
    { name: 'Largest size, by chance', size: 40000, make: (r, n) => ({ beads: r.ints(n, 1, 10000), k: Math.max(2, 2 ** Math.floor(Math.log2(n / 2)) - 1) }), breaks: 'Walking once around from every bead, for every guess.', catches: ['walk-from-each', 'Divides the weight evenly'] },
    { name: 'Largest size, three arcs', size: 40000, make: (r, n) => ({ beads: r.ints(n, 1, 10000), k: 3 }), breaks: 'Arcs of thousands of beads each. Adding them up again for every beginning takes far too long.', catches: ['walk-from-each', 'Counts with the last guess'] },
    { name: 'Largest size, every bead alone', size: 40000, make: (r, n) => ({ beads: r.ints(n, 1, 10000), k: n }), want: ({ beads }) => [beads.reduce((a, b) => Math.min(a, b)), 0], breaks: 'Going from arc to arc, 40,000 times from each of 40,000 beginnings.', catches: ['walk-from-each', 'Divides the weight evenly'] },
    { name: 'Largest size, arcs that fit exactly', size: 40000, make(r, n) { const k = Math.max(2, n >> 2), beads = range(0, k).flatMap((i) => { const size = Math.floor(((i + 1) * n) / k) - Math.floor((i * n) / k), cut = range(1, size).map(() => r.int(1, 2000)); return [...cut, 10000 - sum(cut)] }); const turn = r.int(1, n - 1); return { beads: [...beads.slice(turn), ...beads.slice(0, turn)], k } }, breaks: 'A first cut in the wrong place. Every arc has to weigh exactly 10,000, and hardly any beginning does that.', catches: ['walk-from-each'] },
    { name: 'Largest size, all weigh 10,000', size: 40000, make: (r, n) => ({ beads: Array(n).fill(10000), k: Math.max(2, n >> 2) - 1 }), want: ({ beads, k }) => [10000 * Math.floor(beads.length / k), 0], breaks: 'Believing that some gaps are special. Turn the necklace by one bead, and every best way becomes another one.', catches: ['walk-from-each', 'Counts the gaps of one best way'] },
  ],
  random(r, n) {
    const size = n ?? r.int(2, 8)
    return { beads: r.ints(size, 1, n > 8 ? 10000 : r.pick([4, 9, 20])), k: r.int(1, n > 8 ? size : Math.min(size, 5)) }
  },
  approaches: [{ code: { js: `
function cutNecklace(beads, k) {
  let lo = 0, hi = Math.floor(beads.reduce((a, b) => a + b, 0) / k);   //@ begin
  while (lo < hi) {
    const guess = Math.floor((lo + hi + 1) / 2);     //@ guess
    if (starts(beads, k, guess) > 0) lo = guess;     //@ up
    else hi = guess - 1;                             //@ down
  }
  const never = beads.length - starts(beads, k, lo);   //@ met
  return [lo, never];                                //@ done
}

// from how many beads k arcs fit once around
function starts(beads, k, least) {
  const n = beads.length, where = new Int32Array(n);
  let jump = new Int32Array(2 * n + 1), end = 0, arc = 0, good = 0;
  for (let i = 0; i < 2 * n; i++) {
    while (arc < least && end < 2 * n) arc += beads[end++ % n];   //@ one
    jump[i] = end;                                   //@ one
    arc -= beads[i % n];
  }
  jump[2 * n] = 2 * n;
  for (let i = 0; i < n; i++) where[i] = i;
  for (; k > 0; k >>= 1) {
    if (k & 1) for (let i = 0; i < n; i++) where[i] = jump[where[i]];   //@ take
    const longer = new Int32Array(2 * n + 1);        //@ double
    for (let i = 0; i <= 2 * n; i++) longer[i] = jump[jump[i]];   //@ double
    jump = longer;                                   //@ double
  }
  for (let i = 0; i < n; i++) if (where[i] <= i + n) good++;   //@ count
  return good;
}
` } }],
}
