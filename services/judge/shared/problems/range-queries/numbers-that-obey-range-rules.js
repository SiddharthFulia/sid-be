// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const ALL = 2 ** 20 - 1
const level = (length) => 31 - Math.clz32(length)
function commonOf(row) {
  const table = [row]
  for (let half = 1; 2 * half <= row.length; half *= 2) { const t = table.at(-1); table.push(range(0, t.length - half).map((i) => t[i] & t[i + half])) }
  return (first, last) => { const k = level(last - first + 1); return table[k][first] & table[k][last + 1 - 2 ** k] }
}
const fits = (row, notes) => { const common = commonOf(row); return notes.every(([first, last, want]) => common(first, last) === want) }
const fullRow = (r, n) => r.list(n, () => ALL ^ (1 << level(Math.floor(n / r.int(1, n)))))
const notesFor = (row, stretches) => { const common = commonOf(row); return stretches.map(([a, b]) => [a, b, common(a, b)]) }
const pair = (r, n) => [r.int(0, n - 1), r.int(0, n - 1)].sort((a, b) => a - b)
const many = (n) => Math.max(2, Math.floor(n * 1.875))
export default {
  level: 'hard',
  sections: ['bits'],
  call: {
    name: 'stallsFromNotes',
    takes: {
      stalls: { type: 'int', label: 'How many stalls', min: 1, max: 80000, least: 1, upTo: 80000, most: 8 },
      notes: { type: 'int[][]', label: 'Notes (first, last, common)', min: 0, max: ALL, least: 1, upTo: 150000, most: 5 },
    },
    gives: 'int[]',
    valid({ stalls, notes }) {
      for (const note of notes) {
        if (note.length !== 3) return 'A note has three numbers: the first stall, the last stall and what they have in common.'
        if (note[0] > note[1]) return 'The first stall of a note comes before the last one, or is the same.'
        if (note[1] >= stalls) return `The stalls go from 0 to ${stalls - 1}.`
      }
      return undefined
    },
  },
  same: (got, want, { stalls, notes }) => {
    if (want.length === 0 || got.length === 0) return got.length === want.length
    return got.length === stalls && got.every((x) => Number.isInteger(x) && x >= 0 && x <= ALL) && fits(got, notes)
  },
  examples: [
    { in: { stalls: 6, notes: [[0, 2, 5], [2, 4, 3], [4, 5, 2]] }, out: [5, 5, 7, 3, 3, 2], why: 'Stall 2 is in two notes and has the kinds of both: 5 and 3 together are 7. The stalls 4 and 5 share only kind 1, as the last note says. Other rows are right as well.' },
    { in: { stalls: 4, notes: [[0, 1, 6], [2, 3, 6], [1, 2, 2]] }, out: [], why: 'By the first two notes stalls 1 and 2 both had kind 2. But the third says that this kind was missing in one of them.' },
    { in: { stalls: 3, notes: [[1, 1, 9]] }, out: [0, 9, 0], why: 'Nothing is known about the stalls 0 and 2. They may as well have been empty.' },
  ],
  hidden: [
    { name: 'One stall', in: { stalls: 1, notes: [[0, 0, ALL]] }, breaks: 'A table or a tree that needs two stalls. Here one stall has all 20 kinds.' },
    { name: 'Two notes over the same stalls', in: { stalls: 3, notes: [[1, 2, 6], [0, 2, 4]] }, breaks: 'Writing a note over what stood there. Stalls 1 and 2 need the 6 and the 4, and the 6 stands in the first note.', catches: ['A later note replaces an earlier one'] },
    { name: 'The notes contradict each other', in: { stalls: 4, notes: [[1, 3, 6], [1, 3, 4]] }, breaks: 'Returning a row without looking at the notes once more. By the first note all share kind 1, by the second they do not.', catches: ['Never looks at the notes again'] },
    { name: 'Broken by a later note', in: { stalls: 2, notes: [[0, 1, 1], [0, 0, 3], [1, 1, 3]] }, breaks: 'Checking a note as soon as it is written down. The first one is right then, and two notes later it is not.', catches: ['Checks each note right after writing it'] },
    { name: 'One stall has more than the others', in: { stalls: 3, notes: [[0, 2, 1], [1, 1, 5]] }, breaks: 'Giving up because stall 1 has a kind that the long note does not name. It is enough that another stall lacks it.', catches: ['Allows no stall more than a note names'] },
    { name: 'What is missing is missing inside', in: { stalls: 3, notes: [[0, 0, 2], [2, 2, 2], [0, 2, 0]] }, breaks: 'Comparing only the first and the last stall of a note. Both have kind 1, but the one between them does not.', catches: ['Looks only at both ends'] },
    { name: 'A note that ends at the last stall', in: { stalls: 4, notes: [[0, 3, 7], [2, 3, 7]] }, breaks: 'Stopping before the last stall of a note. Stall 3 has to have all three kinds.', catches: ['Leaves out the last stall of a note'] },
    { name: 'Two notes that add up', in: { stalls: 4, notes: [[0, 3, 2], [0, 1, 6], [2, 3, 6]] }, breaks: 'Being sure of the first note too early. Each half gets kind 2 later, so in the end all four stalls share it.', catches: ['Checks each note right after writing it'] },
    { name: 'Nothing in common', in: { stalls: 2, notes: [[0, 1, 0]] }, breaks: 'Starting with full stalls and taking goods away only where a note names some.' },
    { name: 'The last of the twenty kinds', in: { stalls: 5, notes: [[1, 4, 1], [0, 4, 524289]] }, breaks: 'Looking at 19 kinds only. The second note wants kind 19 in all stalls, and the first one denies it for four of them.', catches: ['Checks each note right after writing it'] },
    { name: 'Three thousand stalls, by chance', size: 3000, make: 'random', breaks: 'Any slip at the ends of a stretch. 5,625 notes of every length.', catches: ['Looks only at both ends', 'Leaves out the last stall of a note'] },
    { name: 'Largest size, short notes', size: 80000, make: (r, n) => ({ stalls: n, notes: notesFor(r.list(n, () => r.int(0, ALL) | r.int(0, ALL)), r.list(many(n), () => { const a = r.int(0, n - 1); return [a, Math.min(n - 1, a + r.int(0, 9))] })) }), breaks: 'Leaving a gap between two neighbouring notes. Nearly every stall is in several short ones.', catches: ['A later note replaces an earlier one'] },
    { name: 'Largest size, notes of every length', size: 80000, make: 'random', breaks: 'Writing each note into every stall of its stretch. That is 27,000 stalls on average, for 150,000 notes.', catches: ['stall-by-stall: python, js, cpp'], near: ['stall-by-stall: java'] },
    { name: 'Largest size, nearly the whole row', size: 80000, make: (r, n) => ({ stalls: n, notes: notesFor(fullRow(r, n), r.list(many(n), () => [r.int(0, n >> 3), r.int(n - 1 - (n >> 3), n - 1)])) }), breaks: 'Walking along 70,000 stalls for every note, once to write and once to check.', catches: ['stall-by-stall'] },
    { name: 'Largest size, the last note is wrong', size: 80000, make: (r, n) => { const notes = notesFor(fullRow(r, n).map((x) => x | 524288), r.list(many(n) - 1, () => pair(r, n))), [a, b, common] = notes[0]; return { stalls: n, notes: [...notes, [a, b, common ^ 524288]] } }, want: () => [], breaks: 'Trusting the notes after checking many of them. Only the last of 150,000 cannot be true.', catches: ['stall-by-stall: python, js, cpp', 'Never looks at the notes again'], near: ['stall-by-stall: java'] },
  ],
  random: (r, n = 0) => {
    if (n) return { stalls: n, notes: notesFor(fullRow(r, n), r.list(many(n), () => pair(r, n))) }
    const stalls = r.int(1, 7), notes = notesFor(r.list(stalls, () => r.int(0, 7) | r.int(0, 7)), r.list(r.int(1, 5), () => pair(r, stalls)))
    if (r.int(0, 2) === 0) r.pick(notes)[2] ^= 1 << r.int(0, 2)
    return { stalls, notes }
  },
  worst: (n) => ({ stalls: n, notes: range(0, many(n)).map((i) => [i % (n >> 3 || 1), n - 1 - ((i * 3) % (n >> 3 || 1)), ALL]) }),
  approaches: [{ code: { js: `
function stallsFromNotes(stalls, notes) {
  const level = (length) => 31 - Math.clz32(length), levels = level(stalls) + 1;
  const must = Array.from({ length: levels }, () => new Array(stalls).fill(0));  //@ table
  for (const [first, last, common] of notes) {
    const k = level(last - first + 1);                           //@ note
    must[k][first] |= common;                                    //@ note
    must[k][last + 1 - (1 << k)] |= common;                      //@ note
  }
  for (let k = levels - 1; k > 0; k--) {                         //@ rows
    const half = 1 << (k - 1);                                   //@ rows
    for (let i = 0; i + 2 * half <= stalls; i++) {               //@ rows
      must[k - 1][i] |= must[k][i];                              //@ hand
      must[k - 1][i + half] |= must[k][i];                       //@ hand
    }
  }
  const share = [must[0]];                                       //@ shared
  for (let k = 1; k < levels; k++) {
    const below = share[k - 1], half = 1 << (k - 1), row = new Array(stalls).fill(0);  //@ up
    for (let i = 0; i + 2 * half <= stalls; i++) row[i] = below[i] & below[i + half];  //@ up
    share.push(row);                                             //@ up
  }
  for (const [first, last, common] of notes) {
    const k = level(last - first + 1);                           //@ check
    const both = share[k][first] & share[k][last + 1 - (1 << k)];  //@ check
    if (both !== common) return [];                              //@ check refuse
  }
  return must[0];                                                //@ answer
}
` } }],
}
