// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const other = (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'leftOnTable',
    takes: { row: { type: 'string', label: 'Jars and lids', letters: 'a-zA-Z', lettersSay: 'only letters from a to z, small or capital', least: 0, upTo: 200000, most: 9 } },
    gives: 'string',
  },
  examples: [
    { in: { row: 'tDdTssB' }, out: 'ssB', why: 'The lid D closes the jar d. Now t and T touch and go as well. The two jars s are of the same size, but a jar does not close a jar.' },
    { in: { row: 'gGg' }, out: 'g', why: 'The lid fits both jars and closes only one of them. Whichever it is, a jar g is left.' },
    { in: { row: 'wWRkKr' }, out: '', why: 'First w and W go, then k and K. After that R and r touch, and the table is empty.' },
    { in: { row: 'fuF' }, out: 'fuF', why: 'The jar f has its lid in the row, but the u lies between them for good.' },
  ],
  hidden: [
    { name: 'An empty table', in: { row: '' }, breaks: 'Taking the first thing of the row without asking whether there is one. Nothing lies here, and nothing is left.' },
    { name: 'One lid', in: { row: 'Q' }, breaks: 'Losing a thing that has no neighbour. The single lid stays on the table.' },
    { name: 'Two jars of one size', in: { row: 'cc' }, breaks: 'Comparing the letters without looking at small and capital. Two jars are no pair, so both stay.', catches: ['Ignores whether a letter is small or capital'] },
    { name: 'The lid on the left', in: { row: 'Zz' }, breaks: 'Looking only for a jar with its lid on the right. The lid may lie on the left just as well.', catches: ['Takes only jars with the lid on the right'] },
    { name: 'One lid between two jars', in: { row: 'xhHhy' }, breaks: 'Taking away everything that has a fitting neighbour. Both jars touch the lid, but it closes only one.', catches: ['Takes away all that have a fitting neighbour'] },
    { name: 'A box in a box', in: { row: 'KlMmLk' }, breaks: 'Walking along the row only once. L and l meet only after M and m have gone, and K and k after that.', catches: ['Walks along the row only once'] },
    { name: 'The lid lies too far away', in: { row: 'pneP' }, breaks: 'Counting jars and lids of each size. The p and the P are both there, but n and e lie between them.', catches: ['Only counts jars and lids of each size'] },
    { name: 'The table empties in the middle', in: { row: 'bBuVvUi' }, breaks: 'Never expecting the table to be empty. After bB and after uVvU nothing lies there, and then the i comes.', catches: ['Forgets that the table can become empty', 'Walks along the row only once'] },
    { name: 'Largest size, one inside the other', size: 200000, make: 'worst', want: ({ row }) => (row.length % 2 ? 'z' : ''), breaks: 'One walk along the row for each pair. Only the two in the middle fit each time, so that takes 100,000 walks.', catches: ['walk-until-nothing-fits', 'Walks along the row only once'] },
    { name: 'Largest size, jars of one size', size: 200000, make: (r, n) => ({ row: 'j'.repeat(n) }), want: ({ row }) => row, breaks: 'Comparing without small and capital. There is not one lid, so all 200,000 jars stay.', catches: ['Ignores whether a letter is small or capital'] },
    { name: 'Largest size, lid and jar in turn', size: 200000, make: (r, n) => ({ row: 'Oo'.repeat(n >> 1) + (n % 2 ? 'O' : '') }), want: ({ row }) => (row.length % 2 ? 'O' : ''), breaks: 'Waiting for a jar with the lid on its right only, which finds 99,999 pairs here and leaves a lid and a jar.', catches: ['Takes only jars with the lid on the right'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Stopping after one walk. In a long mixed row pairs appear again and again after others have gone.', catches: ['Walks along the row only once', 'Only counts jars and lids of each size'] },
  ],
  random: (r, n = r.int(0, 9)) => ({ row: r.word(n, r.pick(['aA', 'aAbB', 'aAbBcC', 'xXy'])) }),
  worst(n) {
    const half = range(0, n >> 1).map((i) => 'aBcDE'[i % 5])
    return { row: half.join('') + half.reverse().map(other).join('') + (n % 2 ? 'z' : '') }
  },
  approaches: [{ code: { js: `
function leftOnTable(row) {
  const table = [];                                             //@ begin
  for (const c of row) {
    const last = table.length ? table.at(-1).charCodeAt(0) : 0;
    if (Math.abs(last - c.charCodeAt(0)) === 32) {
      table.pop();                                              //@ pair
    } else {
      table.push(c);                                            //@ keep
    }
  }
  return table.join("");                                        //@ end
}
` } }],
}
