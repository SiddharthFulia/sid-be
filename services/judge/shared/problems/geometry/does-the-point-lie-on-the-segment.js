// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const sign = (v) => String(v).replace('-', '−')
const name = ([x, y]) => `(${sign(x)}, ${sign(y)})`
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a))
function along(r, n, socket, lamp) {
  const g = gcd(lamp[0] - socket[0], lamp[1] - socket[1]), dx = (lamp[0] - socket[0]) / g, dy = (lamp[1] - socket[1]) / g, fit = (v) => Math.max(-30000000, Math.min(30000000, v))
  return { socket, lamp, holes: range(0, n).map((i) => { const k = i % 5 === 4 ? r.pick([-3, -2, -1, g + 1, g + 2, g + 3]) : r.int(0, g), off = i % 5 === 3 ? r.pick([-1, 1]) : 0; return [fit(socket[0] + k * dx), fit(socket[1] + k * dy + off)] }) }
}
export default {
  level: 'easy',
  call: {
    name: 'hitsTheCable',
    takes: {
      socket: { type: 'int[]', label: 'Place of the socket', min: -30000000, max: 30000000, least: 2, upTo: 2, most: 2 },
      lamp: { type: 'int[]', label: 'Place of the lamp', min: -30000000, max: 30000000, least: 2, upTo: 2, most: 2 },
      holes: { type: 'int[][]', label: 'Places of the holes', min: -30000000, max: 30000000, least: 1, upTo: 100000, wide: 2, most: 6 },
    },
    gives: 'bool[]',
    valid({ holes }) { if (holes.some((h) => h.length !== 2)) return 'Every hole needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { socket: [2, 1], lamp: [14, 9], holes: [[8, 5], [11, 4], [17, 11], [14, 9]] }, out: [true, false, false, true], why: 'The cable goes 2 up for every 3 to the right. So it meets (8, 5) in the middle. At (11, 4) it is 3 higher than the hole. (17, 11) has the right direction but lies behind the lamp, and (14, 9) is the lamp itself.' },
    { in: { socket: [4, 7], lamp: [4, -2], holes: [[4, 0], [4, 8], [3, 0]] }, out: [true, false, false], why: 'This cable runs straight down. (4, 8) is above the socket, and (3, 0) is beside the cable.' },
    { in: { socket: [5, 5], lamp: [5, 5], holes: [[5, 5], [6, 6]] }, out: [true, false], why: 'Both ends are at one place, so only a hole exactly there hits.' },
  ],
  hidden: [
    { name: 'A falling cable', in: { socket: [-3, 8], lamp: [9, -1], holes: [[1, 5], [5, 2], [13, -4], [2, 4], [-7, 11], [-3, 8]] }, breaks: 'Expecting both coordinates to grow. Here y gets smaller while x gets larger.', catches: ['Takes the ends in the given order', 'Only asks for the line', 'Leaves out the ends'] },
    { name: 'From right to left', in: { socket: [10, 6], lamp: [-5, 1], holes: [[7, 5], [-5, 1], [4, 3], [13, 7], [-2, 2], [-8, 0]] }, breaks: 'Comparing x with the socket first and the lamp second, in this order.', catches: ['Takes the ends in the given order'] },
    { name: 'A level cable', in: { socket: [-6, 2], lamp: [7, 2], holes: [[0, 2], [8, 2], [-7, 2], [3, 3], [-6, 2]] }, breaks: 'Forgetting to look at both sides, and a hole at the socket, where a slope would be 0 divided by 0.', catches: ['Only asks for the line', 'Leaves out the ends'] },
    { name: 'An upright cable', in: { socket: [3, -5], lamp: [3, 4], holes: [[3, 5], [3, 4], [3, 0], [4, 0], [3, -6]] }, breaks: 'Looking at x only. All holes of this line have the same x.', catches: ['Compares only x with the ends', 'Only asks for the line'] },
    { name: 'Upwards, with a hole further up', in: { socket: [-2, 9], lamp: [-2, 1], holes: [[-2, 10], [-2, 0], [-2, 5]] }, breaks: 'The same for a cable that runs down.', catches: ['Compares only x with the ends'] },
    { name: 'One hole at the lamp', in: { socket: [-9, 2], lamp: [13, -28], holes: [[13, -28]] }, breaks: 'Leaving out the second end of the cable. Decimals miss it as well: for x = 13 they give the height −27.999999999999996.', catches: ['Leaves out the ends', 'Takes the ends in the given order', 'Works out the height with decimals'] },
    { name: 'Socket and lamp at one place', in: { socket: [-4, 9], lamp: [-4, 9], holes: [[-4, 9], [-4, 8], [-5, 9], [4, -9]] }, breaks: 'Every cross product is 0 here, and a common divisor is 0 as well.', catches: ['Only asks for the line', 'Leaves out the ends'] },
    { name: 'Inside the box, beside the cable', in: { socket: [0, 0], lamp: [21, 27], holes: [[0, 27], [21, 0], [11, 14], [10, 13], [14, 18], [21, 27]] }, breaks: 'Comparing only with the smallest and largest x and y.', catches: ['Only asks for the box', 'Works out the height with decimals'] },
    { name: 'Just beyond 32 bits', in: { socket: [0, 0], lamp: [131072, 131072], holes: [[40000, 72768], [65536, 65536], [100000, 67232]] }, breaks: 'Products in 32 bits. The cross product of the first hole is 4,294,967,296, and there it turns into 0.', catches: ['Keeps the products in 32 bits'] },
    { name: 'A long upright box', in: { socket: [-65536, -65536], lamp: [65536, 196608], holes: [[0, 0], [0, 65536], [-65536, 131072]] }, breaks: 'The same with a steeper cable.', catches: ['Keeps the products in 32 bits'] },
    { name: 'Missed by a hair', in: { socket: [-30000000, -30000000], lamp: [30000000, 29999999], holes: [[-29999999, -29999999], [29999999, 29999998], [30000000, 29999999], [-30000000, -30000000], [0, 0]] }, breaks: 'Any tolerance, and distances with decimals. The first two holes miss the cable by about 0.00000001.', catches: ['Adds up two distances'] },
    { name: 'Exact on a long cable', in: { socket: [30000000, -30000000], lamp: [-30000000, 29999997], holes: [[10000000, -10000001], [0, -1], [0, -2], [10000000, -10000000]] }, breaks: 'The same the other way round. Only the first hole hits, and the others are less than one thousandth of a millimetre beside the cable.', catches: ['Adds up two distances'] },
    { name: 'Largest size, a slanting cable', size: 100000, make: (r, n) => along(r, n, [29999968, 602041], [-29000001, -602040]), breaks: 'Holes on the cable, one thousandth beside it and behind both ends, in any order. The cable goes 49 across for every 1 down, and 1/49 is not exact as a decimal number.', catches: ['Only asks for the line', 'Only asks for the box', 'Adds up two distances', 'Takes the ends in the given order', 'Works out the height with decimals'] },
    { name: 'Largest size, an upright cable', size: 100000, make: (r, n) => along(r, n, [12345678, 29999000], [12345678, -29999000]), breaks: 'Walking along the cable for each hole. It is almost 60 million steps long.', catches: ['Compares only x with the ends', 'Takes the ends in the given order'] },
    { name: 'Largest size, round numbers', size: 100000, make: (r, n) => ({ socket: [-65536 * 400, -65536 * 300], lamp: [65536 * 400, 65536 * 300], holes: range(0, n).map((i) => { const k = r.int(-100, 100); return [65536 * 4 * k, 65536 * (3 * k + (i % 3 ? 0 : r.int(-3, 3)))] }) }), breaks: 'Products in 32 bits once more. All of these are multiples of 4,294,967,296.', catches: ['Keeps the products in 32 bits'] },
  ],
  random(r, n) {
    const a = [r.int(-5, 5), r.int(-5, 5)], [dx, dy] = r.pick([[1, 2], [2, -1], [3, 1], [0, 1], [-1, 0], [-1, -1], [-2, 3], [0, 0]]), k = r.int(1, 3), b = [a[0] + k * dx, a[1] + k * dy]
    return { socket: a, lamp: b, holes: range(0, n ?? r.int(1, 6)).map(() => { const t = r.int(-1, k + 1); return r.chance(0.7) ? [a[0] + t * dx, a[1] + t * dy] : [r.int(-7, 7), r.int(-7, 7)] }) }
  },
  worst: (n) => ({ socket: [-30000000, -29999999], lamp: [30000000, 29999999], holes: range(0, n).map((i) => [30000000 - i, 29999999 - i]) }),
  approaches: [{ code: { js: `
function hitsTheCable([x, y], [u, v], holes) {
  const left = Math.min(x, u), right = Math.max(x, u);       //@ box
  const low = Math.min(y, v), high = Math.max(y, v);         //@ box
  return holes.map(([p, q]) => {
    const cross = (u - x) * (q - y) - (v - y) * (p - x);     //@ line
    const inside = left <= p && p <= right && low <= q && q <= high;               //@ inside
    return cross === 0 && inside;                            //@ answer
  });
}
` } }],
}
