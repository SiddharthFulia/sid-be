// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 150000
const SIZES = ['S', 'M', 'L']
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    kind: 'class',
    name: 'Lockers',
    takes: {
      small: { type: 'int', label: 'Small lockers', min: 0, max: MOST, most: 6 },
      middle: { type: 'int', label: 'Middle lockers', min: 0, max: MOST, most: 6 },
      large: { type: 'int', label: 'Large lockers', min: 0, max: MOST, most: 6 },
      calls: { type: 'calls', label: 'Calls, one after the other', least: 1, upTo: 200000, most: 12 },
    },
    does: { bring: { takes: { size: 'char' }, gives: 'bool' }, fetch: { takes: { size: 'char' }, gives: 'bool' } },
    valid: ({ calls }) => (calls.every(([, size]) => SIZES.includes(size)) ? undefined : 'A size is S, M or L.'),
  },
  examples: [
    { in: { small: 1, middle: 2, large: 1, calls: [['bring', 'S'], ['bring', 'S'], ['bring', 'M'], ['fetch', 'S'], ['bring', 'S'], ['fetch', 'L'], ['bring', 'L']] }, out: [true, false, true, true, true, false, true], why: 'The second small piece is turned away, although two middle lockers are free. After the first one was fetched there is room for the next small piece. No large piece lies in a locker yet, so there is nothing to fetch.' },
    { in: { small: 0, middle: 1, large: 2, calls: [['fetch', 'M'], ['bring', 'M'], ['bring', 'M'], ['bring', 'S']] }, out: [false, true, false, false], why: 'The fetch at the beginning changes nothing, so there is still one middle locker and not two. This station has no small lockers at all.' },
  ],
  hidden: [
    { name: 'The very first call', in: { small: 0, middle: 1, large: 0, calls: [['fetch', 'M']] }, breaks: 'Believing that there is something to fetch. Nobody has brought a middle piece yet.', catches: ['Opens a locker although none is in use'] },
    { name: 'A station without lockers', in: { small: 0, middle: 0, large: 0, calls: [['bring', 'S'], ['bring', 'M'], ['bring', 'L'], ['fetch', 'L']] }, breaks: 'Giving a piece out of an empty station. Nothing was ever put in here, so the fetch is refused like everything else.', catches: ['Opens a locker although none is in use'] },
    { name: 'Only larger ones are free', in: { small: 1, middle: 0, large: 2, calls: [['bring', 'S'], ['bring', 'M'], ['bring', 'S'], ['bring', 'L'], ['bring', 'L']] }, breaks: 'Using a larger locker when its own size is full. Then the two large pieces find their lockers taken.', catches: ['Takes a larger locker when its own size is full', 'Counts all free lockers together'] },
    { name: 'Only a smaller one is free', in: { small: 3, middle: 0, large: 0, calls: [['bring', 'L'], ['bring', 'M'], ['bring', 'S']] }, breaks: 'One number for all free lockers. Three are free here, but none of them takes a large or a middle piece.', catches: ['Counts all free lockers together'] },
    { name: 'Turned away, then one is fetched', in: { small: 0, middle: 1, large: 0, calls: [['bring', 'M'], ['bring', 'M'], ['fetch', 'M'], ['bring', 'M']] }, breaks: 'Counting the piece that was turned away. The number of free lockers falls to -1, and after the fetch it is 0 and not 1.', catches: ['Counts pieces that were turned away'] },
    { name: 'Turned away three times', in: { small: 0, middle: 0, large: 2, calls: [['bring', 'L'], ['bring', 'L'], ['bring', 'L'], ['bring', 'L'], ['bring', 'L'], ['fetch', 'L'], ['bring', 'L'], ['bring', 'L']] }, breaks: 'The same slip, three pieces deep. One locker was emptied, so exactly one more piece goes in.', catches: ['Counts pieces that were turned away'] },
    { name: 'Fetched once too often', in: { small: 2, middle: 0, large: 0, calls: [['bring', 'S'], ['fetch', 'S'], ['fetch', 'S'], ['bring', 'S'], ['bring', 'S'], ['bring', 'S']] }, breaks: 'Adding a free locker for somebody at the wrong station. Two small lockers would become three.', catches: ['Opens a locker although none is in use'] },
    { name: 'Fetch a size that is not there', in: { small: 1, middle: 1, large: 1, calls: [['bring', 'S'], ['fetch', 'M'], ['bring', 'M'], ['bring', 'M'], ['fetch', 'S']] }, breaks: 'Looking only whether anything at all is in use. A small piece lies there, but the person wants a middle one.', catches: ['Opens a locker although none is in use', 'Counts all free lockers together'] },
    { name: 'Largest size, nothing to fetch', size: 200000, make: 'worst', breaks: 'Searching for a full locker one by one. 190,000 times all 150,000 middle lockers are looked at, and none is in use.', catches: ['mark-each-locker'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'A number that is wrong by one somewhere. Here the sizes are full and empty again many times.', catches: ['Takes a larger locker when its own size is full', 'Counts pieces that were turned away', 'Counts all free lockers together'] },
  ],
  random(r, n = r.int(3, 11)) {
    const room = n > 11 ? () => r.int(30, 70) : () => r.int(0, 2)
    const call = () => [r.chance(n > 11 ? 0.5 : 0.6) ? 'bring' : 'fetch', r.pick(SIZES)]
    return { small: room(), middle: room(), large: room(), calls: r.list(n, call) }
  },
  worst: (n) => ({ small: Math.min(MOST, n), middle: Math.min(MOST, n), large: Math.min(MOST, n), calls: Array.from({ length: n }, (_, i) => (i % 20 ? ['fetch', 'M'] : ['bring', 'S'])) }),
  approaches: [{ code: { js: `
class Lockers {
  constructor(small, middle, large) {
    this.all = { S: small, M: middle, L: large };   //@ begin
    this.free = { ...this.all };                 //@ begin
  }
  bring(size) {
    if (this.free[size] === 0) return false;     //@ full refuse
    this.free[size]--;                           //@ put
    return true;                                 //@ put
  }
  fetch(size) {
    if (this.free[size] === this.all[size]) return false;   //@ empty nothing
    this.free[size]++;                           //@ clear
    return true;                                 //@ clear
  }
}
` } }],
}
