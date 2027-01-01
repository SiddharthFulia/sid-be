// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'photoRow',
    takes: { won: { type: 'string[]', label: 'Table of results', least: 1, upTo: 400, most: 6 } },
    gives: 'int[]',
    valid({ won }) {
      const n = won.length
      if (won.some((row) => row.length !== n)) return `Table: with ${n} people each of the ${n} rows needs ${n} letters.`
      if (won.some((row) => /[^01]/.test(row))) return 'Table: use 1 for a win and 0 for everything else.'
      if (won.some((row, a) => row[a] === '1')) return 'Table: nobody wrestles against himself, so the letter for that is 0.'
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (won[a][b] === won[b][a]) return `Table: between ${a} and ${b} exactly one has to be the winner.`
    },
  },
  same: (got, want, { won }) => Array.isArray(got) && got.length === won.length && new Set(got).size === got.length && got.every((x, i) => Number.isInteger(x) && x >= 0 && x < won.length && (!i || won[got[i - 1]][x] === '1')),
  examples: [
    { in: { won: ['00100', '10010', '01011', '10000', '11010'] }, out: [2, 4, 1, 3, 0], why: '2 has beaten 4, 4 has beaten 1, 1 has beaten 3, and 3 has beaten 0. That 0 has beaten 2 does no harm, as they do not stand side by side.' },
    { in: { won: ['010', '001', '100'] }, out: [0, 1, 2], why: 'Everybody has won once, in a circle. So 1, 2, 0 and 2, 0, 1 are right as well.' },
    { in: { won: ['0000', '1000', '1100', '1110'] }, out: [3, 2, 1, 0], why: 'Here 3 has beaten everybody, 2 all but 3, and so on. Then there is only this one row.' },
  ],
  hidden: [
    { name: 'One person', in: { won: ['0'] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two people', in: { won: ['00', '10'] }, breaks: 'Code that goes on to somebody beaten and never takes anyone back.', catches: ['Goes on to somebody beaten and never takes anyone back', 'Lets everybody stand in front of the one who won'] },
    { name: 'The one with the fewest wins comes first', in: { won: ['0100', '0011', '1001', '1000'] }, breaks: 'Code that sorts by the number of wins.', catches: ['Sorts by the number of wins', 'Lets everybody stand in front of the one who won'] },
    { name: 'The number of the person is the rank', in: { won: ['011111', '001111', '000111', '000011', '000001', '000000'] }, breaks: 'Code that lets everybody stand in front of the one who won.', catches: ['Lets everybody stand in front of the one who won'] },
    { name: 'Everybody has won twice', in: { won: ['01100', '00110', '00011', '10001', '11000'] }, breaks: 'Code that lets everybody stand in front of the one who won.', catches: ['Lets everybody stand in front of the one who won'] },
    { name: 'Two rings of three', in: { won: ['010111', '001111', '100111', '000010', '000001', '000100'] }, breaks: 'Code that lets everybody stand in front of the one who won.', catches: ['Lets everybody stand in front of the one who won'] },
    { name: 'The last one belongs into the middle', in: { won: ['01110', '00111', '00010', '00000', '10110'] }, breaks: 'Code that goes on to somebody beaten and never takes anyone back, or that lets everybody stand in front of the one who won.', catches: ['Goes on to somebody beaten and never takes anyone back', 'Lets everybody stand in front of the one who won'] },
    { name: 'The strongest has lost once', in: { won: ['01111', '00011', '01010', '00000', '00110'] }, breaks: 'Code that looks only at the front of the row, otherwise goes to the end.', catches: ['Sorts by the number of wins', 'Looks only at the front of the row, otherwise goes to the end', 'Goes on to somebody beaten and never takes anyone back', 'Lets everybody stand in front of the one who won'] },
    { name: 'Random, size 400', size: 400, make: 'random', breaks: 'Code that looks only at the front of the row, otherwise goes to the end.', catches: ['Sorts by the number of wins', 'Looks only at the front of the row, otherwise goes to the end', 'Goes on to somebody beaten and never takes anyone back', 'Lets everybody stand in front of the one who won'] },
    { name: 'Hardest, size 400', size: 400, make: 'worst', breaks: 'Code that lets everybody stand in front of the one who won.', catches: ['Lets everybody stand in front of the one who won'] },
  ],
  random(r, n) {
    const size = n || r.int(1, 6), power = r.shuffle(upTo(size)), upset = r.pick([0.1, 0.3, 0.5]), table = upTo(size).map(() => Array(size).fill('0'))
    for (let a = 0; a < size; a++) for (let b = a + 1; b < size; b++) { if ((power[a] > power[b]) !== r.chance(upset)) table[a][b] = '1'; else table[b][a] = '1' }
    return { won: table.map((row) => row.join('')) }
  },
  worst: (n) => ({ won: upTo(n).map((a) => '0'.repeat(a + 1) + '1'.repeat(n - a - 1)) }),
  approaches: [{ code: { js: `
function photoRow(won) {
  function lineUp(first, last) {
    if (last - first === 1) return [first];
    const middle = (first + last) >> 1;        //@ begin
    const left = lineUp(first, middle);        //@ begin
    const right = lineUp(middle, last);        //@ begin
    const row = [];
    let i = 0, j = 0;
    while (i < left.length && j < right.length) {
      const wins = won[left[i]][right[j]] === '1';   //@ compare
      row.push(wins ? left[i++] : right[j++]); //@ left right
    }
    return [...row, ...left.slice(i), ...right.slice(j)];   //@ rest
  }
  return lineUp(0, won.length);                //@ end
}
` } }],
}
