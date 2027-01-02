// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = (p) => `(${p[0]}, ${p[1]})`.replaceAll('-', '−')
export default {
  level: 'easy',
  call: {
    name: 'flowersInReach',
    takes: {
      flowers: { type: 'int[][]', label: 'Places of the flowers', min: -20000000, max: 20000000, least: 1, upTo: 1000, wide: 2, most: 7 },
      hives: { type: 'int[][]', label: 'Hives: x, y, reach', min: -20000000, max: 20000000, least: 1, upTo: 1000, wide: 3, most: 4 },
    },
    gives: 'int[]',
    valid({ flowers, hives }) {
      if (flowers.some((f) => f.length !== 2)) return 'Every flower needs exactly two numbers, x and y.'
      if (hives.some((h) => h.length !== 3)) return 'Every hive needs three numbers: x, y and reach.'
      if (hives.some((h) => h[2] < 1)) return 'A reach has to be at least 1.'
    },
  },
  examples: [
    { in: { flowers: [[6, 7], [0, 4], [8, 1], [7, 7], [0, 4]], hives: [[3, 3, 5], [8, 4, 3]] }, out: [3, 1], why: 'From (3, 3) the flower (6, 7) is exactly 5 away, and both at (0, 4) are closer. From (8, 4) only (8, 1) is near enough, exactly 3 away.' },
    { in: { flowers: [[-2, 1], [4, -3], [1, 5]], hives: [[1, 1, 2], [0, 0, 9], [1, 1, 3]] }, out: [0, 3, 1], why: 'The first and the third hive stand at the same place, but only a reach of 3 gets to (−2, 1).' },
  ],
  hidden: [
    { name: 'One flower right at the hive', in: { flowers: [[4, -2]], hives: [[4, -2, 1]] }, breaks: 'Leaving out a distance of 0. The flower grows at the hive itself, and the bees certainly get there.' },
    { name: 'Exactly on the edge, all around', in: { flowers: [[7, 1], [-3, 1], [2, 6], [2, -4], [5, 5], [-2, 4], [-1, -3]], hives: [[2, 1, 5]] }, breaks: 'Counting only what is closer than the reach. All seven flowers are exactly 5 away.', catches: ['Leaves out the edge', 'Adds the ways across and up', 'Compares the square with the reach itself'] },
    { name: 'In the corners', in: { flowers: [[9, 7], [-7, -9], [9, -9], [-7, 7], [1, 6]], hives: [[1, -1, 10]] }, breaks: 'Asking only whether x and y are near enough, one by one. Four flowers are 8 across and 8 up or down, and that is 11.3 away.', catches: ['Takes a square for the circle'] },
    { name: 'A little too far', in: { flowers: [[1, 10], [-7, 0], [-3, -1]], hives: [[-3, 5, 6]] }, breaks: 'Cutting the decimals off the distance. Two flowers are 6.4 away, and the bees only fly 6.', catches: ['Cuts the decimals off the distance', 'Takes a square for the circle'] },
    { name: 'Four flowers at one place', in: { flowers: [[-1, 3], [-1, 3], [6, 6], [-1, 3], [-1, 3]], hives: [[0, 0, 4], [7, 7, 2]] }, breaks: 'Putting the places into a set. Four flowers grow at (−1, 3), and each of them counts.', catches: ['Counts each place once'] },
    { name: 'Three hives, one flower', in: { flowers: [[5, 5]], hives: [[4, 4, 2], [9, 8, 5], [5, 7, 2]] }, breaks: 'Crossing a flower off once it is counted. All three swarms can get to it.', catches: ['Gives each flower to one hive only'] },
    { name: 'Exactly 65,536 apart', in: { flowers: [[65536, 0], [0, -65536], [-65536, 65536], [180, 240]], hives: [[0, 0, 300]] }, breaks: 'Squares in 32 bits. Three of them become exactly 0 there, as if these flowers grew at the hive.', catches: ['Keeps the squares in 32 bits'] },
    { name: 'The far ends of the meadow', in: { flowers: [[20000000, 20000000], [-8000000, -4000000], [-7999999, -4000000], [-20000000, 0]], hives: [[-20000000, -20000000, 20000000]] }, breaks: 'Rounding at large numbers. Two flowers are exactly 20,000,000 away, a third one is farther by less than a step.', catches: ['Leaves out the edge', 'Cuts the decimals off the distance', 'Keeps the squares in 32 bits'] },
    { name: 'A hair beyond the edge', in: { flowers: [[20000000, 0], [20000000, 1], [0, -20000000], [-1, 20000000], [12000000, 16000000], [12000001, 16000000]], hives: [[0, 0, 20000000]] }, breaks: 'Decimals with only 32 bits, or a root with a little room for rounding. Two flowers are too far by 1 in the squares, which is 0.000000025 in the distance.' },
    { name: 'Largest size, most of them on an edge', size: 1000, make: (r, n) => { const edge = [[15, 20], [20, 15], [7, 24], [24, 7], [25, 0], [0, 25]]; return { flowers: r.list(n, () => { const [x, y] = r.pick(edge); return [100 + r.pick([x, -x]), 100 + r.pick([y, -y])] }), hives: r.list(n, () => [100 + r.int(-1, 1), 100 + r.int(-1, 1), 25]) } }, breaks: 'The edge again. Every ninth hive or so has all flowers exactly at its reach.', catches: ['Leaves out the edge'] },
    { name: 'Largest size, far and wide', size: 1000, make: (r, n) => ({ flowers: r.list(n, () => [r.int(-20000000, 20000000), r.int(-20000000, 20000000)]), hives: r.list(n, () => [r.int(-20000000, 20000000), r.int(-20000000, 20000000), r.int(1, 20000000)]) }), breaks: 'Squares in 32 bits once more. They come out small or negative, and far flowers seem to be close.', catches: ['Keeps the squares in 32 bits', 'Takes a square for the circle'] },
    { name: 'Largest size, by chance', size: 1000, make: 'random', breaks: 'Adding the way across and the way up. Bees fly straight, and that is shorter.', catches: ['Adds the ways across and up', 'Takes a square for the circle'] },
  ],
  random(r, n) {
    if (n) return { flowers: r.list(n, () => [r.int(-500, 500), r.int(-500, 500)]), hives: r.list(n, () => [r.int(-500, 500), r.int(-500, 500), r.int(1, 700)]) }
    const flowers = r.list(r.int(1, 7), () => [r.int(0, 9), r.int(0, 9)])
    return { flowers: r.chance(0.3) ? [...flowers.slice(0, 6), flowers[0]] : flowers, hives: r.list(r.int(1, 3), () => [r.int(0, 9), r.int(0, 9), r.int(1, 6)]) }
  },
  worst: (n) => ({ flowers: Array.from({ length: n }, (_, i) => [i % 7, i % 5]), hives: Array.from({ length: n }, (_, i) => [i % 3, i % 4, 9]) }),
  approaches: [{ code: { js: `
function firstFrom(sorted, x) {          // the first flower that is not left of x
  let low = 0, high = sorted.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (sorted[mid][0] < x) low = mid + 1;
    else high = mid;
  }
  return low;
}

function flowersInReach(flowers, hives) {
  const sorted = [...flowers].sort((a, b) => a[0] - b[0]);   //@ sort
  const answer = [];
  for (const [u, v, reach] of hives) {
    const left = firstFrom(sorted, u - reach);               //@ strip
    const right = firstFrom(sorted, u + reach + 1);          //@ strip
    let count = 0;
    for (let i = left; i < right; i++) {                     //@ count
      const dx = sorted[i][0] - u, dy = sorted[i][1] - v;    //@ count
      if (dx * dx + dy * dy <= reach * reach) count++;
    }
    answer.push(count);                                      //@ count
  }
  return answer;                                             //@ done
}
` } }],
}
