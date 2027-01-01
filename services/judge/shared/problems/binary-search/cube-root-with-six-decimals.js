// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'cubeRoot',
    takes: { x: { type: 'double', label: 'Litres, x', min: -1000000000, max: 1000000000, most: 1000 } },
    gives: 'double',
    valid: ({ x }) => (Math.round(x * 1000) / 1000 === x ? undefined : 'x has up to three decimals.'),
  },
  same: (got, want) => Math.abs(got - want) <= 0.000001001,
  examples: [
    { in: { x: 20 }, out: 2.7144176165949066, why: '2.714418 · 2.714418 · 2.714418 is 20.0000085, a little above 20. With 2.714417 it is 19.9999864, a little below.' },
    { in: { x: 0.216 }, out: 0.6, why: '0.6 · 0.6 · 0.6 = 0.216. Between 0 and 1 the root is larger than the number itself.' },
    { in: { x: -343 }, out: -7, why: '7 · 7 · 7 = 343, and three minus signs make one minus.' },
  ],
  hidden: [
    { name: 'An empty cube', in: { x: 0 }, breaks: 'Stopping as soon as the cube is close enough. 0.0078 has a cube of less than a millionth, but it is no root of 0.', catches: ['Stops when the cube is close enough'] },
    { name: 'A thousandth', in: { x: 0.001 }, breaks: 'Searching between 0 and x. The root is 0.1, a hundred times as large as x.', catches: ['Searches only up to x', 'Stops when the cube is close enough'] },
    { name: 'Just below 1', in: { x: 0.999 }, breaks: 'Taking x as the upper end, because that is nearly right here. The root is 0.999667, above x.', catches: ['Searches only up to x'] },
    { name: 'A small negative number', in: { x: -0.008 }, breaks: 'Beginning the search at 0. The root is −0.2 and lies below it.', catches: ['Searches from 0 upwards only', 'Searches only up to x'] },
    { name: 'Two litres', in: { x: 2 }, breaks: 'Stopping at a whole number, or waiting for a last decimal. The root is 1.259921, and it goes on for ever.', catches: ['Finds the whole root only'] },
    { name: 'Cut to three decimals', in: { x: 125.001 }, breaks: 'Seeing that the root is nearly 5 and returning that. It is 5.000013.', catches: ['Finds the whole root only', 'Takes a power with 0.333333'] },
    { name: 'The largest number', in: { x: 1000000000 }, breaks: 'Too few rounds. A billion, halved 25 times, still leaves a range as wide as 30.', catches: ['Halves only 25 times', 'Takes a power with 0.333333'] },
    { name: 'The smallest number', in: { x: -1000000000 }, breaks: 'A search in which the signs got lost. The root is −1,000, and the minus must not disappear.', catches: ['Searches from 0 upwards only', 'Halves only 25 times'] },
    { name: 'A large number with decimals', in: { x: 987654321.123 }, breaks: 'Halving 25 times because that is enough for 20 litres. Here the two ends are still about 29 apart after that.', catches: ['Halves only 25 times'] },
  ],
  random(r, n = r.pick([1, 30, 900])) { return { x: r.int(-n * 300, n * 1000) / 1000 } },
  approaches: [{ code: { js: `
function cubeRoot(x) {
  const size = Math.abs(x);                        //@ begin
  let edge = Math.max(1, size);                    //@ begin
  while (true) {
    const height = size / (edge * edge);           //@ height
    const better = (edge + edge + height) / 3;     //@ better
    if (edge - better < 1e-9) return x >= 0 ? better : -better;   //@ done
    edge = better;
  }
}
` } }],
}
