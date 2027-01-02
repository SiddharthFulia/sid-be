// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const from = (first, last) => (first === last ? `cell ${first}` : `cells ${first} to ${last}`)
export default {
  level: 'medium',
  sections: ['linked-lists', 'arrays'],
  call: {
    name: 'finalColours',
    takes: {
      n: { type: 'int', label: 'Cells', min: 1, max: 200000, most: 9 },
      strokes: { type: 'int[][]', label: 'Strokes: first, last, colour', min: 0, max: 1000000, least: 0, upTo: 200000, most: 6 },
    },
    gives: 'int[]',
    valid({ n, strokes }) {
      for (const s of strokes) {
        if (s.length !== 3) return 'Strokes: each one needs three numbers, first, last and colour.'
        if (s[0] > s[1]) return `Strokes: ${s[0]} to ${s[1]} ends before it begins.`
        if (s[1] >= n) return `Strokes: there is no cell ${s[1]}. The last one is ${n - 1}.`
        if (s[2] < 1) return 'Strokes: 0 stands for white, so a colour has to be at least 1.'
      }
    },
  },
  examples: [
    { in: { n: 7, strokes: [[1, 4, 3], [3, 6, 8], [1, 2, 5], [4, 4, 2]] }, out: [0, 5, 5, 8, 2, 8, 8], why: 'Colour 3 is gone completely: 5 covers cells 1 and 2, and 8 covers 3 and 4. The last stroke puts a 2 onto cell 4, in the middle of the 8. Cell 0 stays white.' },
    { in: { n: 3, strokes: [[0, 2, 7], [0, 2, 4]] }, out: [4, 4, 4], why: 'The second stroke covers the whole first one.' },
  ],
  hidden: [
    { name: 'No stroke at all', in: { n: 3, strokes: [] }, breaks: 'Looking for the last stroke when there is none. The banner stays white, so the answer is three times 0.', catches: ['Writes −1 for white'] },
    { name: 'One cell', in: { n: 1, strokes: [[0, 0, 6]] }, breaks: 'Stopping before `last`. A stroke from 0 to 0 paints one cell.', catches: ['Leaves out the last cell'] },
    { name: 'The first one underneath', in: { n: 4, strokes: [[0, 3, 1], [1, 2, 9]] }, breaks: 'Leaving painted cells alone while going forwards. Then the first stroke wins, and not the last.', catches: ['Lets the first stroke win'] },
    { name: 'A small number on top', in: { n: 4, strokes: [[0, 2, 9], [2, 3, 1]] }, breaks: 'Comparing colours instead of times. 1 came after 9, so cell 2 shows 1.', catches: ['Lets the largest colour win'] },
    { name: 'Both ends are covered', in: { n: 5, strokes: [[0, 4, 3], [0, 1, 7], [4, 4, 8]] }, breaks: 'Skipping a stroke when both of its ends have a colour. Between them cells 2 and 3 are still free.', catches: ['Skips a stroke when its ends are painted'] },
    { name: 'A gap in the middle', in: { n: 6, strokes: [[1, 5, 4], [0, 2, 6], [4, 5, 9]] }, breaks: 'Taking a stroke for hidden because something lies on its beginning and its end. Cell 3 still shows the 4 of the first one.', catches: ['Skips a stroke when its ends are painted'] },
    { name: 'The same stroke again', in: { n: 4, strokes: [[1, 3, 2], [1, 3, 5], [1, 3, 2]] }, breaks: 'Jumping behind the last cell. The stroke touches the end of the banner, and the second time nothing is free there.' },
    { name: 'Largest size, from end to end', size: 200000, make: (r, n) => ({ n, strokes: range(0, n).map((s) => [0, n - 1, s === n - 1 ? 1000000 : r.int(1, 1000000)]) }), want: ({ n }) => Array(n).fill(1000000), breaks: 'Painting each stroke. All 200,000 go over the whole banner, and only the last one is seen.', catches: ['paint-it-all'] },
    { name: 'Largest size, long ones and then dots', size: 200000, make: (r, n) => { const half = n >> 1, dots = r.shuffle(range(0, n)).slice(0, n - half); return { n, strokes: [...range(0, half).map(() => [0, n - 1, r.int(1, 1000000)]), ...dots.map((i) => [i, i, r.int(1, 1000000)])] } }, breaks: 'Going backwards, but cell by cell. The dots fill half of the banner, and then 100,000 long strokes walk over what is painted already.', catches: ['paint-it-all', 'Leaves out the last cell'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Painting each stroke. On average one covers a third of the banner, and that makes more than 13 billion cells.', catches: ['paint-it-all', 'Lets the largest colour win'] },
  ],
  random(r, size) {
    const n = size ?? r.int(1, 9), top = size ? 1000000 : 9
    return { n, strokes: r.list(size ?? r.int(0, 6), () => { const a = r.int(0, n - 1), b = r.int(0, n - 1); return [Math.min(a, b), Math.max(a, b), r.int(1, top)] }) }
  },
  worst: (n) => ({ n, strokes: range(0, n).map((s) => [s >> 1, n - 1 - ((s * 7) % Math.max(1, n >> 2)), s + 1]) }),
  approaches: [{ code: { js: `
function finalColours(n, strokes) {
  const cells = new Array(n).fill(0);                        //@ begin
  const next = Array.from({ length: n + 1 }, (_, i) => i);   //@ begin
  const free = (i) => {
    while (next[i] !== i) {                                  //@ search
      next[i] = next[next[i]];                               //@ search
      i = next[i];                                           //@ search
    }
    return i;                                                //@ search
  };
  for (let s = strokes.length - 1; s >= 0; s--) {            //@ back
    const [first, last, colour] = strokes[s];                //@ back
    for (let i = free(first); i <= last; i = free(i)) {      //@ search
      cells[i] = colour;                                     //@ paint
      next[i] = i + 1;                                       //@ paint
    }
  }
  return cells;                                              //@ end
}
` } }],
}
