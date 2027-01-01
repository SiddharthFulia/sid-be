// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const notesOf = (row) => {
  const notes = Array(row.length).fill(-1), open = []
  row.forEach((h, i) => { while (open.length && row[open.at(-1)] < h) notes[open.pop()] = i; open.push(i) })
  return notes
}
const fits = (row, notes) => {
  const seen = new Set(row)
  return row.length === notes.length && seen.size === row.length && row.every((h) => Number.isInteger(h) && h > 0 && h <= row.length) && notesOf(row).every((x, i) => x === notes[i])
}
export default {
  level: 'hard',
  sections: ['graph-search'],
  call: {
    name: 'rowFromNotes',
    takes: { notes: { type: 'int[]', label: 'Place of the first taller one', min: -1, max: 199999, least: 1, upTo: 200000, most: 8 } },
    gives: 'int[]',
    valid({ notes }) {
      const i = notes.findIndex((g, k) => g !== -1 && (g <= k || g >= notes.length))
      return i < 0 ? undefined : `The note at place ${i} has to be -1 or a place further to the right, at most ${notes.length - 1}.`
    },
  },
  examples: [
    { in: { notes: [3, 2, 3, -1, 5, -1, -1] }, out: [6, 4, 5, 7, 2, 3, 1], why: 'The pupil with 4 sees the 5 next door, the 5 and the 6 see the 7. Behind the 7 nobody is taller than it. The row 4, 2, 3, 7, 1, 6, 5 would fit as well.' },
    { in: { notes: [2, 3, -1, -1] }, out: [], why: 'The first pupil sees place 2, so the second one is smaller than the first, and place 2 is taller than both. Then the second pupil would have to note 2 as well, not 3.' },
    { in: { notes: [1, -1, -1, -1] }, out: [3, 4, 2, 1], why: 'From the second pupil on nobody sees a taller one, so there the heights fall. The first one is smaller than the second. With 2, 4, 3, 1 or 1, 4, 3, 2 the notes are true as well.' },
  ],
  same: (got, want, { notes }) => (want.length ? Array.isArray(got) && fits(got, notes) : Array.isArray(got) && !got.length),
  hidden: [
    { name: 'A single pupil', in: { notes: [-1] }, breaks: 'Expecting at least one taller pupil. One alone sees nobody and gets the height 1.' },
    { name: 'Two who see the same one', in: { notes: [2, 2, -1] }, breaks: 'Giving the larger height to the one who stands nearer. The first of the two looks past the second, so the first is taller.', catches: ['Serves the later ones with the same note first'] },
    { name: 'The near one is the tallest', in: { notes: [3, 2, 3, 4, -1] }, breaks: 'Believing that whoever looks far is tall. Place 3, counted from 0, looks only one place far and is taller than the first pupil.', catches: ['Takes a far look for a tall pupil'] },
    { name: 'Nobody taller, but hidden', in: { notes: [4, -1, 4, 4, -1] }, breaks: 'Taking the -1 for a small number. The second pupil stands between the first and a taller one, so there is a taller one for the second too.', catches: ['Takes -1 for a place near by', 'Hands out heights and never checks'] },
    { name: 'Crossing far apart', in: { notes: [3, 2, 4, 4, -1] }, breaks: 'Comparing each note only with the one next to it. The first and the third note cross, and the short one between them hides it.', catches: ['Compares only neighbouring notes', 'Hands out heights and never checks'] },
    { name: 'Smaller and smaller', in: { notes: [-1, -1, -1, -1] }, breaks: 'Allowing only one pupil without a taller one. Here all four see nobody, and the heights are 4, 3, 2, 1.', catches: ['Allows only one pupil who sees nobody', 'Serves the later ones with the same note first'] },
    { name: 'Two families behind each other', in: { notes: [2, 2, 5, 4, 5, -1] }, breaks: 'Mixing up two things: a pupil is smaller than the one it sees, and taller than all between, also those who see somebody else.', catches: ['Serves the later ones with the same note first', 'Takes a far look for a tall pupil'] },
    { name: 'One wrong note at the end', in: { notes: [1, 2, 3, 5, -1, -1] }, breaks: 'Stopping the check too early. All is well up to the last pupil but one. A taller one stands right behind, and still the note says -1.', catches: ['Takes -1 for a place near by'] },
    { name: 'Crossing behind a good part', in: { notes: [-1, 5, 3, 6, 5, 6, -1] }, breaks: 'Comparing neighbours only, or not at all. Place 3, counted from 0, stands under the arrow that ends at 5 and still looks on to 6.', catches: ['Compares only neighbouring notes', 'Hands out heights and never checks'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => ({ notes: notesOf(r.shuffle(range(1, n + 1))) }), breaks: 'Small mistakes with the order among pupils who see the same one. Arrows of every length are nested in each other here.', catches: ['Serves the later ones with the same note first', 'Takes a far look for a tall pupil', 'Allows only one pupil who sees nobody'] },
    { name: 'Largest size, a wrong note at the end', size: 200000, make: (r, n) => ({ notes: [...range(1, n - 2), n - 1, -1, -1] }), want: () => [], breaks: 'Trusting the notes. 199,999 of them are fine, only the pupil before the last one cannot have noted -1.', catches: ['Hands out heights and never checks', 'Takes -1 for a place near by'] },
    { name: 'Largest size, two long arrows cross', size: 200000, make: (r, n) => { const h = n >> 1; return { notes: [h, ...Array(h - 2).fill(h - 1), ...Array(n - h).fill(n - 1), -1] } }, want: () => [], breaks: 'Comparing each note only with its neighbour. The first arrow and the one from the middle cross, with 99,998 pupils between them.', catches: ['Compares only neighbouring notes', 'Hands out heights and never checks'] },
    { name: 'Largest size, all see the last one', size: 200000, make: (r, n) => ({ notes: [...Array(n - 1).fill(n - 1), -1] }), want: ({ notes: { length: n } }) => [...range(1, n).reverse(), n], breaks: 'The order among 199,999 pupils who all noted the same place. From left to right they have to get smaller.', catches: ['Serves the later ones with the same note first'] },
    { name: 'Largest size, each sees the next', size: 200000, make: 'worst', want: ({ notes }) => range(1, notes.length + 1), breaks: 'Searching for the tallest again and again from the left, 20 billion looks. Or a function that calls itself, 200,000 levels deep.', catches: ['split-at-the-tallest'] },
  ],
  random: (r, n = r.int(1, 8)) => {
    const notes = notesOf(r.shuffle(range(1, n + 1)))
    if (n > 1 && n <= 8 && r.chance(0.4)) {
      const i = r.int(0, n - 2)
      notes[i] = r.chance(0.3) ? -1 : r.int(i + 1, n - 1)
    }
    return { notes }
  },
  worst: (n) => ({ notes: [...range(1, n), -1] }),
  approaches: [{ code: { js: `
function rowFromNotes(notes) {
  const n = notes.length;
  const goals = notes.map((g) => (g < 0 ? n : g));   //@ begin
  const begin = [...notes.keys(), 0];            //@ begin
  const stack = [];                              //@ begin
  for (let i = 0; i < n; i++) {
    while (stack.length && goals[stack.at(-1)] === i) {
      begin[i] = begin[stack.pop()];             //@ close
    }
    if (stack.length && goals[stack.at(-1)] < goals[i]) {   //@ cross
      return [];                                 //@ none
    }
    stack.push(i);                               //@ open
  }

  const row = Array(n + 1).fill(n + 1);          //@ top
  for (let i = n - 1; i >= 0; i--) {
    const goal = goals[i];                       //@ count
    row[i] = row[goal] - 1 - (begin[i] - begin[goal]);   //@ count
  }
  return row.slice(0, n);                        //@ done
}
` } }],
}
