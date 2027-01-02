// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const upTo = (line, x) => line.filter((y) => y <= x).length
function comeAndGo(r, repairs, count, longest) {
  const here = [...repairs]
  return r.list(count, () => {
    if (here.length && r.chance(0.5)) {
      const k = r.int(0, here.length - 1), x = here[k]
      here[k] = here[here.length - 1]
      here.pop()
      return -x
    }
    here.push(r.int(1, longest))
    return here[here.length - 1]
  })
}
const oneToN = (n) => (n * (n + 1) * (n + 2)) / 6
export default {
  level: 'hard',
  sections: ['search-trees', 'sorting'],
  call: {
    name: 'waitingTimes',
    takes: {
      repairs: { type: 'int[]', label: 'Repairs in minutes', min: 1, max: 100000, least: 1, upTo: 100000, most: 4 },
      changes: { type: 'int[]', label: 'Changes (x comes, -x goes)', min: -100000, max: 100000, least: 1, upTo: 100000, most: 4 },
    },
    gives: 'long[]',
    valid({ repairs, changes }) {
      const here = new Map()
      for (const x of repairs) here.set(x, (here.get(x) ?? 0) + 1)
      for (const c of changes) {
        if (c === 0) return 'A change of 0 minutes says nothing.'
        if (c < 0 && !here.get(-c)) return `No repair of ${-c} minutes is there when ${c} comes.`
        here.set(Math.abs(c), (here.get(Math.abs(c)) ?? 0) + Math.sign(c))
      }
      return undefined
    },
  },
  examples: [
    { in: { repairs: [5, 2, 8, 3], changes: [4, -5, 8, 1] }, out: [52, 33, 58, 64], why: 'After the first change the order is 2, 3, 4, 5, 8. These are ready after 2, 5, 9, 14 and 22 minutes, together 52.' },
    { in: { repairs: [10], changes: [3, 10] }, out: [16, 39], why: 'With 3 and 10 the customers wait 3 and 13 minutes. Two repairs of the same length are done one after the other: 3 + 13 + 23 = 39.' },
    { in: { repairs: [7, 7], changes: [-7, -7] }, out: [7, 0], why: 'Each −7 takes one of them away. At the end nobody waits.' },
  ],
  hidden: [
    { name: 'A new shortest one', in: { repairs: [6, 9], changes: [2] }, breaks: 'Adding only what the new customer waits. The two others get their bicycles 2 minutes later as well.', catches: ['Forgets those who wait behind the new one', 'Works in the order of the list'] },
    { name: 'A new longest one', in: { repairs: [6, 2], changes: [9] }, breaks: 'Doing the longest repair first. Then everybody waits for the 9.', catches: ['Does the longest repair first'] },
    { name: 'The same length three times', in: { repairs: [5, 5], changes: [5] }, breaks: 'Counting repairs of equal length as shorter and as longer ones at once.', catches: ['Counts equal repairs on both sides'] },
    { name: 'One of two equal ones goes', in: { repairs: [4, 4, 1], changes: [-4] }, breaks: 'Striking out every repair of this length. Only one is withdrawn.', catches: ['Takes away all repairs of that length'] },
    { name: 'The only one goes', in: { repairs: [3], changes: [-3, 5] }, breaks: 'Going back with the formula while the repair is still in the list. It would count itself as an earlier one.', catches: ['Counts the one that leaves among the earlier ones'] },
    { name: 'Comes and goes at once', in: { repairs: [8, 3], changes: [5, -5, 5, -5] }, breaks: 'A way back that is not the exact opposite of the way there. After each −5 the sum has to be 14 again.', catches: ['Counts the one that leaves among the earlier ones'] },
    { name: 'Lengths from one end to the other', in: { repairs: [100000, 1], changes: [100000, 1, -100000] }, breaks: 'A tree over the lengths that forgets the first or the last of them.' },
    { name: 'Three hundred of the longest', size: 300, make: (r, n) => ({ repairs: Array(n).fill(100000), changes: range(0, n).map((i) => (i % 3 ? 100000 : -100000)) }), want: ({ repairs, changes }) => { let n = repairs.length; return changes.map((c) => { n += Math.sign(c); return ((n * (n + 1)) / 2) * 100000 }) }, breaks: 'Sums in 32 bits. 300 repairs of 100,000 minutes give more than 4 billion. And lengths that all are equal.', catches: ['Adds up in 32 bits', 'Counts equal repairs on both sides', 'Takes away all repairs of that length'] },
    { name: 'Four hundred steps, longest goes first', size: 400, make: (r, n) => ({ repairs: range(0, n).map((i) => 250 * (i + 1)), changes: range(0, n).map((i) => -250 * (n - i)) }), want: ({ repairs }) => repairs.map((_, i) => 250 * oneToN(repairs.length - 1 - i)), breaks: 'Changes that only take away, down to an empty list.', catches: ['Adds up in 32 bits', 'Counts the one that leaves among the earlier ones'] },
    { name: 'Six hundred repairs, by chance', size: 600, make: 'random', breaks: 'Any order but the one from short to long, and any mix-up between coming and going.', catches: ['Adds up in 32 bits', 'Works in the order of the list', 'Does the longest repair first', 'Forgets those who wait behind the new one'] },
    { name: 'Largest size, only the longest repairs', size: 100000, make: (r, n) => ({ repairs: Array(n).fill(100000), changes: Array(n).fill(100000) }), want: ({ repairs, changes }) => changes.map((_, i) => { const n = repairs.length + i + 1; return ((n * (n + 1)) / 2) * 100000 }), breaks: 'Adding up a line that grows to 200,000 repairs. The last sum has 16 digits.', catches: ['line-up-and-add'] },
    { name: 'Largest size, changes at the front', size: 100000, make: (r, n) => ({ repairs: r.shuffle(range(1, n + 1)), changes: range(0, n).map((i) => (i % 2 ? 1 : -1)) }), want: ({ repairs, changes }) => changes.map((c) => oneToN(repairs.length) - (c < 0 ? repairs.length : 0)), breaks: 'Renewing everything behind the change. The shortest repair stands in front, so that is the whole line each time.', catches: ['line-up-and-add'] },
    { name: 'Largest size, until nobody waits', size: 100000, make: (r, n) => ({ repairs: range(1, n + 1), changes: range(0, n).map((i) => i - n) }), want: ({ repairs }) => repairs.map((_, i) => oneToN(repairs.length - 1 - i)), breaks: 'Walking through the line once per change. It gets shorter, but on average 50,000 repairs are left.', catches: ['line-up-and-add: js, python, cpp'], near: ['line-up-and-add: java'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'About 100,000 repairs the whole time, with changes everywhere in the line.', catches: ['line-up-and-add'] },
  ],
  random: (r, n = 0) => {
    const longest = n ? 100000 : 9, repairs = r.ints(n || r.int(1, 4), 1, longest)
    return { repairs, changes: comeAndGo(r, repairs, n || r.int(1, 4), longest) }
  },
  worst: (n) => ({ repairs: range(0, n).map((i) => n - i), changes: range(0, n).map((i) => (i % 2 ? 1 : -1)) }),
  approaches: [{ code: { js: `
function waitingTimes(repairs, changes) {
  const all = [...repairs, ...changes.map(Math.abs)];
  const lengths = [...new Set(all)].sort((a, b) => a - b);
  let size = 1;
  while (size < lengths.length) size *= 2;
  const leaf = new Map(lengths.map((x, i) => [x, size + i]));
  const count = new Array(2 * size).fill(0);
  const work = new Array(2 * size).fill(0), waiting = new Array(2 * size).fill(0);

  const put = (x, way) => {
    const i = leaf.get(x);
    const k = (count[i] += way);
    work[i] = k * x;
    waiting[i] = ((k * (k + 1)) / 2) * x;
    return i;
  };
  const join = (i) => {
    const a = 2 * i, b = 2 * i + 1;
    count[i] = count[a] + count[b];
    work[i] = work[a] + work[b];
    waiting[i] = waiting[a] + waiting[b] + work[a] * count[b];
  };

  for (const x of repairs) put(x, 1);               //@ leaves
  for (let i = size - 1; i > 0; i--) join(i);       //@ join
  return changes.map((c) => {
    let i = put(Math.abs(c), Math.sign(c));         //@ leaf
    for (i >>= 1; i > 0; i >>= 1) join(i);          //@ up
    return waiting[1];                              //@ top end
  });
}
` } }],
}
