// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const mirror = (w) => [...w].reverse().join('')
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'sameFromBothSides',
    takes: { huts: { type: 'string', label: 'Colors of the huts', least: 1, upTo: 400, most: 6, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int[][]',
  },
  examples: [
    { in: { huts: 'rbrrb' }, out: [[1, 0, 1, 0, 0], [0, 1, 0, 0, 1], [0, 0, 1, 1, 0], [0, 0, 0, 1, 0], [0, 0, 0, 0, 1]], why: 'Besides the single huts these are rbr from 0 to 2, brrb from 1 to 4, and rr from 2 to 3.' },
    { in: { huts: 'gg' }, out: [[1, 1], [0, 1]], why: 'Both huts alone, and both together. The 0 is for the piece from 1 to 0, which does not exist.' },
    { in: { huts: 'wyg' }, out: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], why: 'Three different colors, so only the single huts.' },
  ],
  hidden: [
    { name: 'One hut', in: { huts: 'k' }, breaks: 'A table that begins with pieces of two huts. One hut alone counts.' },
    { name: 'Two different huts', in: { huts: 'ob' }, breaks: 'Saying yes because nothing lies between the two. The outer huts are different.' },
    { name: 'Four alike', in: { huts: 'yyyy' }, breaks: 'Forgetting the pieces of two. Then those of four are missing as well, because they are built on them.', catches: ['Forgets the pieces of two huts'] },
    { name: 'The ends are not enough', in: { huts: 'rgbr' }, breaks: 'Comparing only the two outer huts. In between g and b are different.', catches: ['Looks only at the outer huts'] },
    { name: 'Five from both sides', in: { huts: 'gwowg' }, breaks: 'Filling the table row by row from the top. The piece in the middle stands one row further down.', catches: ['Fills the rows from the top'] },
    { name: 'The same with an even number', in: { huts: 'bowwob' }, breaks: 'Assuming that there is always a hut in the middle.', catches: ['Forgets the pieces of two huts'] },
    { name: 'Largest size, by chance', size: 400, make: 'random', breaks: 'Filling the lower half of the table too. There the end comes before the beginning.', catches: ['Writes both halves of the table', 'Looks only at the outer huts'] },
    { name: 'Largest size, all alike', size: 400, make: (r, n) => ({ huts: 'b'.repeat(n) }), want: ({ huts }) => [...huts].map((_, i) => [...huts].map((__, j) => (j >= i ? 1 : 0))), breaks: 'Walking through each piece. All of them look the same from both sides, so no walk ends early.', catches: ['Fills the rows from the top', 'Forgets the pieces of two huts'] },
    { name: 'Largest size, two colors in turn', size: 400, make: (r, n) => ({ huts: 'rw'.repeat(n).slice(0, n) }), want: ({ huts }) => [...huts].map((_, i) => [...huts].map((__, j) => (j >= i && (j - i) % 2 === 0 ? 1 : 0))), breaks: 'Mixing up even and odd lengths. Only the pieces with an odd number of huts look the same here.', catches: ['Writes the single huts last', 'Fills the rows from the top'] },
    { name: 'Largest size, one wrong pair inside', size: 400, make: (r, n) => { const half = r.word(n >> 1, 'rb'); return { huts: `${half.slice(0, -1)}g${'w'.repeat(n % 2)}y${mirror(half.slice(0, -1))}` } }, breaks: 'Deciding by the outer huts. All pairs fit from the outside to the middle, and only the last one does not.', catches: ['Looks only at the outer huts'] },
  ],
  random: (r, n) => ({ huts: r.word(n ?? r.int(1, 6), n ? 'rb' : r.pick(['rb', 'rbw', 'r'])) }),
  worst: (n) => ({ huts: 'b'.repeat(n) }),
  approaches: [{ code: { js: `
function sameFromBothSides(huts) {
  const n = huts.length;
  const table = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let size = 1; size <= n; size++) {
    for (let i = 0; i + size <= n; i++) {
      const j = i + size - 1;
      if (huts[i] === huts[j] && (size <= 2 || table[i + 1][j - 1])) {   //@ ask
        table[i][j] = 1;                                   //@ yes
      }
    }
  }
  return table;                                            //@ end
}
` } }],
}
