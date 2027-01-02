// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const GOAL = '12345678.'
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const NEXT = [[1, 3], [0, 2, 4], [1, 5], [0, 4, 6], [1, 3, 5, 7], [2, 4, 8], [3, 7], [4, 6, 8], [5, 7]]
function after(board) {
  const gap = board.indexOf('.'), boards = []
  for (const p of NEXT[gap]) boards.push(p < gap ? `${board.slice(0, p)}.${board.slice(p + 1, gap)}${board[p]}${board.slice(gap + 1)}` : `${board.slice(0, gap)}${board[p]}${board.slice(gap + 1, p)}.${board.slice(p + 1)}`)
  return boards
}
const pairsOf = (board) => { const tiles = board.replace('.', ''); return range(0, 8).flatMap((i) => range(i + 1, 8).filter((j) => tiles[i] > tiles[j]).map((j) => [tiles[i], tiles[j]])) }
const FAR = ['64785.321', '8672543.1']
const mixed = (r) => r.shuffle([...GOAL]).join('')
const swapped = (board) => { const [a, b] = board.replace('.', ''); return [...board].map((c) => (c === a ? b : c === b ? a : c)).join('') }
const odd = (r) => { const board = mixed(r); return pairsOf(board).length % 2 ? board : swapped(board) }
const even = (r) => { const board = mixed(r); return pairsOf(board).length % 2 ? swapped(board) : board }
const JS = `
const GOAL = '12345678.';
const NEXT = [
  [1, 3], [0, 2, 4], [1, 5], [0, 4, 6], [1, 3, 5, 7], [2, 4, 8], [3, 7], [4, 6, 8], [5, 7]
];

function slide(board, a, b) {
  const low = Math.min(a, b), high = Math.max(a, b);
  const middle = board[high] + board.slice(low + 1, high) + board[low];
  return board.slice(0, low) + middle + board.slice(high + 1);
}

function after(board) {
  const gap = board.indexOf('.');
  return NEXT[gap].map((place) => slide(board, gap, place));
}

function hasWay(board) {
  const tiles = board.replace('.', '');
  let wrong = 0;
  for (let i = 0; i < 8; i++) {
    for (let j = i + 1; j < 8; j++) if (tiles[i] > tiles[j]) wrong++;    //@ pairs
  }
  return wrong % 2 === 0;                              //@ pairs
}
`
export default {
  level: 'hard',
  sections: ['shortest-paths', 'backtracking'],
  call: {
    name: 'fewestMoves',
    takes: { boards: { type: 'string[]', label: 'Boards, row by row', least: 1, upTo: 10000, most: 5 } },
    gives: 'int[]',
    valid({ boards }) {
      const wrong = boards.find((b) => [...b].sort().join('') !== '.12345678')
      if (wrong !== undefined) return `“${wrong.slice(0, 12)}” is no board. It needs the digits 1 to 8 and one dot, such as 1234567.8.`
    },
  },
  examples: [
    { in: { boards: ['1524.3786', '1234568.7', '1235.7486'] }, out: [4, -1, 8], why: 'In the first one 5 slides down, 2 to the left, 3 up and 6 up. In the second one just 8 and 7 are swapped, and no sliding helps. The third one takes 8 moves.' },
    { in: { boards: [GOAL] }, out: [0], why: 'Everything is in order already, so nothing has to move.' },
    { in: { boards: ['123.45678'] }, out: [15], why: 'Read row by row, the numbers stand in the right order. But 6 cannot slide from the beginning of the last row to the end of the one above, so it is a long way.' },
  ],
  hidden: [
    { name: 'The order itself in between', in: { boards: ['123456.78', GOAL, '123456.78'] }, breaks: 'Taking the 0 of a finished board for “not found”. And the same board comes twice, so it needs two answers.', catches: ['Takes 0 for not found'] },
    { name: 'One slide away', in: { boards: ['1234567.8', '12345.786'] }, breaks: 'Counting the gap like a tile when you look for pairs in the wrong order. Both boards are one move from the goal.', catches: ['Counts the gap like a tile'] },
    { name: 'Two swapped tiles', in: { boards: ['12345687.'] }, breaks: 'Believing that every board has a way. Just two tiles in the wrong order, and no number of slides will do.', catches: ['Puts any tile into the gap', 'Adds up the distances'] },
    { name: 'Two swapped pairs', in: { boards: ['21345687.'] }, breaks: 'Giving up because tiles are swapped. One swapped pair has no way, but with two of them there is one again.', catches: ['Adds up the distances'] },
    { name: 'The gap in front', in: { boards: ['.12345678'] }, breaks: 'Aiming at the order with the gap in the first place. It has to be in the last one, and that is 22 moves away.', catches: ['Wants the gap in front'] },
    { name: 'At the end of a row', in: { boards: ['12.345678', '12345.678'] }, breaks: 'Going one place to the left or right in the text. From the end of a row that leads into the next row, where no tile can slide.', catches: ['Slides over the edge of a row'] },
    { name: 'The two farthest boards', in: { boards: FAR }, breaks: 'Stopping the search after 20 or 30 rings. These two are the only ones that need 31 moves, and no board needs more.', catches: ['Slides over the edge of a row'] },
    { name: 'Largest size, by chance', size: 10000, make: 'random', breaks: 'Searching anew for each board. Half of them have a way, and each search looks at tens of thousands of boards.', catches: ['search-for-each', 'Adds up the distances'] },
    { name: 'Largest size, all can be solved', size: 10000, make: (r, n) => ({ boards: range(0, n).map(() => even(r)) }), breaks: 'Searching anew for each board. Knowing beforehand which ones have no way saves nothing here.', catches: ['search-for-each', 'Slides over the edge of a row'] },
    { name: 'Largest size, none can be solved', size: 10000, make: (r, n) => ({ boards: range(0, n).map(() => odd(r)) }), want: ({ boards }) => boards.map(() => -1), breaks: 'Searching until nothing new turns up, for each board anew. That is 181,440 boards every time, and the order is not among them.', catches: ['Puts any tile into the gap'] },
    { name: 'Largest size, the same two far ones', size: 10000, make: (r, n) => ({ boards: range(0, n).map(() => r.pick(FAR)) }), want: ({ boards }) => boards.map(() => 31), breaks: 'Searching anew although the same board was asked for before. Each of these searches runs through nearly all boards there are.', catches: ['search-for-each'] },
  ],
  random(r, n = r.int(1, 5)) {
    const near = () => { let board = GOAL; for (let k = r.int(0, 12); k > 0; k--) board = r.pick(after(board)); return board }
    return { boards: range(0, n).map(() => (n > 8 ? mixed(r) : r.chance(0.2) ? odd(r) : near())) }
  },
  worst: (n) => ({ boards: range(0, n).map((i) => FAR[i % 2]) }),
  approaches: [{ code: { js: `
${JS.trim()}

function fewestMoves(boards) {
  const known = new Map([[GOAL, 0]]), waiting = [GOAL];    //@ begin
  const missing = new Set(boards.filter(hasWay));      //@ begin
  for (let i = 0; missing.size > 0; i++) {
    const board = waiting[i];
    missing.delete(board);                             //@ met
    for (const other of after(board)) {
      if (known.has(other)) continue;
      known.set(other, known.get(board) + 1);          //@ ring
      waiting.push(other);                             //@ ring
    }
  }
  return boards.map((board) => known.get(board) ?? -1);    //@ look
}
` } }],
}
