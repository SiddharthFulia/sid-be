// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'countWalks',
    takes: {
      rows: { type: 'int', label: 'Rows of the board', min: 1, max: 20, most: 5 },
      cols: { type: 'int', label: 'Columns of the board', min: 1, max: 20, most: 6 },
    },
    gives: 'long',
  },
  examples: [
    { in: { rows: 3, cols: 5 }, out: 41, why: '6 walks have two slanting moves, 20 have one of them, and 15 have none.' },
    { in: { rows: 2, cols: 4 }, out: 7, why: 'He changes the row once: straight down in one of 4 columns, or slantwise in one of 3 places.' },
    { in: { rows: 1, cols: 5 }, out: 1, why: 'With a single row there is no room for a slanting move. He goes straight to the right.' },
  ],
  hidden: [
    { name: 'A single field', in: { rows: 1, cols: 1 }, breaks: 'Returning 0 because there is nothing to walk. To stay where he is counts as one walk.', catches: ['Adds 1 for each move'] },
    { name: 'The smallest square', in: { rows: 2, cols: 2 }, breaks: 'Leaving the slanting move out next to the edge. It is possible from the very first field.', catches: ['Takes the slanting move one row too late', 'Only goes right and down'] },
    { name: 'A single column', in: { rows: 6, cols: 1 }, breaks: 'Counting three possibilities for each move. With one column there is only the move down.', catches: ['Counts three possibilities for each move'] },
    { name: 'Two rows', in: { rows: 2, cols: 6 }, breaks: 'Adding the left neighbour twice. This happens when the slanting number was written over already.', catches: ['Uses the new number for the slanting move'] },
    { name: 'Two columns', in: { rows: 5, cols: 2 }, breaks: 'Mixing up rows and columns. The board is high and narrow, and there are 9 walks.' },
    { name: 'Four by four', in: { rows: 4, cols: 4 }, breaks: 'Guessing the rule from small boards. After 1, 3 and 13 comes 63.', catches: ['Uses the new number for the slanting move'] },
    { name: 'Wider than high', in: { rows: 3, cols: 6 }, breaks: 'A table with rows and columns swapped. It reads past the end of a row, or leaves the last columns empty.' },
    { name: 'Largest size', size: 20, make: (r, n) => ({ rows: n, cols: n }), want: () => 45849429914943, breaks: 'Walking every walk, or counting with 32 bits. There are more than 45 million million of them.', catches: ['walk-every-walk', 'Only goes right and down'] },
    { name: 'Largest size, a narrow strip', size: 20, make: (r, n) => ({ rows: 1, cols: n }), want: () => 1, breaks: 'A rule that multiplies for every move. In a single row there is never a choice.', catches: ['Counts three possibilities for each move', 'Adds 1 for each move'] },
    { name: 'Nearly the largest', size: 20, make: (r, n) => ({ rows: n - 1, cols: n }), want: () => 18885056428537, breaks: 'A recursion that asks for the same field again and again. Even one row less does not save it.', catches: ['walk-every-walk'] },
  ],
  random: (r, n) => (n ? { rows: n, cols: n } : { rows: r.int(1, 5), cols: r.int(1, 6) }),
  approaches: [{ code: { js: `
function countWalks(rows, cols) {
  const line = new Array(cols).fill(1);                    //@ ones
  for (let r = 1; r < rows; r++) {
    let slant = line[0];                                   //@ turn
    for (let c = 1; c < cols; c++) {
      const above = line[c];
      line[c] = above + line[c - 1] + slant;               //@ add
      slant = above;                                       //@ keep
    }
  }
  return line[cols - 1];                                   //@ end
}
` } }],
}
