// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const ABC = 'abcdefghijklmnopqrstuvwxyz'
const pairsOf = (m) => m * (m - 1) / 2
function wire(r, n, kinds, back) {
  const stack = []
  let text = ''
  for (let i = 0; i < n; i++) {
    const c = stack.length && r.chance(back) ? stack.at(-1) : ABC[r.int(0, kinds - 1)]
    if (stack.at(-1) === c) stack.pop(); else stack.push(c)
    text += c
  }
  return text
}
function mirror(n, next) {
  const half = []
  while (half.length < n >> 1) { const c = next(half.length); half.push(c === half.at(-1) ? ABC[(ABC.indexOf(c) + 1) % 26] : c) }
  return half.join('') + half.reverse().join('')
}
export default {
  level: 'very hard',
  sections: ['hashing', 'strings'],
  call: {
    name: 'vanishingPieces',
    takes: { beads: { type: 'string', label: 'Beads on the wire', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 300000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { beads: 'rggrbbr' }, out: 6, why: 'gg, bb, rggr and rbbr vanish, and so do rggrbb and ggrbbr. From the whole wire one r is left.' },
    { in: { beads: 'aaaa' }, out: 4, why: 'aa is there three times, at three places. The whole wire vanishes too. From aaa one bead is left.' },
    { in: { beads: 'abab' }, out: 0, why: 'Each colour is there twice, but equal beads never touch. So nothing falls off in any piece.' },
  ],
  hidden: [
    { name: 'A single bead', in: { beads: 'q' }, breaks: 'Counting a piece without beads. One bead has nothing to touch, so the answer is 0.' },
    { name: 'Five of the same colour', in: { beads: 'aaaaa' }, breaks: 'Counting one piece for each beginning. From the first two beads on there is a piece with two beads and one with four.', catches: ['Counts only the shortest piece from each beginning'] },
    { name: 'Two pairs side by side', in: { beads: 'aabb' }, breaks: 'Comparing only how many beads are left. One bead is left behind the first a and behind the first b, but not the same one.', catches: ['Compares only the height of the stacks'] },
    { name: 'Twice the same three', in: { beads: 'abcabc' }, breaks: 'Checking only that each colour comes an even number of times. Here that is true, and still no two equal beads touch.', catches: ['Only checks for an even number of each colour'] },
    { name: 'The first bead stays', in: { beads: 'cabbaba' }, breaks: 'Looking only for moments when nothing is left. The c stays to the end, but abba and bb behind it vanish.', catches: ['Counts only when the whole stack is empty', 'Compares the beads that are left, not their order'] },
    { name: 'Three equal ones between two', in: { beads: 'abbba' }, breaks: 'Pairing beads for good. The middle b can go with the left one or with the right one, and both pieces count.', catches: ['Counts only when the whole stack is empty'] },
    { name: 'The same height and the same top', in: { beads: 'abbacb' }, breaks: 'Comparing only the height and the bead on top. Behind the first b and behind the last one two beads are left, ab and cb.', catches: ['Compares only the height and the top bead'] },
    { name: 'The same beads in another order', in: { beads: 'abbaba' }, breaks: 'Comparing which beads are left and not their order. Behind the first b that is ab, and at the end it is ba.', catches: ['Compares the beads that are left, not their order'] },
    { name: 'Everything vanishes, from inside out', in: { beads: 'abcddcba' }, breaks: 'Forgetting the moment before the first bead. Nothing is left there either, and the whole wire is a piece as well.', catches: ['Forgets the moment before the first bead'] },
    { name: 'Largest size, one colour', size: 300000, make: (r, n) => ({ beads: 'z'.repeat(n) }), want: ({ beads }) => pairsOf(Math.floor(beads.length / 2) + 1) + pairsOf(Math.ceil(beads.length / 2)), breaks: 'Counting the pieces one by one, or in 32 bits. There are 22,500,000,000 of them.', catches: ['a-stack-for-each-beginning', 'Counts only the shortest piece from each beginning', 'Counts in 32 bits'] },
    { name: 'Largest size, up and down once', size: 300000, make: 'worst', want: ({ beads }) => beads.length / 2, breaks: 'Keeping a copy of each stack, or comparing them letter by letter. They are up to 150,000 beads high.', catches: ['a-stack-for-each-beginning', 'Forgets the moment before the first bead'] },
    { name: 'Largest size, nothing falls off', size: 300000, make: (r, n) => ({ beads: 'abc'.repeat(Math.ceil(n / 3)).slice(0, n) }), want: () => 0, breaks: 'A walk by recursion. All 300,000 beads stay, and each one lies one step deeper than the one before.', catches: ['a-stack-for-each-beginning', 'Only checks for an even number of each colour'] },
    { name: 'Largest size, the same eight again', size: 300000, make: (r, n) => ({ beads: 'abbacbbc'.repeat(Math.ceil(n / 8)).slice(0, n) }), breaks: 'Comparing each moment with all earlier ones that have the same stack. There are only five different stacks here.', catches: ['a-stack-for-each-beginning', 'Counts in 32 bits', 'Compares only the height and the top bead'] },
    { name: 'Largest size, pairs of all colours', size: 300000, make: (r, n) => ({ beads: range(0, n >> 1).map(() => ABC[r.int(0, 25)].repeat(2)).join('') }), breaks: 'Going by the height again. At every second moment one bead is left, but in 26 different colours.', catches: ['a-stack-for-each-beginning', 'Compares only the height of the stacks', 'Counts in 32 bits'] },
    { name: 'Largest size, by chance', size: 300000, make: 'random', breaks: 'Anything that works only for short or tidy wires. The stack grows and shrinks, and comes back to old shapes on other ways.', catches: ['a-stack-for-each-beginning', 'Compares only the height of the stacks', 'Only checks for an even number of each colour'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ beads: wire(r, n, n > 8 ? 3 : r.pick([1, 2, 2, 3]), r.pick([0.2, 0.45])) }),
  worst: (n) => ({ beads: mirror(n, (i) => ABC[(i * i + i) % 26]) }),
  approaches: [{ code: { js: `
function vanishingPieces(beads) {
  const child = new Int32Array(26 * (beads.length + 1));   //@ begin
  const parent = [0], colour = [-1], visits = [1];         //@ begin
  let node = 0, pieces = 0;                                //@ begin
  for (let i = 0; i < beads.length; i++) {
    const bead = beads.charCodeAt(i) - 97;
    if (colour[node] === bead) {
      node = parent[node];                                 //@ up
    } else {
      if (!child[26 * node + bead]) {
        child[26 * node + bead] = parent.length;           //@ grow
        parent.push(node);                                 //@ grow
        colour.push(bead);                                 //@ grow
        visits.push(0);                                    //@ grow
      }
      node = child[26 * node + bead];                      //@ down
    }
    pieces += visits[node];                                //@ count
    visits[node]++;                                        //@ count
  }
  return pieces;                                           //@ end
}
` } }],
}
