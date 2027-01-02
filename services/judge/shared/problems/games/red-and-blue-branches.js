// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['binary-trees', 'numbers'],
  call: {
    name: 'extraRibbons',
    takes: {
      above: { type: 'int[]', label: 'Hangs on (−1: the ceiling)', min: -1, max: 9998, least: 1, upTo: 10000, most: 9 },
      colour: { type: 'string', label: 'Colours', letters: 'BR', lettersSay: 'only B for blue and R for red', least: 1, upTo: 10000, most: 9 },
    },
    gives: 'int',
    valid({ above, colour }) {
      if (above.length !== colour.length) return 'Each ribbon needs one colour.'
      if (above.some((a, i) => a >= i)) return 'Each ribbon hangs on one with a smaller number, or on the ceiling, which is -1.'
      const top = [], size = []
      above.forEach((a, i) => { top[i] = a < 0 ? i : top[a]; size[top[i]] = (size[top[i]] ?? 0) + 1 })
      if (size.some((s) => s > 60)) return 'At most 60 ribbons may hang together on one place of the ceiling.'
    },
  },
  examples: [
    { in: { above: [-1, 0, 1, -1, 3, 3], colour: 'BRBRBB' }, out: 1, why: 'There are two more blue ribbons than red ones, but one extra red ribbon is enough. When your brother cuts ribbon 1 or 3, blue ones fall as well. With k = 0 you win: cut ribbon 2, and later ribbon 0.' },
    { in: { above: [-1, -1, 0, 1], colour: 'BRRB' }, out: 0, why: 'Both halves of the room are equal with the colours exchanged. So your brother can answer every cut with the same cut on the other side.' },
    { in: { above: [-1, 0, -1, -1], colour: 'RBRR' }, out: -2, why: 'With two extra blue ribbons for you your brother is still ahead by half a cut, and he wins. With a third one you are ahead.' },
  ],
  hidden: [
    { name: 'One red ribbon', in: { above: [-1], colour: 'R' }, breaks: 'Looking for k from 0 upwards. With one blue ribbon for you both have one cut, you begin, and you are the first who finds nothing.', catches: ['Takes a balanced room for your win'] },
    { name: 'A blue row', in: { above: [-1, 0, 1, 2], colour: 'BBBB' }, breaks: 'Halving from the first ribbon on. Nobody can disturb you here, so four blue ribbons in a row are four whole cuts.', catches: ['Halves with every ribbon below'] },
    { name: 'Two halves', in: { above: [-1, -1, 0, 1], colour: 'BBRR' }, breaks: 'Rounding the worth of each tree. Each of these two is worth a half, together they are worth one cut and not two.', catches: ['Rounds each tree', 'Counts the ribbons of each colour'] },
    { name: 'Two red ones below a blue one', in: { above: [-1, 0, 0], colour: 'BRR' }, breaks: 'Following each way from the ceiling by itself. 1 − 1/2 − 1/2 would be nothing, but you are ahead by a quarter.', catches: ['Adds up the single ways'] },
    { name: 'Two trees in balance', in: { above: [-1, 0, 0, -1, -1, -1, -1], colour: 'BRRRBRB' }, breaks: 'Forgetting who is stuck when nobody is ahead. You begin, and so you run out of ribbons first if the sum is exactly k.', catches: ['Counts the ribbons of each colour', 'Adds up the single ways'] },
    { name: 'Blue below red below blue', in: { above: [-1, 0, 1, 1, 0, -1, 5], colour: 'BRBBRRB' }, breaks: 'Rounding before the trees are added. 7/16 and −1/2 are together a little less than nothing, so your brother needs no extra ribbon.', catches: ['Rounds each tree', 'Counts the ribbons of each colour'] },
    { name: 'A whole number and a hair', size: 61, make: (r, n) => ({ above: [-1, ...upTo(n - 1).map((i) => (i ? i : -1))], colour: `BB${'R'.repeat(n - 2)}` }), want: () => 2, breaks: 'Numbers with a decimal point. The long tree is worth 1 divided by 2 fifty-nine times, and beside the whole 1 that is rounded away.', catches: ['Uses numbers with a decimal point'] },
    { name: 'A hair that is left over', size: 62, make: (r, n) => ({ above: [-1, -1, -1, ...upTo(n - 3).map((i) => i + 2)], colour: `RBB${'R'.repeat(n - 3)}` }), want: () => 1, breaks: 'Adding with a decimal point. One blue and one red ribbon cancel out, and the tiny advantage of the long tree has to be there again after that.', catches: ['Uses numbers with a decimal point'] },
    { name: 'A hair inside one tree', size: 60, make: (r, n) => ({ above: [-1, 0, 0, ...upTo(n - 3).map((i) => i + 2)], colour: `BBB${'R'.repeat(n - 3)}` }), want: () => 3, breaks: 'Exact numbers only for the sum at the ceiling. Here the whole number and the tiny one meet at the end of the first ribbon.', catches: ['Uses numbers with a decimal point'] },
    { name: 'A few ribbons more', size: 120, make: (r, n) => ({ above: upTo(n).map((i) => (i % 12 ? r.int(i - (i % 12), i - 1) : -1)), colour: r.list(n, () => r.pick(['B', 'R'])).join('') }), breaks: 'Playing with all trees at the same time. Ten trees of twelve ribbons are ten small games, but together they have more positions than any memory holds.', catches: ['play-it'] },
    { name: 'Most ribbons, long rows', size: 10000, make: (r, n) => ({ above: upTo(n).map((i) => (i % 60 ? i - 1 : -1)), colour: r.list(n, () => r.pick(['B', 'R'])).join('') }), breaks: 'A search over the whole room. In a row the worth hangs on every change of colour, down to the sixtieth ribbon.', catches: ['play-it'] },
    { name: 'Most ribbons, one among many', size: 10000, make: (r, n) => ({ above: upTo(n).map((i) => (i % 60 ? i - (i % 60) : -1)), colour: upTo(n).map((i) => ((i % 60 === 0) === (i % 120 < 60) ? 'B' : 'R')).join('') }), want: ({ above }) => (above.length % 120 && above.length % 120 < 60 ? 1 : 0), breaks: 'Working out a worth for each set of ribbons that can be left. Under one ribbon with 59 others there are 2 to the power of 59 such sets.', catches: ['play-it', 'simplest-between'] },
    { name: 'Most ribbons, by chance', size: 10000, make: 'random', breaks: 'Any search, and any sum with a decimal point. Each of the trees can hang in millions of ways.', catches: ['play-it', 'simplest-between'] },
  ],
  random: (r, n) => {
    const many = n ?? r.int(1, 7), blue = n ? 0.5 : r.pick([0.35, 0.5, 0.65])
    const above = upTo(many).map((i) => { const low = i - (i % 60); return i === low || (!n && r.chance(0.3)) ? -1 : r.int(Math.max(low, n ? i - 12 : low), i - 1) })
    return { above, colour: r.list(many, () => (r.chance(blue) ? 'B' : 'R')).join('') }
  },
  worst: (n) => ({ above: upTo(n).map((i) => (i % 60 ? i - 1 - (i % 3 === 0 && i % 60 > 2 ? 1 : 0) : -1)), colour: upTo(n).map((i) => ((i * 7) % 5 < 3 ? 'B' : 'R')).join('') }),
  approaches: [{ code: { js: `
function extraRibbons(above, colour) {
  const ONE = 1n << 60n;   // a whole cut, so that parts stay exact
  function inFront(x) {
    const m = x > 0n ? 1n : (ONE - x) / ONE + 1n;
    return (x + m * ONE) >> (m - 1n);
  }
  const below = Array(above.length).fill(0n);
  let total = 0n;
  for (let i = above.length - 1; i >= 0; i--) {      //@ begin
    const sign = colour[i] === 'B' ? 1n : -1n;
    const worth = sign * inFront(sign * below[i]);   //@ front
    if (above[i] < 0) total += worth;                //@ add
    else below[above[i]] += worth;                   //@ hang
  }
  return Number(total > 0n ? (total + ONE - 1n) / ONE : total / ONE);   //@ end
}
` } }],
}
