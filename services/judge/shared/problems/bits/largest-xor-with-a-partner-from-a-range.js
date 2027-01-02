// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const TOP = 1048575
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : `${xs[0]}`)
const wide = (r, n, size) => r.list(size, () => [r.int(0, TOP), r.int(0, Math.floor(n / 10)), n - 1 - r.int(0, Math.floor(n / 10))])
export default {
  level: 'hard',
  sections: ['search-trees', 'range-queries'],
  call: {
    name: 'highestReadings',
    takes: {
      boxes: { type: 'int[]', label: 'Signal boxes', min: 0, max: TOP, least: 1, upTo: 80000, most: 6 },
      questions: { type: 'int[][]', label: 'Questions: plate, first, last', min: 0, max: TOP, least: 1, upTo: 80000, most: 4 },
    },
    gives: 'int[]',
    valid: ({ boxes, questions }) => {
      for (const q of questions) {
        if (q.length !== 3) return 'A question has three numbers: the plate, the first and the last place.'
        if (q[1] > q[2]) return 'The first place must not lie behind the last one.'
        if (q[2] >= boxes.length) return `The places go from 0 to ${boxes.length - 1}.`
      }
    },
  },
  examples: [
    { in: { boxes: [9, 4, 14, 3, 12], questions: [[6, 0, 4], [6, 1, 3], [10, 2, 2]] }, out: [15, 8, 4], why: 'Plate 6 reads 15, 2, 8, 5 and 10 at the five boxes. Places 1 to 3 have 2, 8 and 5 of these. Plate 10 reads 4 at the 14.' },
    { in: { boxes: [7, 7, 0], questions: [[7, 0, 1], [7, 1, 2], [8, 0, 2]] }, out: [0, 7, 15], why: 'At a box with its own number a plate reads 0. Only the box with 0 disagrees with plate 7.' },
  ],
  hidden: [
    { name: 'One box that agrees', in: { boxes: [0], questions: [[0, 0, 0]] }, breaks: 'A stretch of one box where nothing disagrees. The best is then 0, and −1 or nothing at all would be wrong.' },
    { name: 'The best stands at the start', in: { boxes: [8, 5, 6, 4], questions: [[7, 0, 3], [7, 1, 3], [0, 1, 2]] }, breaks: 'Asking whether the newest box stands behind `first`, not at `first` or behind it. The 8 stands right at the start.', catches: ['Leaves out the first box of the stretch'] },
    { name: 'The best stands at the end', in: { boxes: [5, 6, 4, 8], questions: [[7, 0, 3], [7, 0, 2], [3, 1, 3]] }, breaks: 'Leaving out the last box. Both ends belong to the stretch, and here the 8 stands at the far end.', catches: ['Leaves out the last box of the stretch'] },
    { name: 'The good one comes too early', in: { boxes: [16, 1, 2, 3], questions: [[1, 1, 3], [2, 2, 3], [0, 0, 1]] }, breaks: 'Searching everything up to `last`. The 16 would be the best for each plate, but it stands before two of the stretches.', catches: ['Forgets where the stretch begins'] },
    { name: 'The same number twice', in: { boxes: [12, 3, 12, 3], questions: [[3, 1, 2], [12, 2, 3], [3, 1, 3]] }, breaks: 'Keeping the first box of each kind. A 12 stands at place 0, but the one that counts for places 1 to 2 is the later one.', catches: ['Remembers the first box of a kind, not the newest'] },
    { name: 'The largest number is no help', in: { boxes: [15, 8, 14, 9], questions: [[15, 0, 3], [14, 0, 2], [9, 2, 3]] }, breaks: 'Taking the largest number. Plate 15 reads 0 there, and 7 at the 8.', catches: ['Takes the largest number of the stretch'] },
    { name: 'Far away is not different', in: { boxes: [8, 15, 0], questions: [[7, 0, 1], [8, 1, 2], [16, 0, 2]] }, breaks: 'Taking the number with the largest distance. 15 is 8 away from 7 and reads 8. The 8 is only 1 away and reads 15.', catches: ['Takes the number that is farthest away'] },
    { name: 'The ends come in any order', in: { boxes: [1, 2, 4, 8], questions: [[0, 0, 3], [0, 0, 0], [0, 0, 2], [0, 0, 1]] }, breaks: 'Sorting the questions and then returning the answers sorted as well.', catches: ['Returns the answers in the order of the ends'] },
    { name: 'Only the lever worth most', in: { boxes: [524288, 1048575, 0, 524287], questions: [[1048575, 0, 3], [0, 2, 3], [524288, 0, 1], [524287, 1, 3]] }, breaks: 'Beginning one lever too low. The highest is worth 524,288, and it decides each of these.', catches: ['Leaves out the last box of the stretch', 'Forgets where the stretch begins'] },
    { name: 'Largest size, by chance', size: 80000, make: 'random', breaks: 'Holding the plate to every box. The stretches begin in the first quarter and end in the last one, so they have 60,000 boxes on average.', catches: ['each-box'] },
    { name: 'Largest size, long stretches', size: 80000, make: (r, n) => ({ boxes: r.ints(n, 0, TOP), questions: wide(r, n, n) }), breaks: 'Going through the stretch each time. Almost all boxes belong to every question, which makes almost 6 billion readings.', catches: ['each-box'] },
    { name: 'Largest size, all boxes the same', size: 80000, make: (r, n) => ({ boxes: Array(n).fill(TOP), questions: wide(r, n, n) }), want: ({ questions }) => questions.map(([plate]) => TOP - plate), breaks: 'Hoping that many different numbers are there. Here every box goes the same way down the tree.', catches: ['each-box'] },
    { name: 'Largest size, in order, short stretches', size: 80000, make: (r, n) => ({ boxes: range(0, n).map((i) => i * 10), questions: r.list(n, () => { const a = r.int(0, n - 1); return [r.int(0, TOP), a, Math.min(n - 1, a + r.int(0, 20))] }) }), breaks: 'Missing one of the ends. With at most 21 neighbours in a stretch, every box at its edge matters.', catches: ['Leaves out the first box of the stretch', 'Leaves out the last box of the stretch'] },
  ],
  random: (r, n) => {
    const size = n || r.int(1, 6), top = n ? TOP : r.pick([3, 7, 15])
    return { boxes: r.ints(size, 0, top), questions: r.list(n || r.int(1, 4), () => { const part = n ? size >> 2 : 0, a = r.int(0, part || size - 1), b = r.int(part && size - 1 - part, size - 1); return [r.int(0, top), Math.min(a, b), Math.max(a, b)] }) }
  },
  approaches: [{ code: { js: `
function highestReadings(boxes, questions) {
  const jump = new Int32Array(20 * boxes.length).fill(-1);   //@ begin
  for (let place = 0; place < boxes.length; place++) {
    let old = place - 1;
    for (let lever = 19; lever >= 0 && old >= 0; lever--) {
      const note = jump[20 * old + lever];
      if (((boxes[old] ^ boxes[place]) >> lever) & 1) {
        jump[20 * place + lever] = old;        //@ note
        old = note;
      } else {
        jump[20 * place + lever] = note;       //@ copy
      }
    }
  }
  return questions.map(([plate, first, last]) => {   //@ end
    let at = last;                             //@ start
    for (let lever = 19; lever >= 0; lever--) {
      const note = jump[20 * at + lever];      //@ look
      if (note >= first && !(((boxes[at] ^ plate) >> lever) & 1)) {
        at = note;                             //@ jump
      }
    }
    return boxes[at] ^ plate;                  //@ answer
  });
}
` } }],
}
