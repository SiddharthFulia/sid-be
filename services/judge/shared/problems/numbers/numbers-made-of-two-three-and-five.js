// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['heaps'],
  call: {
    name: 'copyWidths',
    takes: { n: { type: 'int', label: 'How many widths', min: 1, max: 1600, most: 15 } },
    gives: 'int[]',
  },
  examples: [
    { in: { n: 10 }, out: [1, 2, 3, 4, 5, 6, 8, 9, 10, 12], why: '7 and 11 cannot be reached. 6, 10 and 12 can be reached in several ways and still stand there once.' },
    { in: { n: 13 }, out: [1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 18], why: '14 is even, but it is 2 · 7, and no button brings a 7. So it is missing.' },
    { in: { n: 1 }, out: [1], why: 'The picture as it is counts too, with 1 cm.' },
  ],
  cases: [
    { name: 'Up to the first press', in: { n: 2 } },
    { name: 'The first width with two ways', in: { n: 6 } },
    { name: 'The first gap', in: { n: 7 } },
    { name: 'Three ways to 30', in: { n: 18 } },
    { name: 'Up to 60', in: { n: 26 } },
    { name: 'Up to 1,536', in: { n: 100 } },
    { name: 'Up to 16,200', in: { n: 200 } },
  ],
  large: [500, 1600],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.9), n) : r.int(1, 15) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function copyWidths(n) {
  const widths = [1];                        //@ begin
  let two = 0, three = 0, five = 0;
  while (widths.length < n) {
    const a = 2 * widths[two], b = 3 * widths[three], c = 5 * widths[five];
    const best = Math.min(a, b, c);
    widths.push(best);                       //@ next
    if (a === best) two++;                   //@ move
    if (b === best) three++;                 //@ move
    if (c === best) five++;                  //@ move
  }
  return widths;                             //@ end
}
` } }],
}
