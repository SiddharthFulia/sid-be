// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const min = (n) => (n === 1 ? '1 minute' : `${n} minutes`)
export default {
  level: 'medium',
  call: {
    name: 'mostEuros',
    takes: {
      kinds: { type: 'int[][]', label: 'Kinds [minutes, euros]', min: 1, max: 10000, least: 1, upTo: 100, most: 4, width: 2 },
      time: { type: 'int', label: 'Minutes left', min: 0, max: 10000, most: 9 },
    },
    gives: 'int',
    valid: ({ kinds }) => (kinds.some(([, euros]) => euros > 1000) ? 'Kinds: an animal brings at most 1,000 euros.' : undefined),
  },
  examples: [
    { in: { kinds: [[2, 5], [3, 8], [6, 17]], time: 7 }, out: 18, why: 'Two animals of 2 minutes and one of 3 bring 5 + 5 + 8 = 18. The one of 6 minutes earns most per minute, but it leaves a minute that is good for nothing.' },
    { in: { kinds: [[4, 9]], time: 9 }, out: 18, why: 'Two animals in 8 minutes. The last minute is left over, and that is allowed.' },
    { in: { kinds: [[5, 30], [8, 50]], time: 4 }, out: 0, why: 'Nothing can be finished in 4 minutes.' },
  ],
  hidden: [
    { name: 'No time left', in: { kinds: [[1, 7], [2, 9]], time: 0 }, breaks: 'Code that takes an item before it looks whether there is time for it.' },
    { name: 'One minute, one kind', in: { kinds: [[1, 1]], time: 9 }, breaks: 'Code that goes from right to left and uses each kind once.', catches: ['Goes from right to left and uses each kind once'] },
    { name: 'The same kind three times', in: { kinds: [[3, 4], [7, 9]], time: 9 }, breaks: 'Code that goes from right to left and uses each kind once.', catches: ['Goes from right to left and uses each kind once'] },
    { name: 'Time is left over at the end', in: { kinds: [[4, 10], [6, 13]], time: 9 }, breaks: 'Code that only counts plans that end exactly at closing time.', catches: ['Goes from right to left and uses each kind once', 'Only counts plans that end exactly at closing time'] },
    { name: 'The largest kind fills it exactly', in: { kinds: [[2, 3], [8, 13]], time: 8 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'All three kinds together', in: { kinds: [[2, 5], [3, 9], [4, 13]], time: 9 }, breaks: 'Code that takes the kind with the most euros per minute first.', catches: ['Takes the kind with the most euros per minute first'] },
    { name: 'The better one stands last', in: { kinds: [[3, 5], [3, 8]], time: 7 }, breaks: 'Code that only counts plans that end exactly at closing time, or that goes from right to left and uses each kind once.', catches: ['Goes from right to left and uses each kind once', 'Only counts plans that end exactly at closing time'] },
    { name: 'Long and dear, but the time is short', in: { kinds: [[9, 100], [2, 3]], time: 7 }, breaks: 'Code that only counts plans that end exactly at closing time, or that goes from right to left and uses each kind once.', catches: ['Goes from right to left and uses each kind once', 'Only counts plans that end exactly at closing time'] },
    { name: 'One dear minute', in: { kinds: [[1, 1000], [10000, 1]], time: 8 }, breaks: 'Code that goes from right to left and uses each kind once.', catches: ['Goes from right to left and uses each kind once'] },
    { name: 'Two kinds that fit together', in: { kinds: [[5, 14], [4, 11]], time: 9 }, breaks: 'Code that folds only one kind all the time.', catches: ['Folds only one kind all the time'] },
    { name: 'Random, size 10,000', size: 10000, make: 'random', breaks: 'Ways that are right but too slow. “Try every kind as the next one” runs out of time here.', catches: ['every-kind-every-time', 'Goes from right to left and uses each kind once', 'Folds only one kind all the time'] },
    { name: 'Hardest, size 10,000', size: 10000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every kind as the next one” runs out of time here.', catches: ['every-kind-every-time', 'Takes the kind with the most euros per minute first', 'Goes from right to left and uses each kind once', 'Folds only one kind all the time'] },
  ],
  random: (r, n) => (n
    ? { kinds: r.list(100, () => { const m = r.int(2, Math.floor(n / 4)); return [m, Math.min(1000, Math.max(1, Math.floor((m * 400) / n) + r.int(1, 40)))] }), time: n }
    : { kinds: r.list(r.int(1, 4), () => { const m = r.int(1, 6); return [m, Math.max(1, m * 3 + r.int(-3, 3))] }), time: r.int(2, 9) }),
  worst: (n) => ({ kinds: upTo(100).map((i) => [i + 1, i * 9 + 2 + ((i * 7) % 5)]), time: n }),
  approaches: [{ code: { js: `
function mostEuros(kinds, time) {
  const best = new Array(time + 1).fill(0);              //@ begin
  for (const [minutes, euros] of kinds) {                //@ kind
    for (let t = minutes; t <= time; t++) {
      best[t] = Math.max(best[t], best[t - minutes] + euros);   //@ again write
    }
  }
  return best[time];                                     //@ end
}
` } }],
}
