// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
function searcher(cuts) {
  const known = new Map()
  const after = (c) => c.flatMap((x, s) => (x ? cuts[s].map((t) => ({ from: s + 1, to: t, next: c.map((y, i) => y - (i === s ? 1 : 0) + (i === t - 1 ? 1 : 0)) })) : []))
  function won(c) {
    const key = c.join()
    if (!known.has(key)) { const all = after(c); known.set(key, !all.length || all.some((m) => !won(m.next))) }
    return known.get(key)
  }
  return { won, after, known }
}
const bySearch = ({ cuts, starts }) => { const { won } = searcher(cuts); return starts.map((c) => won(c.map((x) => (x > 7 ? 6 + (x % 2) : x)))) }
const WILD = [[[0], [0, 1], [2], [0, 3]], [[0], [0, 1], [2], [1, 3]], [[0], [0, 1], [2], [0, 2, 3]], [[0], [0, 1], [2], [1, 2, 3]], [[0], [0, 1], [2]], [[0], [0, 1], [2], [0]], [[0], [0, 1], [1], [2]]]
const someCuts = (r, k) => upTo(k).map((s) => upTo(s + 1).filter(() => r.chance(0.55)))
const list = (starts, out, tone = {}) => ({ rows: starts.map((c, i) => [...c, out[i] === undefined ? '' : out[i] ? 'won' : 'lost']), top: [...starts[0].map((_, s) => `len ${s + 1}`), 'you'], left: starts.map((_, i) => String(i)), tone })
export default {
  level: 'very hard',
  sections: ['graph-search', 'bits'],
  call: {
    name: 'winners',
    takes: {
      cuts: { type: 'int[][]', label: 'Cuts for each length', min: 0, max: 3, least: 1, upTo: 4, most: 4 },
      starts: { type: 'int[][]', label: 'Candles of each length', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 6 },
    },
    gives: 'bool[]',
    valid({ cuts, starts }) {
      if (cuts.some((to, s) => to.some((t, i) => t > s || (i && t <= to[i - 1])))) return 'A candle is only cut to shorter lengths, listed from small to large.'
      if (starts.some((c) => c.length !== cuts.length)) return 'Every start needs one number for each length.'
    },
  },
  examples: [
    { in: { cuts: [[0], [0, 1]], starts: [[5, 0], [3, 2], [6, 40]] }, out: [false, true, false], why: 'Five candles of length 1 are five cuts, and the fifth is yours. With [3, 2] you take one of length 1 away, and every cut that follows can be answered. In [6, 40] the numbers of both lengths are even, and then it is you who gets answered.' },
    { in: { cuts: [[0], [0, 1], [2]], starts: [[0, 0, 1], [1, 0, 1], [0, 0, 7]] }, out: [false, true, false], why: 'A single candle of length 3 has to be cut to 2. The other one cuts it to 1, and the last cut is yours. With a candle of length 1 beside it you take that one away first.' },
    { in: { cuts: [[], [1]], starts: [[9, 0], [9, 1], [0, 2]] }, out: [true, false, true], why: 'Candles of length 1 can never be cut here. In the first start there is nothing to do, so you have won at once. In the others each candle of length 2 is good for exactly one cut.' },
  ],
  hidden: [
    { name: 'No candles at all', in: { cuts: [[0]], starts: [[0]] }, breaks: 'Calling a player without a cut the loser. The last cut was made by the other one, so you have won.', catches: ['Plays as if the last cut won'] },
    { name: 'A card with an empty list', in: { cuts: [[], [], [1, 2]], starts: [[4, 1, 0], [1, 1, 1], [0, 3, 2], [0, 0, 5]] }, breaks: 'Waiting for all candles to be gone. Those of length 1 and 2 stay for ever, and only the others count.', catches: ['Plays as if the last cut won'] },
    { name: 'Lengths that act like length 1', in: { cuts: [[0], [1], [0, 2]], starts: [[0, 0, 1], [0, 1, 1], [1, 1, 1], [0, 0, 2]] }, breaks: 'Reversing only when every candle has length 1. Here length 3 has the number 1 and length 2 the number 0, so the exception holds for them as well.', catches: ['Reverses only for candles of length 1'] },
    { name: 'One long candle', in: { cuts: [[0], [0, 1], [2]], starts: [[0, 0, 1], [0, 0, 2], [1, 0, 3], [2, 0, 1]] }, breaks: 'The rule that only the numbers 0 and 1 are turned round. Length 3 has the number 0, and behind it stands a candle with the number 2.', catches: ['Reverses when all numbers are at most 1'] },
    { name: 'A way past length 3', in: { cuts: [[0], [0, 1], [2], [0]], starts: [[0, 0, 1, 1], [0, 0, 1, 2], [0, 0, 3, 1], [0, 1, 1, 1]] }, breaks: 'The rule that only the numbers 0 and 1 are turned round. All numbers here are 0 or 1, and still it does not hold.', catches: ['Reverses when all numbers are at most 1'] },
    { name: 'Three are not like one', in: { cuts: [[0], [0, 1], [2], [0, 3]], starts: [[1, 0, 0, 1], [1, 0, 0, 3], [0, 0, 1, 3], [0, 0, 0, 3]] }, breaks: 'Believing after a few cards that two more make no difference from the first one on. For length 4 that begins later here.', catches: ['Takes for granted that three are like one'] },
    { name: 'Three are not like one, second card', in: { cuts: [[0], [0, 1], [2], [1, 3]], starts: [[0, 1, 0, 1], [0, 3, 0, 1], [2, 3, 0, 3], [0, 0, 1, 2]] }, breaks: 'Checking only the longest candles. Here it is length 2 of which three are not like one, and only if a candle of length 4 stands beside them.', catches: ['Takes for granted that three are like one'] },
    { name: 'Every cut allowed', in: { cuts: [[0], [0, 1], [0, 1, 2], [0, 1, 2, 3]], starts: [[1, 1, 1, 0], [3, 0, 0, 0], [0, 2, 0, 1], [0, 0, 1, 1], [2, 2, 0, 0], [1, 2, 0, 0]] }, breaks: 'Turning every answer round. With a long candle on the table the same starts win as in the game where the last cut wins.', catches: ['Turns every answer round'] },
    { name: 'Zero, two and four', in: { cuts: [[0], [0, 1]], starts: [[1, 0], [1, 2], [1, 4], [0, 2], [2, 0], [0, 1]] }, breaks: 'Looking only at odd and even. Two candles of length 2 are not the same as none, because their cuts can change who gets the last one.', catches: ['Looks only at odd and even'] },
    { name: 'Up to eight of each length', size: 8, make: (r, n) => ({ cuts: [[0], [0, 1], [2], [0, 2, 3]], starts: r.list(40, () => r.ints(4, 0, Math.max(1, Math.min(8, n)))) }), breaks: 'Folding too early. Counts up to 8 are small enough to compare each answer with a full search.', catches: ['Takes for granted that three are like one'] },
    { name: 'Two hundred of each length', size: 200, make: (r, n) => ({ cuts: [[0], [0, 1], [2], [0, 1, 2, 3]], starts: [[n, n, n, n], [n, n - 1, n, n - 1], [n - 1, 0, n, 1]] }), want: bySearch, breaks: 'Keeping an answer for every state of the counts. With 800 candles of four lengths there are billions of them.', catches: ['every-state'] },
    { name: 'Largest numbers, two at a time', size: 50000, make: (r, n) => ({ cuts: WILD[0], starts: r.list(n, () => r.list(4, () => (r.chance(0.3) ? r.int(0, 3) : r.int(999999990, 1000000000)))) }), want: bySearch, breaks: 'A step for each candle, or for each pair of them. A billion of a length has to be folded with one remainder.', catches: ['every-state', 'Takes for granted that three are like one'] },
    { name: 'Most starts, by chance', size: 50000, make: 'random', want: bySearch, breaks: 'Working the card out anew for each start. All 50,000 starts belong to the same card.', catches: ['every-state'] },
  ],
  random: (r, n) => {
    if (n) return { cuts: WILD[3], starts: r.list(n, () => r.list(4, () => r.pick([r.int(0, 5), r.int(0, 1000), r.int(0, 1000000000)]))) }
    const cuts = r.chance(0.4) ? r.pick(WILD) : someCuts(r, r.int(1, 4))
    return { cuts, starts: r.list(r.int(1, 6), () => cuts.map(() => r.int(0, 3))) }
  },
  worst: (n) => ({ cuts: WILD[3], starts: upTo(n).map((i) => [1000000000 - (i % 7), i, 999999999, i >> 1]) }),
  approaches: [{ code: { js: `
function winners(cuts, starts) {
  const k = cuts.length;

  function table(keep) {
    const side = keep + 3, step = cuts.map((_, s) => side ** s), won = [];
    for (let i = 0; i < side ** k; i++) {   // counts from 0 to keep + 2
      const have = step.map((w) => Math.floor(i / w) % side);
      const after = [];
      for (let s = 0; s < k; s++) {
        for (const t of have[s] ? cuts[s] : []) {
          let j = i - step[s];
          if (t) j += have[t - 1] < keep + 2 ? step[t - 1] : -step[t - 1];
          after.push(won[j]);
        }
      }
      won.push(!after.length || after.includes(false));   //@ fill
      for (let s = 0; s < k; s++) {
        if (have[s] === keep + 2 && won[i] !== won[i - 2 * step[s]]) {
          return null;                               //@ differ
        }
      }
    }
    return won;                                      //@ same
  }

  let keep = 0;                                      //@ begin
  let won = table(keep);
  while (!won) won = table(++keep);
  return starts.map((start) => {
    let place = 0;
    for (let s = k - 1; s >= 0; s--) {
      let x = start[s];
      if (x > keep + 1) x = keep + (x - keep) % 2;   //@ fold
      place = place * (keep + 3) + x;
    }
    return won[place];                               //@ done
  });
}
` } }],
}
