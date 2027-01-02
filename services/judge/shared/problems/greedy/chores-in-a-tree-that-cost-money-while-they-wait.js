// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const kidsOf = (after) => { const kids = after.map(() => []); after.forEach((a, i) => { if (a >= 0) kids[a].push(i) }); return kids }
function treeOf(r, n, pick) {
  const at = [0, ...r.shuffle(range(1, n))], after = Array(n).fill(-1)
  for (let k = 1; k < n; k++) after[at[k]] = at[pick(r, k)]
  return { at, after }
}
function behindOne(r, n) {
  const half = n >> 1, chains = n - Math.floor(n / 10), long = Math.max(1, Math.floor(n / 200)), minutes = Array(n).fill(1), price = Array(n).fill(1)
  const { at, after } = treeOf(r, n, (_, k) => (k < half || (k > chains && (k - chains) % long) ? k - 1 : half - 1))
  at.forEach((i, k) => {
    if (k < half) price[i] = 1 + Math.ceil((999 * k) / half)
    else if (k >= chains) { minutes[i] = r.int(500, 1000); price[i] = 1 + Math.floor((r.int(300, 499) * ((k - chains) % long)) / long) }
  })
  return { minutes, price, after }
}
function manyChains(r, n) {
  const c = Math.round(Math.sqrt(n)), { at, after } = treeOf(r, n, (_, k) => Math.max(0, k - c)), price = Array(n)
  at.forEach((i, k) => { price[i] = 1 + Math.floor(((400 + ((k * 7) % c)) * k) / n) })
  return { minutes: r.ints(n, 1, 1000), price, after }
}
export default {
  level: 'very hard',
  sections: ['linked-lists', 'tree-techniques'],
  call: {
    name: 'lowestLoss',
    takes: {
      minutes: { type: 'int[]', label: 'Minutes of each chore', min: 1, max: 1000, least: 1, upTo: 100000, most: 7 },
      price: { type: 'int[]', label: 'Euros a minute for each', min: 1, max: 1000, least: 1, upTo: 100000, most: 7 },
      after: { type: 'int[]', label: 'The chore each one waits for', min: -1, max: 99999, least: 1, upTo: 100000, most: 7 },
    },
    gives: 'long',
    valid({ minutes, price, after }) {
      const n = minutes.length
      if (price.length !== n || after.length !== n) return 'The three lists need a number for each chore.'
      if (after[0] !== -1) return 'Chore 0 waits for nobody, so after[0] has to be -1.'
      const i = after.findIndex((a, k) => k > 0 && (a < 0 || a >= n))
      if (i >= 0) return `Chore ${i} waits for ${after[i]}, and there is no such chore.`
      const kids = kidsOf(after), seen = [0]
      for (let k = 0; k < seen.length; k++) for (const c of kids[seen[k]]) seen.push(c)
      if (seen.length < n) return 'Some chores wait for each other in a ring, so they could never begin.'
    },
  },
  examples: [
    { in: { minutes: [3, 4, 3, 4, 2, 2], price: [1, 6, 6, 7, 5, 2], after: [-1, 0, 1, 0, 1, 1] }, out: 310, why: 'In the order 0, 1, 4, 2, 3, 5 the chores are finished after 3, 7, 9, 12, 16 and 18 minutes. The loss is 1 · 3 + 6 · 7 + 5 · 9 + 6 · 12 + 7 · 16 + 2 · 18.' },
    { in: { minutes: [2, 5], price: [4, 1], after: [-1, 0] }, out: 15, why: 'There is only one order. The loss is 4 · 2 for the first and 1 · 7 for the second.' },
    { in: { minutes: [1, 6, 1], price: [1, 1, 9], after: [-1, 0, 1] }, out: 80, why: 'Chore 2 is the most urgent, but it waits for the long chore 1. 1 · 1 + 1 · 7 + 9 · 8.' },
  ],
  hidden: [
    { name: 'One chore only', in: { minutes: [5], price: [7], after: [-1] }, breaks: 'Counting until a chore begins. The price is paid until it is finished, so this one costs 35 euros.' },
    { name: 'Short but cheap', in: { minutes: [3, 4, 3], price: [6, 6, 1], after: [-1, 0, 0] }, breaks: 'Doing the shorter chore first. It takes 3 minutes and not 4, but the other one costs six times as much a minute.', catches: ['The shortest chore first'] },
    { name: 'Dear but long', in: { minutes: [3, 1, 2], price: [6, 2, 3], after: [-1, 0, 0] }, breaks: 'Doing the dearer chore first. It costs 3 euros and not 2, but it keeps the other one waiting twice as long.', catches: ['The highest price first'] },
    { name: 'Almost equally urgent', in: { minutes: [1, 4, 3], price: [2, 1, 2], after: [-1, 0, 0] }, breaks: 'Dividing whole numbers. 1 / 4 and 2 / 3 both become 0, and then the order is left to chance.', catches: ['Divides without the part after the point'] },
    { name: 'The dull one in front', in: { minutes: [1, 2, 3, 2], price: [1, 4, 2, 2], after: [-1, 2, 0, 0] }, breaks: 'Looking only at the chores that may begin now. Chore 2 is dull, but the urgent chore 1 waits for it.', catches: ['The most urgent of those that may begin'] },
    { name: 'A dull one behind a dull one', in: { minutes: [1, 3, 1, 2], price: [5, 1, 4, 3], after: [-1, 2, 0, 0] }, breaks: 'Judging a chore by everything that waits for it. Chore 2 alone is urgent, and only the long chore 1 behind it spoils the average.', catches: ['Counts everything that waits behind'] },
    { name: 'Three in a row', in: { minutes: [1, 4, 3], price: [3, 2, 1], after: [-1, 0, 1] }, breaks: 'Forgetting that the chore before has melted already. Chore 2 has 5 minutes before it then, not the 4 of chore 1.', catches: ['Forgets that the chore before has melted'] },
    { name: 'Urgent, but locked in', in: { minutes: [1, 2, 9], price: [1, 5, 1], after: [-1, 2, 0] }, breaks: 'Sorting all chores and not looking at who waits for whom. The urgent chore 1 has to wait for the 9 minutes of chore 2.', catches: ['Sorts as if nobody had to wait'] },
    { name: 'All equally urgent', in: { minutes: [2, 4, 1, 3, 5], price: [4, 8, 2, 6, 10], after: [-1, 0, 1, 0, 3] }, breaks: 'A comparison that gets stuck when prices for each minute are equal. Every order costs the same here.' },
    { name: 'A few hundred chores', size: 300, make: 'random', breaks: 'Whatever is right only for small trees. The chains and the heap have to agree here.', catches: ['every-order', 'The most urgent of those that may begin', 'Counts everything that waits behind', 'Divides without the part after the point', 'Forgets that the chore before has melted'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ minutes: r.ints(n, 1, 1000), price: r.ints(n, 1, 1000), after: treeOf(r, n, (q, k) => (q.chance(0.995) ? k - 1 : q.int(0, k - 1))).after }), breaks: 'Trying the orders, or searching the most urgent chore among all of them in each step.', catches: ['every-order', 'Compares products in 32 bits'] },
    { name: 'Largest size, one long chain', size: 100000, make(r, n) { const { after } = treeOf(r, n, (_, k) => k - 1); return { minutes: Array(n).fill(1000), price: Array(n).fill(1000), after } }, want: ({ after }) => { const n = after.length; return (1000000 * n * (n + 1)) / 2 }, breaks: 'A function that calls itself for each chore below, and sums in 32 bits. The loss is 5,000,050,000,000,000.', catches: ['every-order'] },
    { name: 'Largest size, many behind a chain', size: 100000, make: behindOne, breaks: 'Handing a melted chore on from one to the next without a shortcut. Half of all chores form one chain, and most of the others walk up the whole of it: 2 billion steps.', catches: ['every-order', 'Compares products in 32 bits'] },
    { name: 'Largest size, many chains', size: 100000, make: manyChains, breaks: 'Comparing price times minutes in 32 bits. Each of the 316 chains melts into one block, and for two blocks such a product passes 10,000,000,000.', catches: ['every-order', 'Compares products in 32 bits'] },
    { name: 'Largest size, all wait for the first', size: 100000, make: (r, n) => ({ minutes: r.ints(n, 1, 1000), price: r.ints(n, 1, 1000), after: range(0, n).map((i) => (i ? 0 : -1)) }), want({ minutes, price }) { const o = range(1, minutes.length).sort((a, b) => price[b] * minutes[a] - price[a] * minutes[b]); let t = minutes[0], all = t * price[0]; for (const i of o) { t += minutes[i]; all += t * price[i] } return all }, breaks: 'Going through all chores that may begin in each step. After the first one that is every chore there is.', catches: ['every-order'] },
  ],
  random(r, n = r.int(1, 7)) {
    const top = n > 7 ? 1000 : 9
    return { minutes: r.ints(n, 1, n > 7 ? 1000 : 5), price: r.ints(n, 1, top), after: treeOf(r, n, (q, k) => (q.chance(0.5) ? k - 1 : q.int(0, k - 1))).after }
  },
  worst: (n) => ({ minutes: range(0, n).map((i) => 1 + ((i * 7919) % 1000)), price: range(0, n).map((i) => 1 + ((i * 104729) % 1000)), after: range(0, n).map((i) => (i ? (i - 1) >> 1 : -1)) }),
  approaches: [{ code: { js: `
function lowestLoss(minutes, price, after) {
  const n = minutes.length, time = [...minutes], worth = [...price];   //@ begin
  const group = minutes.map((_, i) => i), heap = [];   //@ begin
  let loss = 0;                                        //@ begin
  for (let i = 0; i < n; i++) loss += minutes[i] * price[i];   //@ begin
  for (let i = 1; i < n; i++) add(heap, [price[i] / minutes[i], i, minutes[i]]);   //@ begin
  while (heap.length > 0) {
    const [, i, size] = take(heap);                    //@ pop
    if (group[i] !== i || time[i] !== size) continue;
    let boss = after[i];                               //@ melt
    while (group[boss] !== boss) {
      group[boss] = group[group[boss]];
      boss = group[boss];
    }
    loss += worth[i] * time[boss];                     //@ melt
    time[boss] += time[i];                             //@ melt
    worth[boss] += worth[i];                           //@ melt
    group[i] = boss;                                   //@ melt
    if (boss > 0) {
      add(heap, [worth[boss] / time[boss], boss, time[boss]]);   //@ push
    }
  }
  return loss;                                         //@ end
}

function add(heap, entry) {
  let i = heap.length;
  heap.push(entry);
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (heap[up][0] >= entry[0]) break;
    heap[i] = heap[up];
    i = up;
  }
  heap[i] = entry;
}

function take(heap) {
  const top = heap[0], last = heap.pop(), n = heap.length;
  if (n === 0) return top;
  let i = 0;
  while (2 * i + 1 < n) {
    let kid = 2 * i + 1;
    if (kid + 1 < n && heap[kid + 1][0] > heap[kid][0]) kid++;
    if (heap[kid][0] <= last[0]) break;
    heap[i] = heap[kid];
    i = kid;
  }
  heap[i] = last;
  return top;
}
` } }],
}
