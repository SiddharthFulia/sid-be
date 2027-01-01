// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOD = 1000000007
const times = (a, b) => (((a * (b >>> 16)) % MOD) * 65536 + a * (b & 65535)) % MOD
function power(a, e) { let out = 1; for (; e > 0; e = Math.floor(e / 2)) { if (e % 2) out = times(out, a); a = times(a, a) } return out }
function picks(c, m) { let up = 1, down = 1; for (let j = 1; j <= m; j++) { up = times(up, (c + j - 1) % MOD); down = times(down, j) } return times(up, power(down, MOD - 2)) }
const threads = (n, length) => range(0, n).map((i) => (i === 0 ? -1 : i % length === 1 || length === 1 ? 0 : i - 1))
export default {
  level: 'very hard',
  sections: ['number-theory', 'tree-techniques'],
  call: {
    name: 'differentEarrings',
    takes: {
      above: { type: 'int[]', label: 'The bead above each bead', min: -1, max: 99998, least: 1, upTo: 100000, most: 9 },
      colours: { type: 'int', label: 'Colours', min: 1, max: 1000000000, most: 3 },
    },
    gives: 'int',
    valid: ({ above }) => { const i = above.findIndex((p, i) => (i ? p < 0 || p >= i : p !== -1)); return i < 0 ? null : i ? `bead ${i} must hang from a bead with a smaller number` : 'nothing is above bead 0, so the list begins with -1' },
  },
  examples: [
    { in: { above: [-1, 0, 0, 0, 1, 3], colours: 2 }, out: 40, why: 'The beads 1 and 3 carry one bead each. Such a thread has 4 colourings, and two of them that may change places give 10 different pairs. Bead 2 can take 2 colours, bead 0 as well: 10 · 2 · 2 = 40.' },
    { in: { above: [-1, 0, 1, 1, 1], colours: 3 }, out: 90, why: 'Three single beads hang from bead 1. With 3 colours there are 10 ways to choose theirs without order, and 3 colours each for bead 0 and bead 1.' },
    { in: { above: [-1, 0, 1, 2], colours: 3 }, out: 81, why: 'One long thread. Nothing can change places, so all 3 · 3 · 3 · 3 colourings look different.' },
  ],
  hidden: [
    { name: 'A single bead', in: { above: [-1], colours: 3 }, breaks: 'Code that waits for a first thread. One bead looks as many ways as there are colours.' },
    { name: 'Three equal beads', in: { above: [-1, 0, 0, 0], colours: 2 }, breaks: 'Three single beads in 2 colours have 0, 1, 2 or 3 of the second colour: 4 looks. Dividing 2 · 2 · 2 by 6 is not even a whole number.', catches: ['Takes all threads for different', 'Divides by the number of rearrangements', 'Lets each look come up only once'] },
    { name: 'More threads than colours', in: { above: [-1, 0, 0, 0, 0], colours: 2 }, breaks: 'Four equal threads, but only 2 looks for each. If they all had to differ, no earring would be left.', catches: ['Lets each look come up only once'] },
    { name: 'Equal threads that are not neighbours', in: { above: [-1, 0, 0, 0, 0, 1, 3], colours: 2 }, breaks: 'Long and short threads take turns below the top bead. Whoever compares only a thread and the one before finds no equal ones.', catches: ['Sees only neighbours as equal'] },
    { name: 'The same shape the other way round', in: { above: [-1, 0, 0, 1, 1, 2, 2, 4, 5], colours: 2 }, breaks: 'Bead 1 names its short thread first, bead 2 its long one. Both parts have the same shape, and that shows only in the sorted lists.', catches: ['Compares the threads in the order given'] },
    { name: 'The difference lies one level lower', in: { above: [-1, 0, 0, 1, 2, 3, 3, 4, 4, 5, 8], colours: 2 }, breaks: 'The lists have to be sorted at every bead. Here the order differs only below the beads 3 and 4, two levels under the top one.', catches: ['Compares the threads in the order given'] },
    { name: 'Equal threads below equal threads', in: { above: [-1, 0, 0, 1, 1, 2, 2], colours: 2 }, breaks: 'Each half has 8 colourings but only 6 looks, because the two beads at its end can swap. Choosing from 8 counts too much.', catches: ['Counts one thread without its own swaps'] },
    { name: 'Only one colour', in: { above: [-1, 0, 0, 1, 1, 2], colours: 1 }, breaks: 'With one colour there is one look, whatever the shape. A division by rearrangements makes a fraction of it.', catches: ['Divides by the number of rearrangements'] },
    { name: 'A billion colours, few beads', size: 5, make: (r, n) => ({ above: threads(n, 1), colours: 1000000000 }), breaks: 'Two factors near a billion have a product of up to 19 digits. Without 64-bit numbers, or splitting one factor in JavaScript, the last digits are lost.', catches: ['all-colourings', 'Multiplies beyond 53 bits'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Many kinds, and most of them come up again and again with other neighbours. Equal threads lie anywhere in the lists.', catches: ['all-colourings', 'Takes all threads for different', 'Sees only neighbours as equal', 'Compares the threads in the order given'] },
    { name: 'Largest size, one long thread', size: 100000, make: (r, n) => ({ above: range(-1, n - 1), colours: 999999999 }), want: ({ above, colours }) => power(colours, above.length), breaks: '100,000 levels. A function that calls itself per level breaks off, and a description that contains all those below it grows too long.', catches: ['all-colourings'] },
    { name: 'Largest size, all on the top bead', size: 100000, make: (r, n) => ({ above: threads(n, 1), colours: 99991 }), want: ({ above, colours }) => times(colours, picks(colours, above.length - 1)), breaks: '99,999 equal threads at one bead. Adding up all smaller picks for each size takes 5 billion additions.', catches: ['all-colourings', 'one-copy-after-the-other'] },
    { name: 'Largest size, threads of fifty beads', size: 100000, make: (r, n) => ({ above: threads(n, 50), colours: 1000000000 }), breaks: 'One thread has 10 to the power of 450 looks. Only the remainder of that goes into the choice for 1,999 threads, and no factorial of it can be had.', catches: ['all-colourings', 'Divides by the number of rearrangements', 'Lets each look come up only once'] },
    { name: 'Largest size, two below every bead', size: 100000, make: (r, n) => ({ above: range(0, n).map((i) => (i ? (i - 1) >> 1 : -1)), colours: 123456789 }), breaks: 'Nearly every bead holds two equal halves, level upon level. A mistake in the lowest pair goes through every choice above it.', catches: ['all-colourings', 'Counts one thread without its own swaps'] },
  ],
  random: (r, n) => (n ? { above: range(0, n).map((i) => (i ? r.int(0, i - 1) : -1)), colours: r.int(500000000, 1000000000) } : { above: range(0, r.int(1, 7)).map((i) => (i ? r.int(0, Math.min(i - 1, 2)) : -1)), colours: r.int(1, 3) }),
  worst: (n) => ({ above: threads(n, 1), colours: 1000000000 }),
  approaches: [{ code: { js: `
function differentEarrings(above, colours) {
  const MOD = 1000000007;
  const times = (a, b) => (((a * (b >>> 16)) % MOD) * 65536 + a * (b & 65535)) % MOD;
  const inverse = [0, 1];
  for (let j = 2; j < above.length; j++) {
    inverse.push(times(MOD - Math.floor(MOD / j), inverse[MOD % j]));
  }
  const held = above.map(() => []);
  const kinds = new Map(), ways = [];                               //@ begin
  for (let i = above.length - 1; i >= 0; i--) {
    const list = held[i].sort((a, b) => a - b), key = list.join(' ');
    if (!kinds.has(key)) {
      let total = colours;                                          //@ own
      let last = -1, run = 0;
      for (const kind of list) {
        run = kind === last ? run + 1 : 1;
        last = kind;
        total = times(times(total, ways[kind] + run - 1), inverse[run]);   //@ pick
      }
      kinds.set(key, ways.length);                                  //@ new
      ways.push(total);                                             //@ new
    }
    if (i > 0) held[above[i]].push(kinds.get(key));                 //@ hand
  }
  return ways[ways.length - 1];                                     //@ end
}
` } }],
}
