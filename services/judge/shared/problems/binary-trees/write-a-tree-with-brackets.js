// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
function levels(cells) {
  const deep = [1]
  kidsOf(cells).forEach((k, i) => k.forEach((x) => { if (x !== null) deep[x] = deep[i] + 1 }))
  return deep.at(-1)
}
function long(n, side, most = 480) {
  const line = n < 4 ? n : Math.min(most, n >> 1), out = [1]
  for (let i = 1; i < line; i++) out.push(...(side(i) ? [null, i % 9] : [i % 9, null]))
  for (let i = line; i < n; i++) out.push(i % 9)
  while (out.at(-1) === null) out.pop()
  return out
}
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'planAsText',
    takes: { root: { type: 'tree', label: 'Stations, level by level', min: 0, max: 9999, least: 1, upTo: 50000, most: 9 } },
    gives: 'string',
    valid: ({ root }) => (levels(root) > 500 ? 'At most 500 stations lie behind each other.' : undefined),
  },
  examples: [
    { in: { root: [6, 14, 3, null, 8, 5] }, out: '6(14()(8))(3(5))', why: 'From 14 only a right track goes on, so `()` stands before `(8)`. From 3 only a left one does, and nothing has to be added.' },
    { in: { root: [25, 0, 7] }, out: '25(0)(7)', why: 'Two tracks, two pairs of brackets. At 0 and 7 the tracks end.' },
    { in: { root: [9, null, 2, null, 40] }, out: '9()(2()(40))', why: 'The track always turns right. Each time the empty pair says that nothing goes left.' },
  ],
  hidden: [
    { name: 'A single station', in: { root: [7] }, breaks: 'Writing empty brackets where no track goes on. The whole text is one number.' },
    { name: 'One track to the left', in: { root: [4, 31] }, breaks: 'Writing a second, empty pair for the right side. It tells the reader nothing new.', catches: ['Always writes two pairs or none'] },
    { name: 'One track to the right', in: { root: [4, null, 31] }, breaks: 'Leaving out the empty pair. Then the text is the same as for a track to the left.', catches: ['Leaves out the empty pair'] },
    { name: 'Left, right, left', in: { root: [3, 5, null, null, 2, 8] }, breaks: 'Deciding once for the whole plan. Only 5 has a right track without a left one, so only there an empty pair stands.', catches: ['Leaves out the empty pair', 'Always writes two pairs or none'] },
    { name: 'Two stations next to each other', in: { root: [10, 20, 30, 1, 2, 3, 4] }, breaks: 'Putting both tracks into one pair of brackets. Then nobody can tell where the left one ends.', catches: ['Puts both tracks into one pair'] },
    { name: 'The largest number and 0', in: { root: [0, null, 9999, 0] }, breaks: 'Asking whether the number is 0 when you mean a missing station.', catches: ['Takes station 0 for a gap'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Small mistakes with the brackets. All four cases occur here thousands of times.', catches: ['Leaves out the empty pair', 'Always writes two pairs or none', 'Puts both tracks into one pair'] },
    { name: 'Largest size, always two tracks', size: 50000, make: (r, n) => ({ root: r.ints(n, 1000, 9999) }), breaks: 'Hanging every piece onto one long text, where that copies the whole text each time. It has almost 300,000 letters here.', catches: ['Puts both tracks into one pair'] },
    { name: 'Largest size, as deep as allowed', size: 50000, make: (r, n) => ({ root: n < 1100 ? long(n, () => r.chance(0.5)) : long(n, () => r.chance(0.5), 485) }), breaks: 'Walking down from the top again for each station. Here 485 stations lie in one line, and all others behind the last one.', catches: ['Leaves out the empty pair'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ root: r.tree(n, 0, n > 8 ? 9999 : 20) }),
  worst: (n) => ({ root: long(n, () => false) }),
  approaches: [{ code: { js: `
function planAsText(root) {
  const pieces = [];
  function write(station) {
    pieces.push(station.value);              //@ number
    if (station.left) {
      pieces.push("(");                      //@ left
      write(station.left);
      pieces.push(")");                      //@ close
    } else if (station.right) {
      pieces.push("()");                     //@ gap
    }
    if (station.right) {
      pieces.push("(");                      //@ right
      write(station.right);
      pieces.push(")");                      //@ back
    }
  }
  write(root);
  return pieces.join("");                    //@ end
}
` } }],
}
