// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'reversePart',
    takes: {
      head: { type: 'list', label: 'Linked list', min: 0, max: 9999, least: 1, upTo: 100000, most: 7 },
      start: { type: 'int', label: 'First place of the part', min: 1, max: 100000 },
      stop: { type: 'int', label: 'Last place of the part', min: 1, max: 100000 },
    },
    gives: 'list',
    valid: ({ head, start, stop }) => (start > stop ? 'The first place of the part must not come after the last one.' : stop > head.length ? `The last place of the part can be at most ${head.length}, there are no more nodes.` : undefined),
  },
  examples: [
    { in: { head: [14, 28, 31, 46, 53, 69], start: 2, stop: 5 }, out: [14, 53, 46, 31, 28, 69], why: 'The wagons at the places 2 to 5 are 28, 31, 46 and 53. They change their order, 14 and 69 stay.' },
    { in: { head: [15, 27, 32], start: 1, stop: 2 }, out: [27, 15, 32], why: 'The part begins with the first wagon, so another one is the first now.' },
    { in: { head: [60, 20], start: 2, stop: 2 }, out: [60, 20], why: 'A part of one wagon looks the same after the turn.' },
  ],
  cases: [
    { name: 'A single wagon', in: { head: [7], start: 1, stop: 1 } },
    { name: 'The whole train', in: { head: [1, 2, 3, 4, 5], start: 1, stop: 5 } },
    { name: 'The part ends with the train', in: { head: [1, 2, 3, 4, 5], start: 3, stop: 5 } },
    { name: 'The part begins with the train', in: { head: [1, 2, 3, 4, 5], start: 1, stop: 4 } },
    { name: 'Two wagons, both turned', in: { head: [8, 9], start: 1, stop: 2 } },
    { name: 'Two in the middle', in: { head: [5, 6, 7, 8], start: 2, stop: 3 } },
    { name: 'Equal numbers', in: { head: [3, 3, 1, 3, 3], start: 2, stop: 4 } },
    { name: 'Smallest and largest number', in: { head: [0, 9999, 0, 9999, 5], start: 2, stop: 4 } },
    { name: '700 wagons', in: { head: from(0, 700), start: 100, stop: 600 } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const size = n ?? r.int(1, 7), a = n ? r.int(1, 30) : r.int(1, size), b = n ? size - r.int(0, 9) : r.int(1, size)
    return { head: r.ints(size, 0, n ? 9999 : 99), start: Math.min(a, b), stop: Math.max(a, b) }
  },
  worst: (n) => ({ head: from(0, n).map((i) => i % 1000), start: 1, stop: n }),
  approaches: [{ code: { js: `
function reversePart(head, start, stop) {
  const engine = new ListNode(0, head);                  //@ engine
  let before = engine;                                   //@ engine
  for (let i = 1; i < start; i++) before = before.next;  //@ walk
  const tail = before.next;                              //@ part
  for (let i = start; i < stop; i++) {
    const moved = tail.next;                             //@ take
    tail.next = moved.next;                              //@ take
    moved.next = before.next;                            //@ front
    before.next = moved;                                 //@ front
  }
  return engine.next;                                    //@ end
}
` } }],
}
