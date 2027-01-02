// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turnOf = (size, f) => (f % size) * size + size - 1 - Math.floor(f / size)
const aroundOf = (size, f) => [f >= size ? f - size : -1, f % size ? f - 1 : -1, f % size < size - 1 ? f + 1 : -1, f < size * (size - 1) ? f + size : -1].filter((x) => x >= 0)
const least = (xs) => xs.reduce((a, b) => (b < a ? b : a))
const play = (size, count, next) => {
  const board = new Int8Array(size * size).fill(-1), moves = []
  for (let i = 0; i < count; i++) {
    let field = -1
    for (let tries = 0; tries < 60; tries++) {
      const f = next(i)
      if (f < 0) break
      if (board[f] < 0) { field = f; break }
    }
    if (field >= 0) {
      board[field] = i % 2
      for (const f of aroundOf(size, field)) if (board[f] === 1 - (i % 2)) board[f] = -1
    }
    moves.push(field)
  }
  return { size, moves }
}
const big = (n) => (n > 2000 ? 80 : 6)
const depth = (size, f) => Math.min(f % size, size - 1 - (f % size), Math.floor(f / size), size - 1 - Math.floor(f / size))
const ringOf = (size) => range(0, size * size).filter((f) => depth(size, f) < size / 5 - 0.5)
const after = (crowd, next) => (i) => (i < 2 * crowd.length ? (i % 2 ? -1 : crowd[i / 2]) : next())
const NEAR = {
  python: `
def neighbours(size):
    around = [[] for _ in range(size * size)]
    for field in range(size * size):
        if field % size > 0:
            around[field].append(field - 1)
            around[field - 1].append(field)
        if field >= size:
            around[field].append(field - size)
            around[field - size].append(field)
    return around
`,
  js: `
function neighbours(size) {
  const around = Array.from({ length: size * size }, () => []);
  for (let field = 0; field < size * size; field++) {
    if (field % size > 0) {
      around[field].push(field - 1);
      around[field - 1].push(field);
    }
    if (field >= size) {
      around[field].push(field - size);
      around[field - size].push(field);
    }
  }
  return around;
}
`,
  java: `
  static int[][] neighbours(int size) {
    int[][] around = new int[size * size][];
    for (int field = 0; field < size * size; field++) {
      int[] found = new int[4];
      int many = 0;
      if (field % size > 0) found[many++] = field - 1;
      if (field % size < size - 1) found[many++] = field + 1;
      if (field >= size) found[many++] = field - size;
      if (field < size * (size - 1)) found[many++] = field + size;
      around[field] = Arrays.copyOf(found, many);
    }
    return around;
  }
`,
  cpp: `
vector<vector<int>> neighbours(int size) {
  vector<vector<int>> around(size * size);
  for (int field = 0; field < size * size; field++) {
    if (field % size > 0) {
      around[field].push_back(field - 1);
      around[field - 1].push_back(field);
    }
    if (field >= size) {
      around[field].push_back(field - size);
      around[field - size].push_back(field);
    }
  }
  return around;
}
`,
}
const MARKS = {
  python: `
def four_sides(size):
    turned = [field % size * size + size - 1 - field // size
              for field in range(size * size)]
    marks = []
    for _ in range(2):
        sides = [[getrandbits(64) for _ in range(size * size)]]
        for _ in range(3):
            sides.append([sides[-1][field] for field in turned])
        marks.append(list(zip(*sides)))
    return marks
`,
  js: `
// Numbers of 64 bits in two halves: for each piece and field four upper and four lower ones
function fourSides(size) {
  const fields = size * size, marks = new Int32Array(2 * fields * 8);
  const own = new Int32Array(4 * fields).map(() => Math.random() * 2 ** 32);
  for (let piece = 0; piece < 2; piece++) {
    for (let field = 0; field < fields; field++) {
      for (let side = 0, to = field; side < 4; side++) {
        const at = (piece * fields + field) * 8 + side;
        marks[at] = own[(piece * fields + to) * 2];
        marks[at + 4] = own[(piece * fields + to) * 2 + 1];
        to = (to % size) * size + size - 1 - Math.floor(to / size);
      }
    }
  }
  return marks;
}

// Sets take whole numbers up to 53 bits, so the upper 11 bits choose one of many sets
function wasThere(seen, who, sides) {
  let side = 0;
  for (let i = 1; i < 4; i++) {
    const less = sides[i] - sides[side] || sides[i + 4] - sides[side + 4];
    if (less < 0) side = i;
  }
  const high = sides[side] >>> 0, low = sides[side + 4] >>> 0;
  const set = seen[who * 2048 + (high >>> 21)], key = (high % 2 ** 21) * 2 ** 32 + low;
  const old = set.has(key);
  set.add(key);
  return old;
}
`,
  java: `
  static long[][] fourSides(int size) {
    SplittableRandom random = new SplittableRandom();
    int fields = size * size;
    long[][] marks = new long[2][4 * fields];
    for (long[] mark : marks) {
      for (int field = 0; field < fields; field++) {
        long number = random.nextLong();
        for (int side = 0, to = field; side < 4; side++) {
          mark[4 * to + side] = number;
          to = size * (size - 1 - to % size) + to / size;
        }
      }
    }
    return marks;
  }
`,
  cpp: `
using Sides = array<unsigned long long, 4>;

vector<vector<Sides>> fourSides(int size) {
  mt19937_64 random(random_device{}());
  vector<vector<Sides>> marks(2, vector<Sides>(size * size));
  for (auto& mark : marks) {
    for (int field = 0; field < size * size; field++) {
      const unsigned long long number = random();
      for (int side = 0, to = field; side < 4; side++) {
        mark[to][side] = number;
        to = size * (size - 1 - to % size) + to / size;
      }
    }
  }
  return marks;
}
`,
}
export default {
  level: 'very hard',
  sections: ['hashing'],
  time: 2000,
  call: {
    name: 'seenBefore',
    takes: {
      size: { type: 'int', label: 'Rows and columns', min: 1, max: 80, most: 3 },
      moves: { type: 'int[]', label: 'Field of each move, -1 to pass', min: -1, max: 6399, least: 1, upTo: 1000000, most: 9 },
    },
    gives: 'string',
    valid: ({ size, moves }) => {
      const board = new Int8Array(size * size).fill(-1)
      for (const [i, field] of moves.entries()) {
        if (field >= size * size) return `The fields go from 0 to ${size * size - 1}.`
        if (field < 0) continue
        if (board[field] >= 0) return `Move ${i + 1} goes to field ${field}, but a piece lies there.`
        board[field] = i % 2
        for (const f of aroundOf(size, field)) if (board[f] === 1 - (i % 2)) board[f] = -1
      }
    },
  },
  examples: [
    { in: { size: 3, moves: [0, 5, 2, 1, 2, 3] }, out: '000010', why: 'After the fifth move a single cross lies in a corner and rings are next, as after the first move. The boards differ only by a quarter turn. The last position is the mirror image of the second one, and that does not count.' },
    { in: { size: 2, moves: [-1, -1, 3, -1, -1] }, out: '01001', why: 'After two passes the board is empty and crosses are next, as at the start. After the fourth move the board is the one from the third, but the other player is next.' },
  ],
  hidden: [
    { name: 'One pass and nothing else', in: { size: 1, moves: [-1] }, breaks: 'Looking at the board alone. It is as empty as at the start, but now rings are next, and that is new.', catches: ['Forgets whose turn it is'] },
    { name: 'A single field', in: { size: 1, moves: [0, -1, -1, -1] }, breaks: 'Leaving out whose turn it is. The board stays the same after the first move, and yet the second position is new.', catches: ['Forgets whose turn it is'] },
    { name: 'Nobody wants to begin', in: { size: 2, moves: [-1, -1, -1] }, breaks: 'Starting with an empty memory. The board before the first move is a position as well.', catches: ['Forgets the empty board at the start'] },
    { name: 'From corner to corner', in: { size: 3, moves: [0, 1, 2, 5, 8] }, breaks: 'Comparing the boards only as they lie. A lone piece in any corner is the same position.', catches: ['Looks from one side only'] },
    { name: 'The mirror image', in: { size: 3, moves: [1, 6, 7, 8, 7, 0] }, breaks: 'Counting mirrored boards as equal. Nobody can walk round the table and see the mirror image.', catches: ['Takes mirrored boards for equal'] },
    { name: 'End of a row', in: { size: 3, moves: [2, 3, 6, 5, 3] }, breaks: 'Taking field 3 for a neighbour of field 2. It lies at the beginning of the next row.', catches: ['Takes pieces round the edge'] },
    { name: 'Four at one blow', in: { size: 3, moves: [1, -1, 3, -1, 5, -1, 7, 4, 1] }, breaks: 'Forgetting to take pieces away, or taking only one. The ring in the middle takes four crosses, and the last cross is as alone as the first.', catches: ['Leaves the taken pieces on the board'] },
    { name: 'Cross or ring', in: { size: 3, moves: [7, 1, 5, 6, 3] }, breaks: 'Giving a cross and a ring on the same field the same number. At the end the same fields are taken as after move 3, seen from another side, but not by the same players.', catches: ['The same number for cross and ring'] },
    { name: 'Two thousand moves on a small board', size: 2000, make: (r, n) => play(6, n, () => (r.chance(0.05) ? -1 : r.pick([8, 9, 13, 14, 15, 16, 19, 20, 21, 22, 26, 27]))), breaks: 'Any slip with sides, turns or taken pieces. On a few fields of a small board positions come back again and again.', catches: ['Looks from one side only', 'Takes mirrored boards for equal', 'The same number for cross and ring'] },
    { name: 'Largest size, by chance', size: 1000000, make: 'random', breaks: 'Looking at all 6,400 fields after each move. Only one to five of them have changed.', catches: ['each-board-as-a-text', 'one-number-for-a-board', 'Numbers of 30 bits'] },
    { name: 'Largest size, one piece walks in a ring', size: 1000000, make: (r, n) => { const size = big(n), crowd = ringOf(size), inside = (f) => depth(size, f) > Math.floor(size / 5); let at = -1; return play(size, n, after(crowd, () => (at = r.pick(at < 0 ? range(0, size * size).filter(inside) : aroundOf(size, at).filter(inside))))) }, want: ({ size, moves }) => { const seen = new Set(), calm = moves.lastIndexOf(-1); return moves.map((f, i) => { if (i <= calm) return '0'; const all = [f]; while (all.length < 4) all.push(turnOf(size, all.at(-1))); const key = Math.min(...all) * 2 + (i % 2), old = seen.has(key); seen.add(key); return old ? '1' : '0' }).join('') }, breaks: 'Going through all pieces after each move. More than 4,000 crosses lie still, and a single piece walks between them.', catches: ['each-board-as-a-text', 'one-number-for-a-board'] },
    { name: 'Largest size, a fight in the middle', size: 1000000, make: (r, n) => { const size = big(n), half = size / 2, wide = n > 2000 ? 2 : 1; return play(size, n, after(ringOf(size), () => (r.chance(0.01) ? -1 : (half - wide + r.int(0, 2 * wide - 1)) * size + half - wide + r.int(0, 2 * wide - 1)))) }, breaks: 'Skipping the look from four sides because it is hardly ever needed. In the middle of the board turned positions are common.', catches: ['each-board-as-a-text', 'one-number-for-a-board'] },
    { name: 'Largest size, many passes', size: 1000000, make: (r, n) => { const size = big(n); return play(size, n, () => (r.chance(0.2) ? -1 : r.int(0, size * size - 1))) }, breaks: 'Short random numbers. Among nearly a million positions some differ and still get the same number.', catches: ['each-board-as-a-text', 'one-number-for-a-board', 'Numbers of 30 bits'] },
    { name: 'Largest size, only the last rows', size: 1000000, make: (r, n) => { const size = big(n), line = size * Math.floor(size * 2 / 3); return play(size, n, after(range(0, line), () => r.int(line, size * size - 1))) }, breaks: 'Hoping that short numbers are enough because most of the board never changes. What counts is how many positions there are.', catches: ['each-board-as-a-text', 'one-number-for-a-board', 'Numbers of 30 bits'] },
  ],
  random: (r, n) => {
    const size = n ? big(n) : r.int(1, 3)
    return play(size, n ?? r.int(1, 9), () => (!n && r.chance(0.15) ? -1 : r.int(0, size * size - 1)))
  },
  approaches: [{ code: { js: `${NEAR.js}${MARKS.js}
function seenBefore(size, moves) {
  const fields = size * size, around = neighbours(size), marks = fourSides(size);
  const board = new Int8Array(fields).fill(-1), sides = new Int32Array(8);
  const join = (piece, field) => {
    const at = (piece * fields + field) * 8;
    for (let i = 0; i < 8; i++) sides[i] ^= marks[at + i];
  };
  const seen = Array.from({ length: 4096 }, () => new Set());
  wasThere(seen, 0, sides);                    //@ begin
  const answer = [];
  let who = 0;
  for (const field of moves) {
    if (field >= 0) {
      board[field] = who;
      join(who, field);                        //@ place
      for (const beside of around[field]) {
        if (board[beside] === 1 - who) {
          board[beside] = -1;
          join(1 - who, beside);               //@ take
        }
      }
    }
    who = 1 - who;
    answer.push(wasThere(seen, who, sides) ? '1' : '0');   //@ ask
  }
  return answer.join('');                      //@ end
}
` } }],
}
