// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const M = 1000000007n, BILLION = 1000000000
const rest = (x) => Number(((BigInt(x) % M) + M) % M)
function risingTotal({ cards }) {
  const s = BigInt(cards[0])
  let ends = 0n, total = 0n
  for (let a = BigInt(cards.length), many = 1n; a > 0n; a--, many++) {
    ends += a * (a + 1n) / 2n
    total += a * (ends - many * (a * (a - 1n) / 2n))
  }
  return rest(total * s * s)
}
export default {
  level: 'very hard',
  sections: ['arrays'],
  call: {
    name: 'allScores',
    takes: { cards: { type: 'int[]', label: 'Cards in the row', min: 1, max: BILLION, least: 1, upTo: 200000, most: 7 } },
    gives: 'int',
  },
  examples: [
    { in: { cards: [4, 2, 5, 2, 3] }, out: 250, why: 'There are 15 moves. The one with 4, 2 and 5 scores 2 · 11 = 22, the 5 alone scores 5 · 5 = 25, all five cards together score 2 · 16 = 32.' },
    { in: { cards: [1, 3] }, out: 14, why: 'The cards alone score 1 and 9. Both together score 1 · 4 = 4.' },
    { in: { cards: [9000, 9000, 9000, 9000] }, out: 619999993, why: 'The ten scores add up to 1,620,000,000. Divided by 1,000,000,007 that leaves 619,999,993.' },
  ],
  hidden: [
    { name: 'One small card', in: { cards: [7] }, breaks: 'Being one place off in the sums. There is one move, and it scores 7 · 7.' },
    { name: 'One very large card', in: { cards: [999999999] }, breaks: 'A product in ordinary JavaScript numbers. It has 18 digits, and only the first 16 are kept.', catches: ['Loses digits in large products'] },
    { name: 'Three equal cards', in: { cards: [4, 4, 4] }, breaks: 'Giving a stretch to each of its smallest cards. Here every card is the smallest one of everything it lies in.', catches: ['Gives a stretch to two equal cards', 'Leaves out stretches with two smallest cards'] },
    { name: 'Equal ones with a large one between', in: { cards: [2, 9, 2] }, breaks: 'Looking for equal cards only among neighbours. The whole row has two smallest cards, and it counts once.', catches: ['Gives a stretch to two equal cards', 'Leaves out stretches with two smallest cards'] },
    { name: 'Equal ones with a small one between', in: { cards: [5, 1, 5] }, breaks: 'Letting a card rule beyond a smaller one. Both 5 rule only themselves.', catches: ['Multiplies with the smallest card only'] },
    { name: 'Rising', in: { cards: [1, 2, 3, 4, 5] }, breaks: 'Forgetting the cards that are left on the stack. Nothing smaller ever comes here, so all five are still there at the end.', catches: ['Settles only one card at the end', 'Begins the rows one place too early'] },
    { name: 'Falling', in: { cards: [5, 4, 3, 2, 1] }, breaks: 'A left end that stops one card too early. Each card here rules over everything before it, back to the first card.', catches: ['Multiplies with the smallest card only'] },
    { name: 'Large ones and a 1', in: { cards: [BILLION, 1, BILLION, 999999999, BILLION] }, breaks: 'A difference of two remainders that falls below 0. It has to be lifted by 1,000,000,007 before it is returned.', catches: ['Loses digits in large products'] },
    { name: 'Largest size, all the same', size: 200000, make: (r, n) => ({ cards: Array(n).fill(BILLION) }), want: ({ cards }) => { const n = BigInt(cards.length), v = BigInt(cards[0]); return rest(v * v * (n * (n + 1n) * (n + 2n) / 6n)) }, breaks: 'Walking through the whole territory of each card. Here they reach back to the first card, 20 billion steps in all.', catches: ['move-by-move', 'count-each-card', 'Gives a stretch to two equal cards', 'Leaves out stretches with two smallest cards'] },
    { name: 'Largest size, rising all the way', size: 200000, make: 'worst', want: risingTotal, breaks: 'A table or a walk for each territory. They reach to the end of the row, and nothing leaves the stack before that.', catches: ['move-by-move', 'count-each-card', 'Settles only one card at the end', 'Loses digits in large products'] },
    { name: 'Largest size, few different cards', size: 200000, make: (r, n) => ({ cards: r.ints(n, 1, 3) }), breaks: 'Counting stretches with two smallest cards twice, or not at all. With three different cards nearly all stretches have several.', catches: ['move-by-move', 'count-each-card', 'Gives a stretch to two equal cards', 'Leaves out stretches with two smallest cards'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Sums that overflow before the remainder is taken. The sums of sums here reach 20 digits.', catches: ['move-by-move', 'Loses digits in large products', 'Multiplies with the smallest card only'] },
  ],
  random: (r, n = r.int(1, 7)) => ({ cards: r.ints(n, 1, n > 7 ? BILLION : r.pick([3, 9, 9, 30])) }),
  worst: (n) => ({ cards: range(1, n + 1).map((i) => 5000 * i) }),
  approaches: [{ code: { js: `
const M = 1000000007;

function allScores(cards) {
  const n = cards.length, deep = [0], waiting = [];
  let prefix = 0, total = 0;                              //@ sums
  for (let k = 0; k <= n; k++) {                          //@ sums
    deep.push((deep[k] + prefix) % M);                    //@ sums
    if (k < n) prefix = (prefix + cards[k]) % M;          //@ sums
  }
  for (let r = 0; r <= n; r++) {
    while (waiting.length && (r === n || cards[waiting.at(-1)] >= cards[r])) {   //@ rule
      const i = waiting.pop();                            //@ rule
      const l = waiting.length ? waiting.at(-1) : -1;     //@ rule
      const columns = deep[r + 1] - deep[i + 1];          //@ rule
      const rows = deep[i + 1] - deep[l + 1];             //@ rule
      const inside = ((i - l) * columns - (r - i) * rows) % M;      //@ rule
      total = (total + product((inside + M) % M, cards[i])) % M;    //@ rule
    }
    waiting.push(r);                                      //@ wait
  }
  return total;                                           //@ end
}

function product(a, b) {
  return (((a * (b >>> 16)) % M) * 65536 + a * (b & 65535)) % M;
}
` } }],
}
