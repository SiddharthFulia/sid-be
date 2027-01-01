// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const hanging = (n, on, colour) => ({ above: range(0, n).map((i) => (i ? on(i) : -1)), wish: range(0, n).map(colour) })
export default {
  level: 'easy',
  sections: ['binary-trees'],
  call: {
    name: 'fewestStrokes',
    takes: {
      above: { type: 'int[]', label: 'Bird i hangs on', min: -1, max: 99998, least: 1, upTo: 100000, most: 9 },
      wish: { type: 'int[]', label: 'Wished colour', min: 0, max: 1000, least: 1, upTo: 100000, most: 9 },
    },
    gives: 'int',
    valid({ above, wish }) {
      if (above.length !== wish.length) return 'Both rows need the same length, one entry for each bird.'
      if (above[0] !== -1) return 'Bird 0 hangs on the ceiling, so `above` has to begin with -1.'
      const i = above.findIndex((p, v) => v && (p < 0 || p >= v))
      if (i > 0) return `Bird ${i} has to hang on one of the birds 0 to ${i - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { above: [-1, 0, 0, 1, 1, 2, 2, 4], wish: [1, 1, 3, 1, 2, 3, 0, 1] }, out: 5, why: 'Bird 0 first: everything is 1. Then bird 2 in colour 3, bird 4 in colour 2, bird 6 in white and bird 7 in colour 1. The strokes on 6 and 7 cover what ran down from above.' },
    { in: { above: [-1, 0, 1], wish: [0, 0, 5] }, out: 1, why: 'The two upper birds may stay white. One stroke on the lowest is enough.' },
    { in: { above: [-1, 0, 0, 0], wish: [7, 4, 4, 4] }, out: 4, why: 'Three birds want the same colour, but none of them hangs below another. Each one needs its own stroke.' },
  ],
  hidden: [
    { name: 'One bird that stays white', in: { above: [-1], wish: [0] }, breaks: 'Counting a first stroke in any case. The bird is white already, so the answer is 0.', catches: ['Always dyes the top bird'] },
    { name: 'One bird with a colour', in: { above: [-1], wish: [3] }, breaks: 'Comparing only birds that hang on another one. Nobody is above bird 0, and it still needs its stroke.', catches: ['Forgets the top bird'] },
    { name: 'Two colours by turns', in: { above: [-1, 0, 1, 2], wish: [1, 2, 1, 2] }, breaks: 'Counting the colours. There are two, but each bird differs from the one above, so four strokes are needed.', catches: ['Counts the colours'] },
    { name: 'The same colour far apart', in: { above: [-1, 0, 0, 1, 2], wish: [0, 6, 0, 6, 6] }, breaks: 'One stroke for each colour. Birds 1 and 4 both begin a patch of colour 6, and neither hangs below the other.', catches: ['Counts the colours', 'Counts all birds that are not white'] },
    { name: 'White below a colour', in: { above: [-1, 0, 1], wish: [2, 0, 0] }, breaks: 'Thinking that white needs no stroke. The dye from bird 0 has run over the others, so bird 1 has to be dyed white again.', catches: ['Counts all birds that are not white', 'White needs no stroke'] },
    { name: 'Neighbours in the list', in: { above: [-1, 0, 0, 1, 2], wish: [1, 1, 4, 1, 4] }, breaks: 'Comparing each bird with the one before it in the list. Bird 3 stands after bird 2, but it hangs on bird 1.', catches: ['Compares with the bird before it in the list'] },
    { name: 'Everything white', in: { above: [-1, 0, 0, 1], wish: [0, 0, 0, 0] }, breaks: 'A count that begins at 1. Nothing has to be done here.', catches: ['Always dyes the top bird'] },
    { name: 'Largest size, two colours by turns', size: 100000, make: (r, n) => hanging(n, (i) => i - 1, (i) => 1 + (i % 2)), want: ({ above: { length: n } }) => n, breaks: 'Dyeing each branch bird by bird: 100,000 strokes, with 50,000 birds each on average. A recursion would go 100,000 birds deep.', catches: ['dye-from-the-top', 'Counts the colours'] },
    { name: 'Largest size, patches on a long thread', size: 100000, make: (r, n) => hanging(n, (i) => Math.max(0, i - 1 - (i % 7 ? 0 : 1)), (i) => Math.floor(i / 3) % 5), breaks: 'Long branches again. Patches of three birds follow each other down the thread, with side birds in between.', catches: ['dye-from-the-top'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => { const above = [-1], wish = [r.int(0, 1000)]; for (let i = 1; i < n; i++) { above.push(r.int(0, i - 1)); wish.push(r.chance(0.5) ? wish[above[i]] : r.int(0, 1000)) } return { above, wish } }, breaks: 'A wide tree in many colours, where about half of the birds look like the one above.', catches: ['Compares with the bird before it in the list', 'Counts all birds that are not white'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5), top = r.int(1, 3), above = [-1], wish = [r.int(0, top)], like = r.int(0, 2) / 3
    for (let i = 1; i < n; i++) { above.push(r.int(near ? Math.max(0, i - 3) : 0, i - 1)); wish.push(r.chance(like) ? wish[above[i]] : r.int(0, top)) }
    return { above, wish }
  },
  worst: (n) => hanging(n, (i) => i - 1, (i) => 1 + (i % 2)),
  approaches: [{ code: { js: `
function fewestStrokes(above, wish) {
  let strokes = wish[0] !== 0 ? 1 : 0;            //@ begin
  for (let bird = 1; bird < wish.length; bird++) {
    if (wish[bird] !== wish[above[bird]]) {       //@ look
      strokes++;                                  //@ count
    }
  }
  return strokes;                                 //@ end
}
` } }],
}
