// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'bestBag',
    takes: {
      things: { type: 'int[][]', label: 'Things [shelf, kilos, euros]', min: 1, max: 10000, least: 1, upTo: 500, most: 6, width: 3 },
      limit: { type: 'int', label: 'Kilos the bag carries', min: 0, max: 10000, most: 8 },
    },
    gives: 'int',
    valid: ({ things }) => (things.every((t) => t[0] <= 50) ? undefined : 'The shelves have numbers from 1 to 50.'),
  },
  examples: [
    { in: { things: [[1, 3, 8], [2, 2, 5], [1, 4, 11], [3, 1, 2], [2, 5, 12]], limit: 7 }, out: 18, why: 'The 11 from shelf 1, the 5 from shelf 2 and the 2 from shelf 3 weigh 4 + 2 + 1 = 7 kilos. The 8 and the 11 would make 19, but both stand on shelf 1.' },
    { in: { things: [[1, 2, 9], [2, 6, 30]], limit: 5 }, out: 9, why: 'The thing on shelf 2 is too heavy. You pass that shelf by, and 3 kilos stay free.' },
    { in: { things: [[4, 3, 7], [4, 3, 9], [4, 2, 6]], limit: 8 }, out: 9, why: 'All three would fit, but they stand on the same shelf. Only the best one comes along.' },
  ],
  hidden: [
    { name: 'Two good things side by side', in: { things: [[1, 2, 6], [1, 2, 5]], limit: 4 }, breaks: 'The usual table for single things. It packs both, although they stand on the same shelf.', catches: ['Forgets the shelves'] },
    { name: 'A shelf of heavy things', in: { things: [[1, 5, 20], [2, 3, 9]], limit: 6 }, breaks: 'Taking something from every shelf. The two things weigh 8 kilos together, so one shelf has to be passed by.', catches: ['Takes something from every shelf'] },
    { name: 'A modest thing leaves room', in: { things: [[1, 2, 7], [1, 4, 8], [2, 2, 6]], limit: 4 }, breaks: 'Keeping only the dearest thing of each shelf. The 8 fills the bag alone, while 7 and 6 fit together.', catches: ['Keeps only the dearest thing of each shelf'] },
    { name: 'The same shelf comes back', in: { things: [[3, 1, 4], [1, 1, 3], [3, 1, 5]], limit: 3 }, breaks: 'Beginning a new shelf whenever the number changes. Shelf 3 comes twice in the list and may still give only one thing.', catches: ['Starts a new shelf whenever the number changes'] },
    { name: 'One thing, a large bag', in: { things: [[2, 2, 5]], limit: 7 }, breaks: 'Filling the row from the light end. The same thing is found again on its own shelf and packed three times.', catches: ['Fills the row from the light end', 'Only looks at a full bag'] },
    { name: 'Good value leaves a gap', in: { things: [[1, 3, 9], [2, 2, 5], [3, 2, 5]], limit: 4 }, breaks: 'Going by euros per kilo. The 9 has the best value, but then 1 kilo stays empty. The two fives are worth 10.', catches: ['Takes the best value per kilo first'] },
    { name: 'The bag carries nothing', in: { things: [[1, 1, 7], [2, 3, 9]], limit: 0 }, breaks: 'Code that always packs at least one thing, or that makes a row without the place for 0 kilos.' },
    { name: 'Largest size, all on one shelf', size: 500, make: (r, n) => ({ things: r.list(n, (i) => [50, i ? r.int(1, 10000) : 10000, r.int(1, 10000)]), limit: 10000 }), want: ({ things }) => Math.max(...things.map((t) => t[2])), breaks: 'Packing several things from one shelf. All 500 stand on shelf 50, so the answer is the dearest one alone.', catches: ['Forgets the shelves', 'Fills the row from the light end'] },
    { name: 'Largest size, room for every shelf', size: 500, make: (r, n) => ({ things: r.list(n, (i) => [1 + (i % 50), r.int(1, 200), r.int(1, 10000)]), limit: 10000 }), want: ({ things }) => { const best = new Map(); for (const [shelf, , euros] of things) best.set(shelf, Math.max(best.get(shelf) ?? 0, euros)); return [...best.values()].reduce((a, b) => a + b) }, breaks: 'Trying every choice: 50 shelves with ten things each. And packing more than one from a shelf, as there is room for it.', catches: ['Forgets the shelves', 'every-choice'] },
    { name: 'Largest size, by chance', size: 500, make: 'random', breaks: 'Choosing by a rule of thumb. 500 things of every weight and worth are mixed in the list, and the bag is far too small for all shelves.', catches: ['Keeps only the dearest thing of each shelf', 'Takes the best value per kilo first', 'every-choice'] },
  ],
  random: (r, n) => (n
    ? { things: r.list(n, () => { const kilos = r.int(50, 1500); return [r.int(1, 50), kilos, Math.max(1, kilos * 3 + r.int(-700, 700))] }), limit: 10000 }
    : { things: r.list(r.int(1, 6), () => [r.int(1, 3), r.int(1, 6), r.int(1, 20)]), limit: r.int(0, 8) }),
  approaches: [{ code: { js: `
function bestBag(things, limit) {
  const shelves = new Map();
  for (const [shelf, kilos, euros] of things) {            //@ group
    if (!shelves.has(shelf)) shelves.set(shelf, []);       //@ group
    shelves.get(shelf).push([kilos, euros]);               //@ group
  }
  const best = new Array(limit + 1).fill(0);               //@ begin
  for (const group of shelves.values()) {
    for (let w = limit; w > 0; w--) {                      //@ weight
      for (const [kilos, euros] of group) {                //@ thing
        if (kilos <= w && best[w - kilos] + euros > best[w]) {   //@ thing
          best[w] = best[w - kilos] + euros;
        }
      }
    }
  }
  return best[limit];                                      //@ end
}
` } }],
}
