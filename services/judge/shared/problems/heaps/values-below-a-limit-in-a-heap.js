// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const above = (i) => (i - 1) >> 1
const wrongPlace = (heap) => heap.findIndex((v, i) => i && v < heap[above(i)])
function makeHeap(nums) {
  for (let start = above(nums.length - 1); start >= 0; start--) for (let i = start; ;) {
    let first = i
    for (const kid of [2 * i + 1, 2 * i + 2]) if (kid < nums.length && nums[kid] < nums[first]) first = kid
    if (first === i) break
    ;[nums[i], nums[first]] = [nums[first], nums[i]]
    i = first
  }
  return nums
}
function inAll(heap, budgets) {
  const sorted = [...heap].sort((a, b) => a - b)
  let sum = 0
  for (const x of budgets) { let a = 0, b = sorted.length; while (a < b) { const m = (a + b) >> 1; if (sorted[m] < x) a = m + 1; else b = m } sum += a }
  return sum
}
const MOST = 200000
export default {
  level: 'easy',
  sections: ['binary-trees'],
  call: {
    name: 'pricesBelow',
    takes: {
      heap: { type: 'int[]', label: 'Prices, a heap', min: 1, max: 1000000, least: 1, upTo: 200000, most: 12, stays: true },
      budgets: { type: 'int[]', label: 'Money of each customer', min: 1, max: 1000000, least: 1, upTo: 50000, most: 4 },
    },
    gives: 'int[][]',
    valid({ heap, budgets }) {
      const i = wrongPlace(heap)
      if (i >= 0) return `This is no heap: ${heap[i]} at place ${i} is lower than the ${heap[above(i)]} above it.`
      return inAll(heap, budgets) > MOST ? 'All answers together may hold 200,000 prices at most.' : undefined
    },
  },
  same: 'any order inside',
  examples: [
    { in: { heap: [40, 90, 55, 120, 95, 60, 150, 130], budgets: [100, 60] }, out: [[40, 90, 55, 95, 60], [40, 55]], why: 'Five bikes cost less than 100. With 60 only two are left, because the bike for 60 would take all the money.' },
    { in: { heap: [80, 80, 200], budgets: [80, 81, 999] }, out: [[], [80, 80], [80, 80, 200]], why: 'For 80 there is nothing below the amount, so the list is empty. With 81 both bikes for 80 are shown.' },
    { in: { heap: [25], budgets: [30, 10] }, out: [[25], []], why: 'One bike. The first customer can have it, for the second one it is too dear.' },
  ],
  hidden: [
    { name: 'Just too dear', in: { heap: [50], budgets: [50] }, breaks: 'Showing a bike that costs exactly as much as the customer has. Only prices below the amount count.', catches: ['Shows a price that equals the amount'] },
    { name: 'Too little for the cheapest', in: { heap: [70, 80, 90], budgets: [10, 70, 71] }, breaks: 'Putting the top into every answer without a look. Two of the three customers get an empty list.', catches: ['Shows a price that equals the amount'] },
    { name: 'The left branch is closed', in: { heap: [10, 90, 20, 95, 99, 30, 40], budgets: [50] }, breaks: 'Turning back altogether when the left child is too dear. Its brother 20 leads to two more bikes.', catches: ['Leaves out the brother of a price that is too high', 'Stops at the first price that is too high'] },
    { name: 'Two branches at once', in: { heap: [5, 10, 12, 11, 30, 13, 40], budgets: [20] }, breaks: 'Following the cheaper child only. 12 and 13 are on the other side.', catches: ['Goes on to the cheaper child only'] },
    { name: 'Three times the same amount', in: { heap: [15, 25, 20, 35], budgets: [30, 30, 30] }, breaks: 'Taking the prices off the heap to find them. The second customer then sees an empty shop.', catches: ['Takes the prices off for good'] },
    { name: 'The same price five times', in: { heap: [7, 7, 7, 7, 7], budgets: [8, 7] }, breaks: 'Listing equal prices once. There are five bikes, and each of them is for sale.', catches: ['Lists equal prices only once'] },
    { name: 'From 1 to a million', in: { heap: [1, 1000000, 999999], budgets: [1, 1000000] }, breaks: 'A wrong start value, or the wrong side of the limit at the very end of the range.', catches: ['Shows a price that equals the amount'] },
    { name: 'Many customers with little money', size: 200000, make: (r, n) => ({ heap: makeHeap(r.shuffle(range(1, n + 1))), budgets: Array(Math.max(1, n >> 2)).fill(5) }), want: ({ budgets }) => budgets.map(() => [1, 2, 3, 4]), breaks: 'Reading the whole list for every customer. Each answer has four prices, and 199,996 others are looked at for nothing.', catches: ['look-at-every-price'] },
    { name: 'Many customers, different amounts', size: 200000, make: (r, n) => ({ heap: makeHeap(r.ints(n, 1, 1000000)), budgets: r.ints(Math.max(1, n >> 2), 1, 20) }), breaks: 'Reading all prices for each of 50,000 customers. That makes 10 billion steps.', catches: ['look-at-every-price'] },
    { name: 'One customer who can have everything', size: 200000, make: (r, n) => ({ heap: makeHeap(r.ints(n, 1, 999999)), budgets: [1000000] }), breaks: 'Slow lists, for example one that is copied with every price that is added to it. The answer holds all 200,000.' },
  ],
  random(r, n = r.int(1, 12)) {
    const high = n > 12 ? 1000000 : r.pick([6, 20, 60])
    return { heap: makeHeap(r.ints(n, 1, high)), budgets: r.ints(n > 12 ? 1 : r.int(1, 3), 1, high) }
  },
  approaches: [{ code: { js: `
function pricesBelow(heap, budgets) {
  const answers = [];
  for (const x of budgets) {
    const found = [], todo = [];                         //@ top
    if (heap[0] < x) todo.push(0);                       //@ top begin
    while (todo.length > 0) {
      const i = todo.pop();                              //@ take
      found.push(heap[i]);                               //@ take
      for (const child of [2 * i + 1, 2 * i + 2]) {
        if (child < heap.length && heap[child] < x) {    //@ look
          todo.push(child);                              //@ push
        }
      }
    }
    answers.push(found);                                 //@ next
  }
  return answers;                                        //@ end
}
` } }],
}
