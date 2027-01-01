// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['backtracking', 'dp-grids'],
  call: {
    name: 'waysUp',
    takes: { stairs: { type: 'int', label: 'Steps of the staircase', min: 1, max: 75, most: 7 } },
    gives: 'long',
  },
  examples: [
    { in: { stairs: 5 }, out: 8, why: 'With leaps of one only there is 1 way. With one leap of two there are 4, and with two such leaps there are 3. That makes 8.' },
    { in: { stairs: 2 }, out: 2, why: 'Two small leaps or one large one.' },
    { in: { stairs: 7 }, out: 21, why: 'If the first leap takes one step, 6 are left with 13 ways. If it takes two, 5 are left with 8 ways.' },
  ],
  cases: [
    { name: 'One step', in: { stairs: 1 } },
    { name: 'Three steps', in: { stairs: 3 } },
    { name: 'Four steps', in: { stairs: 4 } },
    { name: 'Six steps', in: { stairs: 6 } },
    { name: 'Ten steps', in: { stairs: 10 } },
    { name: 'Thirty steps', in: { stairs: 30 } },
  ],
  large: [50, 75],
  random: (r, n) => ({ stairs: n ? n - r.int(1, 5) : r.int(1, 7) }),
  worst: (n) => ({ stairs: n }),
  approaches: [{ code: { js: `
function waysUp(stairs) {
  let before = 1, here = 1;                      //@ begin
  for (let step = 2; step <= stairs; step++) {
    const next = before + here;                  //@ add
    before = here;                               //@ add
    here = next;                                 //@ add
  }
  return here;                                   //@ end
}
` } }],
}
