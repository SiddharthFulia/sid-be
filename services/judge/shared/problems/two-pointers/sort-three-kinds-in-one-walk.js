// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['arrays', 'sorting'],
  call: {
    name: 'sortBelt',
    takes: { belt: { type: 'int[]', label: 'Belt', min: 0, max: 2, least: 1, upTo: 100000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { belt: [1, 2, 0, 2, 1, 0, 0, 1] }, out: [0, 0, 0, 1, 1, 1, 2, 2], why: 'Three boxes of glass, three of paper and two of metal, each kind together.' },
    { in: { belt: [2, 0, 2, 0] }, out: [0, 0, 2, 2], why: 'There is no paper here. Glass and metal then stand next to each other.' },
    { in: { belt: [2, 2, 1, 1, 0] }, out: [0, 1, 1, 2, 2], why: 'The one box of glass has to get past all the others.' },
  ],
  cases: [
    { name: 'One box', in: { belt: [1] } },
    { name: 'Only metal', in: { belt: [2, 2, 2] } },
    { name: 'In order already', in: { belt: [0, 0, 1, 2, 2] } },
    { name: 'In the opposite order', in: { belt: [2, 2, 1, 1, 0, 0] } },
    { name: 'Two boxes to swap', in: { belt: [1, 0] } },
    { name: 'No glass', in: { belt: [2, 1, 2, 1, 1] } },
    { name: 'No metal', in: { belt: [1, 0, 1, 1, 0] } },
    { name: 'Glass comes back from the end', in: { belt: [1, 2, 1, 0] } },
    { name: 'Metal comes back from the end', in: { belt: [2, 0, 1, 2, 2] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 10)) {
    const [glass, paper] = r.pick([[0.33, 0.66], [0.33, 0.66], [0.1, 0.5], [0.5, 0.9]])
    return { belt: r.list(n, () => { const x = r.int(0, 99) / 100; return x < glass ? 0 : x < paper ? 1 : 2 }) }
  },
  worst: (n) => ({ belt: range(0, n).map((i) => 2 - Math.floor((3 * i) / n)) }),
  approaches: [{ code: { js: `
function sortBelt(belt) {
  let low = 0, i = 0, high = belt.length - 1;       //@ begin
  while (i <= high) {
    if (belt[i] === 0) {                            //@ glass
      [belt[i], belt[low]] = [belt[low], belt[i]];  //@ glass
      low++;                                        //@ glass
      i++;                                          //@ glass
    } else if (belt[i] === 2) {                     //@ metal
      [belt[i], belt[high]] = [belt[high], belt[i]];   //@ metal
      high--;                                       //@ metal
    } else {
      i++;                                          //@ paper
    }
  }
  return belt;                                      //@ end
}
` } }],
}
