// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'oneStroke',
    takes: {
      n: { type: 'int', label: 'Points', min: 2, max: 100000, most: 7 },
      lines: { type: 'int[][]', label: 'Lines (from, to)', min: 0, max: 99999, least: 1, upTo: 100000, most: 10 },
    },
    gives: 'bool',
    valid({ n, lines }) {
      if (lines.some((l) => l.length !== 2)) return 'Each line needs two points, such as [0, 3].'
      if (lines.some(([a, b]) => a === b)) return 'A line has to join two different points.'
      const far = lines.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no point ${far}. With ${n} points the last one is ${n - 1}.`
      if (new Set(lines.map(([a, b]) => Math.min(a, b) * n + Math.max(a, b))).size < lines.length) return 'Two points may be joined by one line only.'
    },
  },
  examples: [
    { in: { n: 6, lines: [[0, 1], [5, 2], [1, 4], [3, 0], [4, 3], [1, 5], [2, 1], [0, 4]] }, out: true, why: 'The stroke 0, 3, 4, 1, 5, 2, 1, 0, 4 draws each of the eight lines once.' },
    { in: { n: 4, lines: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]] }, out: false, why: 'A square with both diagonals. At all four points three lines meet, and only two of them could be start and end.' },
    { in: { n: 6, lines: [[0, 2], [2, 4], [4, 0], [1, 3], [3, 5], [5, 1]] }, out: false, why: 'Two triangles that do not touch. Each can be drawn in one stroke, but in between the bag has to be lifted.' },
    { in: { n: 6, lines: [[5, 1], [1, 2], [2, 5], [5, 3], [3, 0], [0, 5]] }, out: true, why: 'Two triangles that meet at point 5. Point 4 has no line, so it does not matter.' },
  ],
  hidden: [
    { name: 'A single line', in: { n: 2, lines: [[1, 0]] }, breaks: 'Code that allows no odd point at all.', catches: ['Allows no odd point at all'] },
    { name: 'A star with three rays', in: { n: 4, lines: [[2, 0], [2, 1], [2, 3]] }, breaks: 'Code that only looks if everything hangs together.', catches: ['Only looks if everything hangs together'] },
    { name: 'Two lines far apart', in: { n: 5, lines: [[0, 3], [1, 4]] }, breaks: 'Code that follows each piece by itself: each of the two lines can be drawn in one stroke, both together cannot.' },
    { name: 'A ring', in: { n: 5, lines: [[0, 2], [2, 4], [4, 1], [1, 3], [3, 0]] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'A ring and a line beside it', in: { n: 6, lines: [[0, 1], [1, 2], [2, 0], [4, 5]] }, breaks: 'Code that counts the odd points and nothing else.', catches: ['Counts the odd points and nothing else'] },
    { name: 'A house with a cross inside', in: { n: 5, lines: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3], [2, 4], [4, 3]] }, breaks: 'Code that allows no odd point at all.', catches: ['Allows no odd point at all'] },
    { name: 'A line with a point left over', in: { n: 7, lines: [[6, 1], [1, 4], [4, 2]] }, breaks: 'Code that demands that points without lines are reached too.', catches: ['Allows no odd point at all', 'Demands that points without lines are reached too'] },
    { name: 'A ring with two tails at one point', in: { n: 6, lines: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [0, 5]] }, breaks: 'Code that allows no odd point at all.', catches: ['Allows no odd point at all'] },
    { name: 'A ring of four and a line apart', in: { n: 6, lines: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5]] }, breaks: 'Code that counts the odd points and nothing else.', catches: ['Counts the odd points and nothing else'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Try every stroke” runs out of time here.', catches: ['try-every-stroke'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every stroke” runs out of memory here in JavaScript and Python.', catches: ['try-every-stroke: js, python'] },
  ],
  random(r, n) {
    if (n > 7) {
      // One large ring, two separate ones, or a ring that is torn in two places
      const mix = r.shuffle(upTo(n)), half = Math.floor(n / 2), kind = r.int(0, 2)
      const ring = (from, to) => upTo(to - from).map((i) => [mix[from + i], mix[from + ((i + 1) % (to - from))]])
      return { n, lines: r.shuffle(kind === 1 ? [...ring(0, half), ...ring(half, n)] : ring(0, n)).slice(kind === 2 ? 2 : 0) }
    }
    // A stroke that never draws a line twice, often with one or two lines more
    const size = r.int(3, 7), used = new Map(), key = (a, b) => Math.min(a, b) * size + Math.max(a, b)
    let at = r.int(0, size - 1)
    for (let left = r.int(2, 7); left > 0; left--) {
      const next = upTo(size).filter((x) => x !== at && !used.has(key(at, x)))
      if (!next.length) break
      const to = r.pick(next)
      used.set(key(at, to), r.chance(0.5) ? [at, to] : [to, at])
      at = to
    }
    for (let more = r.int(0, 2); more > 0; more--) { const a = r.int(0, size - 2), b = r.int(a + 1, size - 1); if (!used.has(key(a, b))) used.set(key(a, b), [a, b]) }
    return { n: size, lines: r.shuffle([...used.values()]) }
  },
  worst: (n) => ({ n, lines: upTo(n).map((i) => [i, (i + 1) % n]) }),
  approaches: [{ code: { js: `
function oneStroke(n, lines) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const ends = Array(n).fill(0);

  function find(point) {
    while (parent[point] !== point) {
      parent[point] = parent[parent[point]];
      point = parent[point];
    }
    return point;
  }

  let odd = 0, parts = 0;                      //@ begin
  for (const line of lines) {
    for (const point of line) {
      if (ends[point] === 0) parts++;          //@ count new
      ends[point]++;
      odd += ends[point] % 2 === 1 ? 1 : -1;   //@ count
    }
    const one = find(line[0]), two = find(line[1]);
    if (one !== two) {                         //@ join
      parent[one] = two;                       //@ hang
      parts--;                                 //@ hang
    }
  }
  return parts === 1 && odd <= 2;              //@ end
}
` } }],
}
