// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'countChains',
    takes: {
      beads: { type: 'int', label: 'Beads on the string', min: 1, max: 20, most: 6 },
      colours: { type: 'int', label: 'Colours', min: 1, max: 6, most: 3 },
    },
    gives: 'long',
  },
  examples: [
    { in: { beads: 4, colours: 2 }, out: 10, why: 'Two colours A and B give 2 · 2 · 2 · 2 = 16 rows. Six of them have three alike in a row: AAAA, AAAB, BAAA and the same three with A and B exchanged.' },
    { in: { beads: 2, colours: 3 }, out: 9, why: 'Two beads can’t break the rule, so all 3 · 3 chains are fine. In three of them both beads have the same colour.' },
    { in: { beads: 1, colours: 3 }, out: 3, why: 'A single bead can have any of the three colours.' },
    { in: { beads: 3, colours: 1 }, out: 0, why: 'With one colour all three beads would be alike, and that is not allowed.' },
  ],
  hidden: [
    { name: 'One bead', in: { beads: 1, colours: 6 }, breaks: 'Code that begins with two beads. It answers 36 here, but a single bead has only 6 colours to choose from.', catches: ['Begins with two beads'] },
    { name: 'Two beads', in: { beads: 2, colours: 2 }, breaks: 'Forbidding two neighbours in the same colour. AA and BB are allowed.', catches: ['Never lets two neighbours be alike'] },
    { name: 'Two beads, one colour', in: { beads: 2, colours: 1 }, breaks: 'The same mistake with one colour. AA is a chain, the only one there is.', catches: ['Never lets two neighbours be alike'] },
    { name: 'The first length with a rule', in: { beads: 3, colours: 3 }, breaks: 'Letting a pair grow by its own colour. AAA, BBB and CCC have to go, so 24 of the 27 rows are left.', catches: ['Lets a pair grow by its own colour', 'Counts all colours as different'] },
    { name: 'A long chain, one colour', in: { beads: 20, colours: 1 }, breaks: 'Code that counts the chain with all beads alike. From three beads on there is no chain in one colour.', catches: ['Lets a pair grow by its own colour'] },
    { name: 'Eight beads, three colours', in: { beads: 8, colours: 3 }, breaks: 'Small slips that grow with each bead. Without any rule there are 6,561 chains, without pairs 384. The truth lies in between.', catches: ['Lets a pair grow by its own colour', 'Never lets two neighbours be alike', 'Counts all colours as different'] },
    { name: 'Thirteen beads, six colours', make: () => ({ beads: 13, colours: 6 }), want: () => 9931593750, breaks: 'Counting in 32 bits. With 12 beads the answer still fits, with 13 it is almost 10 billion.', catches: ['every-chain', 'Counts in 32 bits'] },
    { name: 'The largest chain', make: () => ({ beads: 20, colours: 6 }), want: () => 2340135070312500, breaks: 'Making the chains one by one. There are more than 2 million billion allowed ones.', catches: ['every-chain', 'Counts in 32 bits'] },
  ],
  random: (r, n = r.int(1, 6)) => ({ beads: Math.min(n, 20), colours: r.int(1, 3) }),
  worst: (n) => ({ beads: n, colours: 3 }),
  approaches: [{ code: { js: `
function countChains(beads, colours) {
  let before = colours, now = colours * colours;       //@ begin
  if (beads === 1) return before;                     //@ one
  for (let i = 3; i <= beads; i++) {
    const next = (colours - 1) * (before + now);       //@ add
    before = now;                                      //@ move
    now = next;                                        //@ move
  }
  return now;                                          //@ end
}
` } }],
}
