// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['dp-sequences'],
  call: {
    name: 'bestAfterSwap',
    takes: { acts: { type: 'int[]', label: 'Viewers each act brings', min: -1000000, max: 1000000, least: 2, upTo: 200000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { acts: [4, 6, -7, 6, -5, 3, 1] }, out: 19, why: 'Let −7 and 3 change places. The evening is then 4, 6, 3, 6, −5, −7, 1, and its first four acts bring 19. Both 6s are in this part already, so neither of them could come in for the −7.' },
    { in: { acts: [7, -9, -2, 5, 3] }, out: 15, why: 'Let 7 and −2 change places. The last three acts are then 7, 5 and 3.' },
    { in: { acts: [2, 6, 1] }, out: 9, why: 'The channel shows the whole evening. Nobody is left outside who could come in, so an exchange changes nothing.' },
  ],
  hidden: [
    { name: 'The new one comes from behind', in: { acts: [5, -9, 6] }, breaks: 'Looking for the new act in front of the part only. Here the 6 has to come forward, next to the 5.', catches: ['Leaves the order as it is'] },
    { name: 'The best act is inside already', in: { acts: [-3, 9, -2, 8, -3] }, breaks: 'Letting the best act of all come in for the −2, although it stands in the same part. Nobody can be on stage twice.', catches: ['Brings in an act that is there already'] },
    { name: 'Everybody is on', in: { acts: [4, 7] }, breaks: 'Exchanging in any case. An act from outside needs an outside, so one of the two would have to go.', catches: ['Exchanges in any case'] },
    { name: 'All drive viewers away', in: { acts: [-6, -2, -9] }, breaks: 'Starting with a best sum of 0. At least one act has to be shown, and the best single one brings −2.', catches: ['Starts with a best sum of 0'] },
    { name: 'The best part is the wrong one', in: { acts: [5, 5, 3, -8, -3, 7, -7] }, breaks: 'Taking the best part as it is and improving it. The 3 would leave and the 7 come in, but in place of the −8 the 7 brings more.', catches: ['Improves the best part of the old order'] },
    { name: 'Two acts far apart', in: { acts: [9, -4, -4, 5, -1, 6] }, breaks: 'Looking only behind the part for a new act. The 9 stands in front of it, and it has to jump over two bad acts.', catches: ['Looks for the new act only behind the part'] },
    { name: 'Largest size, 1,000,000 everywhere', size: 200000, make: (r, n) => ({ acts: Array(n).fill(1000000) }), want: ({ acts }) => acts.length * 1000000, breaks: 'A sum in 32 bits, and trying every part with every exchange. The whole evening brings 200 billion.', catches: ['every-part', 'Adds up in 32 bits', 'Exchanges in any case'] },
    { name: 'Largest size, -1,000,000 everywhere', size: 200000, make: (r, n) => ({ acts: Array(n).fill(-1000000) }), want: () => -1000000, breaks: 'A start value that is too large for an evening on which every act is as bad as it can be.', catches: ['every-part', 'Starts with a best sum of 0'] },
    { name: 'Largest size, one bad act in the middle', size: 200000, make: (r, n) => ({ acts: range(0, n).map((i) => (i === n >> 1 ? -1000000 : i === n - 1 ? 7 : i === n - 2 ? -20 : 1000)) }), want: ({ acts: { length: n } }) => (n - 3) * 1000 + 7, breaks: 'Bringing in a 1,000, which stands in the part already. Only the 7 at the very end is free to come.', catches: ['every-part', 'Brings in an act that is there already', 'Leaves the order as it is'] },
    { name: 'Largest size, good acts at both ends', size: 200000, make: (r, n) => ({ acts: range(0, n).map((i) => (i === 0 ? 1000000 : i < n >> 1 ? -5 : i === (n >> 1) + 2 ? -900000 : 9)) }), want: ({ acts: { length: n } }) => 1000000 + 9 * (n - (n >> 1) - 1), breaks: 'Looking for the new act only behind the part. It stands at the very beginning, 100,000 acts away.', catches: ['every-part', 'Looks for the new act only behind the part', 'Leaves the order as it is'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying every part, and every rule that looks at the old order first and exchanges afterwards.', catches: ['every-part', 'Leaves the order as it is'] },
  ],
  random: (r, n = r.int(2, 8)) => ({ acts: r.ints(n, n > 8 ? -1000000 : -9, n > 8 ? 1000000 : 7) }),
  worst: (n) => ({ acts: range(0, n).map((i) => ((i * 5) % 11) - 5) }),
  approaches: [{ code: { js: `
function bestAfterSwap(acts) {
  return Math.max(oneWay(acts), oneWay([...acts].reverse())); //@ end
}

function oneWay(acts) {
  let top = acts[0], hand = top, placed = top, best = top;    //@ begin
  for (let i = 1; i < acts.length; i++) {
    const x = acts[i];                                        //@ place
    placed = Math.max(placed + x, hand, x);                   //@ place
    top = Math.max(top, x);                                   //@ hand
    hand = Math.max(hand + x, top);                           //@ hand
    if (placed > best) best = placed;                         //@ hand best
  }
  return best;
}
` } }],
}
