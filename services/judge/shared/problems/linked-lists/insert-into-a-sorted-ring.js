// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turned = (list, k) => [...list.slice(k), ...list.slice(0, k)]
const ring = (cells) => ({ cells, back: cells.length ? 0 : null })
const falls = (cells) => from(0, cells.length).filter((i) => cells[i] > cells[(i + 1) % cells.length])
export default {
  level: 'medium',
  call: {
    name: 'hangIn',
    takes: {
      held: { type: 'ring', label: 'Numbers on the ring', min: 1, max: 1000000, least: 0, upTo: 100000, most: 7 },
      x: { type: 'int', label: 'New number', min: 1, max: 1000000, most: 99 },
    },
    gives: 'int[]',
    valid({ held: { cells, back } }) {
      if (cells.length && back !== 0) return 'The last key has to lead back to place 0, so that it is a ring.'
      if (!cells.length && back !== null) return 'An empty ring has no arrow back.'
      if (falls(cells).length > 1) return 'The ring is not sorted: going round once, the numbers may fall in one place only.'
      return undefined
    },
  },
  examples: [
    { in: { held: ring([8, 14, 21, 3, 5]), x: 25 }, out: [8, 14, 21, 25, 3, 5], why: '25 is larger than all others. So it hangs between the largest, 21, and the smallest, 3.' },
    { in: { held: ring([30, 40, 10, 20]), x: 12 }, out: [30, 40, 10, 12, 20], why: '12 fits between 10 and 20.' },
    { in: { held: ring([6, 6, 6]), x: 4 }, out: [6, 4, 6, 6], why: 'All numbers are the same, so 4 fits everywhere. The first place is right behind the held key.' },
    { in: { held: ring([]), x: 7 }, out: [7], why: 'The new key is alone on the ring and leads to itself.' },
  ],
  cases: [
    { name: 'One key, the new one is larger', in: { held: ring([5]), x: 9 } },
    { name: 'A new smallest number', in: { held: ring([11, 17, 4, 9]), x: 2 } },
    { name: 'A new smallest one, held at the smallest', in: { held: ring([4, 9, 11]), x: 1 } },
    { name: 'Two keys, the new one between them', in: { held: ring([9, 2]), x: 5 } },
    { name: 'Two keys, the new one below both', in: { held: ring([6, 13]), x: 4 } },
    { name: 'All the same, the new one is larger', in: { held: ring([3, 3, 3, 3]), x: 8 } },
    { name: 'As small as the held smallest one', in: { held: ring([1, 3, 8]), x: 1 } },
    { name: 'As large as the held key', in: { held: ring([5, 5, 7, 2]), x: 5 } },
    { name: 'As large as the largest one', in: { held: ring([1000000, 1, 4]), x: 1000000 } },
    { name: '800 keys, the seam in the middle', in: { held: ring(turned(from(0, 800).map((i) => 10 + 3 * i), 400)), x: 2408 } },
    { name: 'Held at the largest one', in: { held: ring([20, 3, 8]), x: 9 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 7)) {
    const most = n > 7 ? 1000000 : r.pick([3, 9, 30]), cells = r.ints(n, 1, most).sort((a, b) => a - b)
    return { held: ring(n ? turned(cells, r.int(0, n - 1)) : []), x: r.int(1, most) }
  },
  worst: (n) => ({ held: ring(from(0, n).map((i) => 1 + 2 * i)), x: 2 * n + 7 }),
  approaches: [{ code: { js: `
function hangIn(held, x) {
  if (!held) return [x];                      //@ empty
  let at = held;
  do {
    const a = at.value, b = at.next.value;
    if (a <= x && x <= b) break;              //@ between
    if (a > b && (x >= a || x <= b)) break;   //@ seam
    at = at.next;                             //@ go
  } while (at !== held);                      //@ round
  at.next = new ListNode(x, at.next);         //@ hang
  const line = [held.value];
  for (let node = held.next; node !== held; node = node.next) line.push(node.value);
  return line;                                //@ end
}
` } }],
}
