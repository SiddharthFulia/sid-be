// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function build(r, n, up) {
  let row = '', open = 0
  for (let left = n; left > 0; left--) if (!open || (left > open && r.chance(up))) { row += '('; open++ } else { row += ')'; open-- }
  return row
}
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'unpackOnce',
    takes: { line: { type: 'string', label: 'Line of boxes', letters: '()', lettersSay: 'only round brackets', least: 2, upTo: 200000, most: 12 } },
    gives: 'string',
    valid: ({ line }) => {
      let open = 0
      for (const c of line) { open += c === '(' ? 1 : -1; if (open < 0) return 'There is a right wall without a left one before it.' }
      return open ? 'A box has no right wall.' : undefined
    },
  },
  examples: [
    { in: { line: '((()))()()' }, out: '(())', why: 'Three boxes stand on the floor. Only the first one held something, a box with another box in it. This box stays as it is.' },
    { in: { line: '(()()(()))' }, out: '()()(())', why: 'A single box stands on the floor, with three boxes in it. Only the outer one goes. The last of the three still holds its own.' },
    { in: { line: '()()()()' }, out: '', why: 'All four boxes are empty. They are thrown away and nothing is left.' },
  ],
  hidden: [
    { name: 'One empty box', in: { line: '()' }, breaks: 'Unpacking only boxes that hold something. An empty one on the floor is thrown away too.', catches: ['Leaves empty boxes standing'] },
    { name: 'Three empty boxes', in: { line: '()()()' }, breaks: 'Taking away the first and the last bracket of the line. Each of the three boxes stands on the floor.', catches: ['Takes off only the first and the last bracket', 'Leaves empty boxes standing'] },
    { name: 'One box full of boxes', in: { line: '(()()())' }, breaks: 'Ending a box at the first right wall. The outer one ends only at the last bracket.', catches: ['Ends a box at the first right wall'] },
    { name: 'Four boxes inside each other', in: { line: '(((())))' }, breaks: 'Making one bracket out of each double one. Only the outermost of four levels may go, and this way two are gone.', catches: ['Makes one bracket out of two equal neighbours'] },
    { name: 'A full one beside an empty one', in: { line: '((())())' }, breaks: 'The double brackets again. The left walls lose one and the right walls two, so the new line is not even valid.', catches: ['Makes one bracket out of two equal neighbours'] },
    { name: 'An empty box between two full ones', in: { line: '(())()(())' }, breaks: 'Code that leaves an empty box where it is, because there is nothing to unpack.', catches: ['Leaves empty boxes standing', 'Takes off only the first and the last bracket'] },
    { name: 'Deep on the right side', in: { line: '(()((())))' }, breaks: 'Waiting for the first right wall. The outer box holds two boxes, and the first right wall belongs to the smaller one.', catches: ['Ends a box at the first right wall'] },
    { name: 'Largest size, all inside each other', size: 200000, make: (r, n) => ({ line: '('.repeat(n / 2) + ')'.repeat(n / 2) }), want: ({ line }) => line.slice(1, -1), breaks: 'A function that calls itself for each box inside. Here it goes 100,000 calls deep.', catches: ['Ends a box at the first right wall'] },
    { name: 'Largest size, only empty boxes', size: 200000, make: (r, n) => ({ line: '()'.repeat(n / 2) }), want: () => '', breaks: 'Cutting the walls out of the text one by one. All 200,000 of them have to go.', catches: ['Leaves empty boxes standing', 'Takes off only the first and the last bracket'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Every rule that only looks at the neighbours of a bracket and not at all that is open around it.', catches: ['Makes one bracket out of two equal neighbours', 'Ends a box at the first right wall'] },
  ],
  random: (r, n = 2 * r.int(1, 6)) => ({ line: build(r, n - (n % 2), n > 12 ? 0.5 : r.pick([0.35, 0.5, 0.65])) }),
  worst: (n) => ({ line: build({ chance: () => true }, n - (n % 2), 1) }),
  approaches: [{ code: { js: `
function unpackOnce(line) {
  const rest = [];
  let open = 0;                     //@ begin
  for (const wall of line) {
    if (wall === ")") {
      open--;                       //@ closes
    }
    if (open > 0) {                 //@ look
      rest.push(wall);              //@ keep
    }
    if (wall === "(") {
      open++;                       //@ opens
    }
  }
  return rest.join("");             //@ end
}
` } }],
}
