// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const upTo = (xs) => xs.map((_, i) => Math.min(...xs.slice(0, i + 1)))
export default {
  level: 'very hard',
  sections: ['heaps', 'dp-advanced'],
  call: {
    name: 'fewestBarrows',
    takes: { heights: { type: 'int[]', label: 'Heights in centimetres', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { heights: [2, 6, 4, 1, 3, 5] }, out: 6, why: 'Lower the 6 to 3 and the 4 to 3, and raise the 1 to 3: 3 + 1 + 2 = 6. Then the heights are 2, 3, 3, 3, 3, 5.' },
    { in: { heights: [1, 4, 4, 7] }, out: 0, why: 'No terrace is lower than the one before it, so there is nothing to do.' },
    { in: { heights: [8, 3] }, out: 5, why: 'The two have to meet somewhere between 3 and 8. Wherever that is, it takes 5 barrows.' },
  ],
  hidden: [
    { name: 'A single terrace at 0', in: { heights: [0] }, breaks: 'Code that always compares with a terrace before it. Here is none, and nothing has to be done.' },
    { name: 'Equal neighbours', in: { heights: [3, 3, 5, 5, 5] }, breaks: 'Asking for a real step up between neighbours. The same height is allowed.', catches: ['Wants each terrace to be higher'] },
    { name: 'Down all the way', in: { heights: [9, 7, 4, 2] }, breaks: 'Raising everything to the 9 or lowering everything to the 2, which takes 14 each time. Meeting in the middle takes 10.', catches: ['Only raises', 'All up or all down', 'Adds up the falls'] },
    { name: 'One high terrace at the front', in: { heights: [9, 1, 1, 1] }, breaks: 'Only raising. That would lift three terraces by 8 instead of lowering one.', catches: ['Only raises'] },
    { name: 'One low terrace at the end', in: { heights: [4, 4, 4, 1] }, breaks: 'Lowering all terraces that are in the way. It is cheaper to raise the last one.' },
    { name: 'Two high, two low', in: { heights: [9, 9, 1, 3] }, breaks: 'Counting each fall once. The one from 9 to 1 concerns two terraces on each side.', catches: ['Adds up the falls'] },
    { name: 'A hill and a valley', in: { heights: [5, 3, 1, 2, 4] }, breaks: 'A single pin for each terrace. When 2 comes, a pin is missing at 3 and the last barrow is forgotten.', catches: ['Sets too few pins'] },
    { name: 'Two hundred terraces', make: (r) => ({ heights: r.ints(200, 0, 40) }), breaks: 'Small mistakes that only show on a longer list, with many equal heights among them.', catches: ['Sets too few pins', 'All up or all down', 'Wants each terrace to be higher'] },
    { name: 'Two thousand high terraces', make: (r) => ({ heights: r.ints(2000, 0, 1000000000) }), breaks: 'A sum in 32 bits. About 500 billion barrows are needed.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, by chance', make: 'random', size: 100000, breaks: 'A table over all heights that occur. Nearly 100,000 different ones meet 100,000 terraces.', catches: ['table-of-heights'] },
    { name: 'Largest size, falling', make: 'worst', size: 100000, want: () => 25000000000000, breaks: 'A sorted list instead of a heap. Every new height belongs to its very beginning, and all others have to move.', catches: ['table-of-heights'] },
    { name: 'Largest size, high and then low', make: () => ({ heights: range(0, 100000).map((i) => (i < 50000 ? 1000000000 : 0)) }), want: () => 50000000000000, breaks: 'A sum that is too small for the largest answer there is, 50,000 billion.', catches: ['Adds up in 32 bits'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ heights: r.ints(n, 0, n > 8 ? 1000000000 : r.pick([3, 6, 9])) }),
  worst: (n) => ({ heights: range(0, n).map((i) => (n - i) * 10000) }),
  approaches: [{ code: { js: `
function fewestBarrows(heights) {
  const pins = [];                                     //@ begin
  let barrows = 0;                                     //@ begin

  function push(value) {
    let i = pins.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (pins[up] >= value) break;
      pins[i] = pins[up];
      i = up;
    }
    pins[i] = value;
  }

  function replaceTop(value) {
    let i = 0;
    while (2 * i + 1 < pins.length) {
      let child = 2 * i + 1;
      if (child + 1 < pins.length && pins[child + 1] > pins[child]) child++;
      if (pins[child] <= value) break;
      pins[i] = pins[child];
      i = child;
    }
    pins[i] = value;
  }

  for (const height of heights) {
    push(height);                                      //@ pin
    if (pins[0] > height) {
      barrows += pins[0] - height;                     //@ slide
      replaceTop(height);                              //@ slide
    }
  }
  return barrows;                                      //@ end
}
` } }],
}
