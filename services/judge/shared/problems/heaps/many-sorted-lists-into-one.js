// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sorting', 'linked-lists'],
  call: {
    name: 'mergeLists',
    takes: { lists: { type: 'int[][]', label: 'Sorted lists', min: -1000000000, max: 1000000000, least: 0, upTo: 10000, most: 6 } },
    gives: 'int[]',
    valid({ lists }) {
      const odd = lists.find((list) => list.some((x, i) => i && x < list[i - 1]))
      if (odd) return `[${odd.slice(0, 8).join(', ')}${odd.length > 8 ? ', …' : ''}] is not sorted from small to large.`
      const all = lists.reduce((n, list) => n + list.length, 0)
      if (all > 50000) return `Together the lists hold ${all.toLocaleString('en-US')} values, 50,000 are allowed.`
    },
  },
  examples: [
    { in: { lists: [[1, 4, 9], [7, 9], [2, 3, 12], [8]] }, out: [1, 2, 3, 4, 7, 8, 9, 9, 12], why: 'The smallest of all, 1, is in the first list, then come 2 and 3 from the third one. The 9 is there twice, so it comes twice.' },
    { in: { lists: [[5, 6], [], [-3, 5]] }, out: [-3, 5, 5, 6], why: 'An empty list adds nothing, and the lists after it still count.' },
    { in: { lists: [[], []] }, out: [], why: 'There are lists, but no values.' },
  ],
  cases: [
    { name: 'No list at all', in: { lists: [] } },
    { name: 'A single list', in: { lists: [[2, 4, 4, 9]] } },
    { name: 'The first list is empty', in: { lists: [[], [1], [], [0, 2]] } },
    { name: 'One list behind the other', in: { lists: [[1, 2, 3], [4, 5], [6, 7, 8]] } },
    { name: 'Lists in the wrong order', in: { lists: [[30, 31], [20], [10, 11, 12]] } },
    { name: 'All values the same', in: { lists: [[5, 5], [5], [5, 5, 5]] } },
    { name: 'One long and many short lists', in: { lists: [[0, 2, 4, 6, 8, 10], [3], [5], [1], [7]] } },
    { name: 'Smallest and largest values', in: { lists: [[-1000000000, 1000000000], [1000000000], [-1000000000, 0]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    if (n === undefined) return { lists: r.list(r.int(0, 5), () => r.ints(r.int(0, 4), -4, 15).sort((a, b) => a - b)) }
    const lists = r.list(Math.ceil(n / 40), () => [])
    for (let i = 0; i < n; i++) r.pick(lists).push(r.int(-n, 5 * n))
    return { lists: lists.map((list) => list.sort((a, b) => a - b)) }
  },
  worst(n) {
    const k = Math.ceil(n / 5)
    return { lists: range(0, k).map((i) => range(0, 5).map((c) => c * k + ((i * 7) % k)).filter((x) => x < n)) }
  },
  approaches: [{ code: { js: `
function mergeLists(lists) {
  if (lists.length === 0) return [];                     //@ none
  while (lists.length > 1) {                             //@ round
    const merged = [];                                   //@ round
    for (let i = 0; i < lists.length; i += 2) {          //@ round
      if (i + 1 < lists.length) {
        merged.push(merge(lists[i], lists[i + 1]));
      } else {                                           //@ alone
        merged.push(lists[i]);                           //@ alone
      }
    }
    lists = merged;
  }
  return lists[0];                                       //@ end
}

function merge(a, b) {
  const out = [];
  let p = 0, q = 0;
  while (p < a.length && q < b.length) {                 //@ smaller
    out.push(a[p] <= b[q] ? a[p++] : b[q++]);            //@ smaller
  }
  while (p < a.length) out.push(a[p++]);                 //@ rest
  while (q < b.length) out.push(b[q++]);                 //@ rest
  return out;
}
` } }],
}
