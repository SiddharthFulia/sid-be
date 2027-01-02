// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'shortestPipe',
    takes: {
      house: { type: 'int[]', label: 'Place of the house', min: -3000, max: 3000, least: 2, upTo: 2, most: 2 },
      gate: { type: 'int[]', label: 'The road begins at', min: -3000, max: 3000, least: 2, upTo: 2, most: 2 },
      mill: { type: 'int[]', label: 'The road ends at', min: -3000, max: 3000, least: 2, upTo: 2, most: 2 },
    },
    gives: 'long[]',
  },
  examples: [
    { in: { house: [8, 2], gate: [1, 1], mill: [5, 3] }, out: [10, 1], why: 'The road ends at the mill, and nothing on it is nearer: 3² + 1² = 10. If it went on, a place with 5 could be reached.' },
    { in: { house: [4, 6], gate: [-1, 4], mill: [5, 1] }, out: [81, 5], why: 'The pipe meets the road at a right angle, a little beyond its middle. Its square is 16.2, less than the 26 to the mill.' },
    { in: { house: [4, 3], gate: [2, 2], mill: [8, 5] }, out: [0, 1], why: 'The house stands on the road.' },
    { in: { house: [6, 7], gate: [3, 3], mill: [3, 3] }, out: [25, 1], why: 'Gate and mill are one point. From there it is 3 across and 4 up.' },
  ],
  hidden: [
    { name: 'A road without length', in: { house: [1, -3], gate: [4, 2], mill: [4, 2] }, breaks: 'Dividing by the length of the road, which is 0 here. The only place on it is 3 across and 5 up.', catches: ['Measures to the endless line'] },
    { name: 'Behind the gate', in: { house: [-3, 2], gate: [0, 0], mill: [6, 2] }, breaks: 'Measuring to the line that the road lies on. The foot of that pipe would be behind the gate, where there is no road.', catches: ['Measures to the endless line'] },
    { name: 'Beyond the mill', in: { house: [9, 9], gate: [0, 1], mill: [3, 7] }, breaks: 'Looking at one end only. The house is not behind the gate, but it lies beyond the mill.', catches: ['Looks only behind the gate'] },
    { name: 'In one line with the road', in: { house: [10, 6], gate: [1, 0], mill: [7, 4] }, breaks: 'Taking 0 for “on the road”. The house lies on the same line, but 3 across and 2 up from the end of the road.', catches: ['Measures to the endless line', 'Looks only behind the gate'] },
    { name: 'Beside the middle of the road', in: { house: [5, 1], gate: [0, 0], mill: [8, 8] }, breaks: 'Trying only the two ends. The nearest place is (3, 3), well between gate and mill.', catches: ['Tries only the two ends'] },
    { name: 'Inside the box of both ends', in: { house: [4, 1], gate: [0, 0], mill: [4, 8] }, breaks: 'Moving x and y into the range of the road one by one. The house is inside both ranges, but not on the road.', catches: ['Moves x and y into the box of the road'] },
    { name: 'A foot between whole numbers', in: { house: [2, 7], gate: [-4, 1], mill: [9, 3] }, breaks: 'Rounding the foot of the pipe to a whole place. Here it lies near (2.8, 2), and its square is 4,356 over 173.', catches: ['Rounds the foot of the pipe'] },
    { name: 'Only just past the gate', in: { house: [1, -1], gate: [0, 0], mill: [3, 2] }, breaks: 'Comparing the product with anything but 0. It is 1 here, so the pipe is a little shorter than the way to the gate: 25 over 13, not 2.', catches: ['Tries only the two ends', 'Rounds the foot of the pipe'] },
    { name: 'An upright road', in: { house: [7, 2], gate: [3, 9], mill: [3, -4] }, breaks: 'Working with the slope of the road, which is a division by 0 here. Also a fraction that is left as 2,704 over 169.', catches: ['Does not shorten the fraction'] },
    { name: 'Just above 32 bits', in: { house: [0, 250], gate: [0, 0], mill: [200, 1] }, breaks: 'A square in 32 bits. The product of both ways is 50,000, and its square is 2.5 billion.', catches: ['Keeps the squares in 32 bits'] },
    { name: 'A long road and a far house', in: { house: [-3000, 2999], gate: [-3000, -3000], mill: [3000, -2998] }, breaks: 'Squares in 32 bits again, far beyond the range. The pipe meets the road close to the gate.', catches: ['Keeps the squares in 32 bits'] },
    { name: 'The largest plan', in: { house: [-3000, 3000], gate: [3000, 3000], mill: [-3000, -3000] }, breaks: 'The largest numbers of all: 36 million, squared, over 72 million. In lowest terms that is 18 million over 1.', catches: ['Does not shorten the fraction', 'Keeps the squares in 32 bits'] },
  ],
  random(r) {
    const one = () => [r.int(0, 9), r.int(0, 9)], gate = one(), mill = r.chance(0.06) ? gate : one()
    if (r.chance(0.85)) return { house: one(), gate, mill }
    // On the road, or in one line with it
    const k = r.int(-1, 2)
    return { house: [gate[0] + k * (mill[0] - gate[0]), gate[1] + k * (mill[1] - gate[1])], gate, mill }
  },
  approaches: [{ code: { js: `
function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

function shortestPipe(house, gate, mill) {
  const dx = mill[0] - gate[0], dy = mill[1] - gate[1];       //@ ways
  const hx = house[0] - gate[0], hy = house[1] - gate[1];     //@ ways
  const road = dx * dx + dy * dy;                             //@ ways
  const along = hx * dx + hy * dy;                            //@ along
  if (along <= 0) return [hx * hx + hy * hy, 1];              //@ gate
  if (along >= road) return [(hx - dx) ** 2 + (hy - dy) ** 2, 1];  //@ mill
  const side = dx * hy - dy * hx;                             //@ side
  const g = gcd(side * side, road);                           //@ shorten
  return [side * side / g, road / g];                         //@ shorten
}
` } }],
}
