// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['matrices', 'geometry'],
  call: {
    name: 'countLands',
    takes: {
      wide: { type: 'int', label: 'Columns', min: 1, max: 1000000000, most: 10 },
      high: { type: 'int', label: 'Rows', min: 1, max: 1000000000, most: 8 },
      walls: { type: 'int[][]', label: '[left, top, right, bottom]', min: 0, max: 999999999, least: 0, upTo: 500, most: 8 },
    },
    gives: 'int',
    valid({ wide, high, walls }) {
      for (const w of walls) {
        if (w.length !== 4) return 'Walls: each one needs four numbers, such as [3, 0, 3, 7].'
        const [left, top, right, bottom] = w
        if (left > right || top > bottom) return `Walls: [${w.join(', ')}] ends before it begins.`
        if (left !== right && top !== bottom) return `Walls: [${w.join(', ')}] is no straight line. Left and right have to be equal, or top and bottom.`
        if (right >= wide || bottom >= high) return `Walls: [${w.join(', ')}] reaches out of the world. The last square is in column ${wide - 1}, row ${high - 1}.`
      }
    },
  },
  examples: [
    { in: { wide: 10, high: 8, walls: [[3, 0, 3, 7], [6, 0, 6, 2], [0, 5, 2, 5], [7, 5, 9, 5], [6, 6, 6, 7]] }, out: 4, why: 'The wall in column 3 cuts the world in two, and the one in row 5 cuts the left part again. On the right, only the corner at the bottom is closed off.' },
    { in: { wide: 6, high: 3, walls: [[1, 1, 4, 1]] }, out: 1, why: 'The wall touches neither the edge of the world nor another wall. You can walk around it, so it divides nothing.' },
    { in: { wide: 3, high: 3, walls: [[2, 0, 2, 1], [0, 2, 1, 2]] }, out: 2, why: 'The two walls touch only at a corner. That is enough to shut off the last square, because nobody walks slantwise.' },
  ],
  cases: [
    { name: 'No walls at all', in: { wide: 4, high: 3, walls: [] } },
    { name: 'A single square, and it is a wall', in: { wide: 1, high: 1, walls: [[0, 0, 0, 0]] } },
    { name: 'A cross', in: { wide: 5, high: 5, walls: [[2, 0, 2, 4], [0, 2, 4, 2]] } },
    { name: 'Closed only by corners', in: { wide: 5, high: 5, walls: [[2, 0, 2, 1], [3, 2, 4, 2], [0, 2, 1, 2], [2, 3, 2, 4]] } },
    { name: 'Two walls side by side', in: { wide: 6, high: 2, walls: [[2, 0, 2, 1], [3, 0, 3, 1]] } },
    { name: 'One free column between two walls', in: { wide: 7, high: 4, walls: [[2, 0, 2, 3], [4, 0, 4, 3]] } },
    { name: 'A ring that touches no edge', in: { wide: 8, high: 7, walls: [[1, 1, 6, 1], [1, 5, 6, 5], [1, 1, 1, 5], [6, 1, 6, 5]] } },
    { name: 'A ring with a door', in: { wide: 8, high: 7, walls: [[1, 1, 6, 1], [1, 5, 6, 5], [1, 1, 1, 5], [6, 1, 6, 2], [6, 4, 6, 5]] } },
    { name: 'Walls on top of each other', in: { wide: 9, high: 3, walls: [[1, 1, 5, 1], [3, 1, 8, 1], [0, 1, 2, 1], [4, 0, 4, 2]] } },
    { name: 'A long corridor', in: { wide: 1000, high: 1, walls: [[100, 0, 100, 0], [500, 0, 700, 0], [999, 0, 999, 0]] } },
  ],
  large: [50, 500],
  random(r, n) {
    const huge = n > 50, wide = huge ? 1000000000 : n ? 200 : r.int(1, 10), high = huge ? 1000000000 : n ? 200 : r.int(1, 8)
    // In a huge world many walls stand next to each other or leave one free square
    const place = (size) => (huge ? r.int(0, 199) * 5000000 + r.int(0, 2) : r.int(0, size - 1)), two = (size) => [place(size), place(size)].sort((a, b) => a - b)
    return {
      wide, high,
      walls: r.list(n ?? r.int(0, 7), () => {
        if (r.chance(0.5)) { const [a, b] = two(wide), y = place(high); return [a, y, b, y] }
        const [a, b] = two(high), x = place(wide)
        return [x, a, x, b]
      }),
    }
  },
  worst(n) {
    const size = n > 50 ? 1000000000 : 200, half = n >> 1, step = Math.floor(size / (n - half + 1))
    return { wide: size, high: size, walls: range(0, n).map((i) => (i < half ? [(i + 1) * step, i % 3 ? 0 : 1, (i + 1) * step, size - 1 - (i % 2)] : [i % 2, (i - half + 1) * step, size - 1, (i - half + 1) * step])) }
  },
  approaches: [{ code: { js: `
function countLands(wide, high, walls) {
  const ends = walls.map((w) => w[3] + 1).filter((y) => y < high);
  const looks = [...new Set([0, ...walls.map((w) => w[1]), ...ends])];
  looks.sort((a, b) => a - b);                                       //@ looks
  walls = [...walls].sort((a, b) => a[0] - b[0]);
  walls.push([wide, 0, wide, high]);                     // closes the last stretch
  const joined = [];
  const find = (a) => {
    while (joined[a] !== a) a = joined[a] = joined[joined[a]];
    return a;
  };
  let above = [], lands = 0;
  for (const y of looks) {
    const free = [];                                                 //@ row
    let start = 0, k = 0;
    for (const [left, top, right, bottom] of walls) {
      if (y < top || y > bottom) continue;
      if (left > start) {
        let land = -1;
        while (k < above.length && above[k][1] < start) k++;
        for (let i = k; i < above.length && above[i][0] < left; i++) {
          const other = find(above[i][2]);
          if (land < 0) {
            land = other;                                            //@ take
          } else if (other !== land) {
            joined[other] = land;                                    //@ join
            lands--;                                                 //@ join
          }
        }
        if (land < 0) {
          land = joined.length;                                      //@ new
          joined.push(land);                                         //@ new
          lands++;                                                   //@ new
        }
        free.push([start, left - 1, land]);
      }
      start = Math.max(start, right + 1);
    }
    above = free;
  }
  return lands;                                                      //@ end
}
` } }],
}
