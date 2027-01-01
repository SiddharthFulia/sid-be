// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const notesOf = (trail) => trail.map((_, i) => [trail[i - 1] ?? 0, trail[i + 1] ?? 0])
export default {
  level: 'medium',
  sections: ['linked-lists'],
  call: {
    name: 'orderHuts',
    takes: { notes: { type: 'int[][]', label: 'Notes: hut before, hut after', min: 0, max: 1000000, least: 2, upTo: 100000, most: 8 } },
    gives: 'int[]',
    valid: ({ notes }) => {
      const no = 'These notes do not come from one trail.'
      if (notes.some((note) => note.length !== 2)) return 'Each note needs two numbers: the hut before and the hut after.'
      const jump = new Map(notes), later = new Set(notes.map(([, after]) => after)), starts = notes.filter(([before]) => !later.has(before))
      if (jump.size !== notes.length || starts.length !== 1 || !jump.has(0)) return no
      const trail = [starts[0][0], jump.get(0)]
      while (trail.length < notes.length) trail.push(jump.get(trail.at(-2)) ?? 0)
      return new Set(trail).size === notes.length && !trail.includes(0) && trail.every((_, i) => jump.get(trail[i - 1] ?? 0) === (trail[i + 1] ?? 0)) ? undefined : no
    },
  },
  examples: [
    { in: { notes: [[15, 8], [40, 27], [62, 40], [0, 15], [8, 0]] }, out: [62, 15, 40, 8, 27], why: 'The note with 62 and 40 is from the hut between them, and that is 15. The note with 15 and 8 is from 40. All five notes fit this order.' },
    { in: { notes: [[0, 3], [8, 0]] }, out: [8, 3], why: 'The first hut has none before it and 3 after it. The second one has 8 before it and none after it.' },
    { in: { notes: [[0, 5], [6, 3], [9, 2], [14, 0], [5, 6], [2, 14]] }, out: [9, 5, 2, 6, 14, 3], why: 'Hut 5 is the second one, because it is on the note of the first. Hut 9 never comes after another one, so it is the first.' },
  ],
  hidden: [
    { name: 'Two huts', in: { notes: [[17, 0], [0, 4]] }, breaks: 'Taking the notes as they lie. Here the note of the last hut comes first.', catches: ['Takes the notes to be in order'] },
    { name: 'Two huts, the largest number', in: { notes: [[0, 1000000], [1, 0]] }, breaks: 'Beginning with a number that stands on one note only. On a trail of two that is true for both.', catches: ['Begins with a number that stands on one note'] },
    { name: 'Three huts', in: { notes: [[0, 6], [9, 4], [6, 0]] }, breaks: 'Reading the rest from the back. From the 0 at the far end you come to 6 again, and 9 and 4 are never found.', catches: ['Reads the rest from the back', 'Writes the huts two at a time'] },
    { name: 'Four huts in order', in: { notes: [[0, 2], [1, 3], [2, 4], [3, 0]] }, breaks: 'Putting one half after the other. The halves 1, 3 and 2, 4 have to be woven together.', catches: ['Puts one half after the other'] },
    { name: 'The last hut comes up early', in: { notes: [[7, 9], [6, 0], [8, 2], [0, 5], [2, 6], [5, 7]] }, breaks: 'Beginning with the 9. It stands on one note only, but after another hut: it is the last one, not the first.', catches: ['Begins with a number that stands on one note'] },
    { name: 'Seven huts, largest first', in: { notes: [[40, 20], [70, 50], [20, 0], [0, 60], [30, 10], [60, 40], [50, 30]] }, breaks: 'Writing two huts in each round. With seven the last one is left over and forgotten.', catches: ['Writes the huts two at a time', 'Reads the rest from the back'] },
    { name: 'Largest size, mixed by chance', size: 100000, make: 'random', breaks: 'Reading all notes again for each place: 10 billion looks.', catches: ['read-all-notes', 'Puts one half after the other'] },
    { name: 'Largest size, last note first', size: 100000, make: 'worst', want: ({ notes }) => range(1, notes.length + 1), breaks: 'Searching all the notes each time. The very first one you need, with 0 before, is the last of 100,000.', catches: ['read-all-notes', 'Takes the notes to be in order'] },
    { name: 'One less, an odd number', size: 99999, make: (r, n) => ({ notes: r.shuffle(notesOf(range(1, n + 1).map((i) => i * 10))) }), want: ({ notes }) => range(1, notes.length + 1).map((i) => i * 10), breaks: 'The same as with seven huts, among many: the last hut is number 999,990 and belongs to the longer half.', catches: ['read-all-notes', 'Writes the huts two at a time', 'Reads the rest from the back'] },
  ],
  random: (r, n = r.int(2, 8)) => {
    const room = n > 8 ? Math.floor(1000000 / n) : 9
    return { notes: r.shuffle(notesOf(r.shuffle(r.list(n, (i) => i * room + r.int(1, room))))) }
  },
  worst: (n) => ({ notes: notesOf(range(1, n + 1)).reverse() }),
  approaches: [{ code: { js: `
function orderHuts(notes) {
  const n = notes.length, trail = new Array(n).fill(0);   //@ begin
  const jump = new Map(), later = new Set();              //@ begin
  for (const [before, after] of notes) {                  //@ link
    jump.set(before, after);                              //@ link
    later.add(after);                                     //@ link
  }
  let hut = 0;
  for (let i = 1; i < n; i += 2) {                        //@ odd
    hut = jump.get(hut);                                  //@ odd
    trail[i] = hut;                                       //@ odd
  }
  for (const [before] of notes) {                         //@ first
    if (!later.has(before)) hut = before;                 //@ first
  }
  trail[0] = hut;                                         //@ first
  for (let i = 2; i < n; i += 2) {                        //@ even
    hut = jump.get(hut);                                  //@ even
    trail[i] = hut;                                       //@ even
  }
  return trail;                                           //@ end
}
` } }],
}
