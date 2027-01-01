// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const keptIn = (signs) => [...signs].filter((s) => s === '=').length
export default {
  level: 'medium',
  call: {
    name: 'whatChanged',
    takes: {
      before: { type: 'string[]', label: 'Text before', least: 0, upTo: 500, most: 5 },
      after: { type: 'string[]', label: 'Text after', least: 0, upTo: 500, most: 5 },
    },
    gives: 'string',
    valid: ({ before, after }) => ([...before, ...after].some((x) => !x || x.length > 20) ? 'Every line has 1 to 20 letters.' : undefined),
  },
  examples: [
    { in: { before: ['map', 'tent', 'rope'], after: ['tent', 'lamp', 'rope', 'map'] }, out: '-=+=+', why: 'Remove map, keep tent, add lamp, keep rope, add map. The map could be kept instead, but then only one line would stay, not two.' },
    { in: { before: ['cup', 'cup'], after: ['cup'] }, out: '=-', why: 'One of the two equal lines was removed. It does not matter which one, so `-=` is right too.' },
    { in: { before: ['soap'], after: ['salt', 'soap'] }, out: '+=', why: 'The new line stands above the old one, so its sign has to come first.' },
  ],
  same: (got, want, { before, after }) => {
    if (typeof got !== 'string') return false
    let i = 0, j = 0
    for (const s of got) {
      if (s === '=' ? i >= before.length || before[i] !== after[j] : s === '-' ? i >= before.length : s !== '+' || j >= after.length) return false
      if (s !== '+') i++
      if (s !== '-') j++
    }
    return i === before.length && j === after.length && keptIn(got) === keptIn(want)
  },
  cases: [
    { name: 'Both texts are empty', in: { before: [], after: [] } },
    { name: 'All lines are new', in: { before: [], after: ['a', 'b'] } },
    { name: 'All lines are gone', in: { before: ['a', 'b'], after: [] } },
    { name: 'Nothing has changed', in: { before: ['a', 'b', 'c'], after: ['a', 'b', 'c'] } },
    { name: 'Nothing in common', in: { before: ['a', 'b'], after: ['c', 'd'] } },
    { name: 'Only one of two equal lines can stay', in: { before: ['b', 'c', 'a', 'a'], after: ['a', 'b', 'c'] } },
    { name: 'A line in the middle is gone', in: { before: ['a', 'b', 'c'], after: ['a', 'c'] } },
    { name: 'The first line went to the end', in: { before: ['a', 'b', 'c'], after: ['b', 'c', 'a'] } },
    { name: 'Two lines changed places', in: { before: ['a', 'b'], after: ['b', 'a'] } },
    { name: 'A very long line', in: { before: ['abcdefghijklmnopqrst', 'x'], after: ['x'] } },
  ],
  large: [8, 500],
  random: (r, n) => {
    if (!n) { const pool = ['a', 'b', 'c', 'd'].slice(0, r.int(2, 4)); return { before: r.list(r.int(0, 5), () => r.pick(pool)), after: r.list(r.int(0, 5), () => r.pick(pool)) } }
    const name = () => `w${r.int(1, 60)}`, before = r.list(n, name), after = before.flatMap((x) => (r.chance(0.8) ? [x] : r.chance(0.5) ? [] : [name(), name()])).slice(0, n)
    return { before, after }
  },
  worst: (n) => ({ before: upTo(n).map((i) => `a${i}`), after: upTo(n).map((i) => `b${i}`) }),
  approaches: [{ code: { js: `
function whatChanged(before, after) {
  const n = before.length, m = after.length, rounds = [];
  const removed = (far, k) => ((far.get(k - 1) ?? n) < n ? far.get(k - 1) + 1 : -1);
  const added = (far, k) => ((far.get(k + 1) ?? Infinity) <= m + k ? far.get(k + 1) : -1);
  for (let d = 0; d === 0 || rounds[d - 1].get(n - m) !== n; d++) {
    const far = new Map(), last = rounds[d - 1];
    for (let k = -d; k <= d; k += 2) {
      let i = 0;                                     //@ start
      if (d > 0) i = Math.max(removed(last, k), added(last, k));   //@ remove add
      if (i < 0 || k < -m || k > n) continue;
      while (i < n && i - k < m && before[i] === after[i - k]) i++;   //@ slide
      far.set(k, i);
    }
    rounds.push(far);
  }
  let signs = '', i = n, k = n - m;                  //@ corner
  for (let d = rounds.length - 2; d >= 0; d--) {
    const gone = removed(rounds[d], k), start = Math.max(gone, added(rounds[d], k));   //@ corner
    signs = (gone === start ? '-' : '+') + '='.repeat(i - start) + signs;   //@ corner
    i = gone === start ? start - 1 : start;          //@ corner
    k += gone === start ? -1 : 1;                    //@ corner
  }
  return '='.repeat(i) + signs;                      //@ corner
}
` } }],
}
