// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function notes(r, n, { own, other, both = 0, ring = 0, shift = 0, apart = 0 }) {
  const names = r.shuffle(range(0, n)), next = Array(n).fill(-1)
  const swap = (i, book) => { const j = names.indexOf(book); [names[i], names[j]] = [names[j], names[i]] }
  if (own && other) { swap(0, n - 1); swap(own, 0) }
  let used = 0
  const take = (count) => names.slice(used, (used += count))
  const [a, b, s, c, d] = [take(own), take(other), take(both), take(ring), take(apart)]
  const string = (...parts) => { const way = parts.flat(); way.forEach((book, i) => { if (i + 1 < way.length) next[book] = way[i + 1] }); return way[0] }
  const first = string(a, s, c)
  const second = apart ? string(b, d) : shift ? string(b, c.slice(shift % ring, (shift % ring) + 1)) : string(b, s, c.slice(0, 1))
  if (ring) next[c[ring - 1]] = c[0]
  if (apart) next[d[apart - 1]] = d[0]
  for (const book of names.slice(used)) next[book] = r.chance(0.3) ? -1 : r.int(0, n - 1)
  return { next, first, second }
}
const swapped = ({ next, first, second }) => ({ next, first: second, second: first })
export default {
  level: 'medium',
  sections: ['two-pointers'],
  call: {
    name: 'sharedBook',
    takes: {
      next: { type: 'int[]', label: 'Next book for each book', min: -1, max: 99999, least: 1, upTo: 100000, most: 8 },
      first: { type: 'int', label: 'The first friend begins with', min: 0, max: 99999 },
      second: { type: 'int', label: 'The second friend begins with', min: 0, max: 99999 },
    },
    gives: 'int',
    valid: ({ next, first, second }) => (next.some((x) => x >= next.length) || first >= next.length || second >= next.length ? `There are only books 0 to ${next.length - 1}.` : undefined),
  },
  examples: [
    { in: { next: [3, 6, 5, 7, 3, 0, 2, 5], first: 6, second: 4 }, out: 5, why: 'The first friend reads 6, 2 and then 5, 0, 3, 7 again and again. The second one reads 4 and then 3, 7, 5, 0 again and again. On the first way, 5 is the first shared book.' },
    { in: { next: [4, -1, 5, 2, 2, 6, 5], first: 0, second: 3 }, out: 2, why: 'The ways 0, 4, 2, 5, 6 and 3, 2, 5, 6 have already met at book 2, before the circle of 5 and 6 begins.' },
    { in: { next: [1, 0, 3, -1], first: 1, second: 2 }, out: -1, why: 'The first friend goes round over 1 and 0. The second one reads 2 and 3 and is done.' },
  ],
  hidden: [
    { name: 'One book, no note', in: { next: [-1], first: 0, second: 0 }, breaks: 'Following a note before looking at the first book. Both begin with the same one.' },
    { name: 'One book that names itself', in: { next: [0], first: 0, second: 0 }, breaks: 'Waiting for the end. The smallest circle is a single book.', catches: ['Gives up when there is a circle'] },
    { name: 'Two circles apart', in: { next: [2, 3, 4, 5, 2, 3], first: 0, second: 1 }, breaks: 'Taking two circles for one. Both ways run in a circle, but they share no book.', catches: ['Takes two circles for one'] },
    { name: 'Two books that name themselves', in: { next: [0, 1], first: 1, second: 0 }, breaks: 'Taking two circles for one, here the smallest two there can be.', catches: ['Takes two circles for one'] },
    { name: 'The first one begins in the circle', in: { next: [1, 2, 3, 0, 5, 3], first: 1, second: 4 }, breaks: 'Looking from the side of the second friend. Book 1 itself is on both ways.', catches: ['Looks from the second friend', 'Compares only the entrances', 'Gives up when there is a circle'] },
    { name: 'The second one begins in the circle', in: { next: [1, 2, 3, 4, 2, -1], first: 0, second: 4 }, breaks: 'Comparing only the entrances. The circle is entered at 2 by one of them and at 4 by the other.', catches: ['Looks from the second friend', 'Compares only the entrances'] },
    { name: 'Long and short, no circle', in: { next: [3, 4, 1, 5, -1, 6, 1, 1], first: 0, second: 7 }, breaks: 'Walking side by side. One of them has four books before they join, the other one only one.', catches: ['Walks side by side'] },
    { name: 'They meet just before the circle', in: { next: [2, 2, 3, 4, 5, 3], first: 0, second: 1 }, breaks: 'Returning the entrance of the circle. The ways have joined one book earlier, at 2.', catches: ['Returns the entrance of the circle', 'Gives up when there is a circle'] },
    { name: 'The first one begins on the second way', in: { next: [2, 0, 3, -1], first: 2, second: 1 }, breaks: 'Skipping the first book. It is the answer, because the second friend comes to it later.', catches: ['Walks side by side'] },
    { name: 'Two thousand books by chance', size: 2000, make: (r, n) => ({ next: r.ints(n, 0, n - 1), first: r.int(0, n - 1), second: r.int(0, n - 1) }), breaks: 'Code that fits only tidy drawings. Here every book names any other one.' },
    { name: 'Largest size, nothing shared', size: 100000, make: 'worst', breaks: 'Walking the whole second way for each book of the first. That is 2.5 billion steps for 50,000 books on each way.', catches: ['each-book-on-the-other-way'] },
    { name: 'Largest size, two entrances', size: 100000, make: (r, n) => { const k = Math.floor(n / 5); return notes(r, n, { own: k, other: k, ring: n - 2 * k, shift: (n - 2 * k) >> 1 }) }, breaks: 'A circle of 60,000 books that the two enter half a circle apart.', catches: ['each-book-on-the-other-way', 'Looks from the second friend', 'Compares only the entrances', 'Gives up when there is a circle'] },
    { name: 'Largest size, long before the circle', size: 100000, make: (r, n) => swapped(notes(r, n, { own: 1, other: Math.floor(n / 2), both: Math.floor(n / 5), ring: Math.floor(n / 5) })), breaks: 'Returning the entrance, or walking side by side: one friend reads 50,000 books before they join, the other one reads 1.', catches: ['each-book-on-the-other-way', 'Returns the entrance of the circle', 'Walks side by side', 'Gives up when there is a circle'] },
    { name: 'Largest size, two circles', size: 100000, make: (r, n) => { const k = Math.floor(n / 4); return notes(r, n, { own: k, other: k, ring: k, apart: k }) }, breaks: 'Two circles of 25,000 books each, and a way of the same length into both.', catches: ['each-book-on-the-other-way', 'Takes two circles for one'] },
  ],
  random(r, n = r.int(3, 8)) {
    if (r.chance(0.35)) return { next: r.ints(n, r.chance(0.5) ? -1 : 0, n - 1), first: r.int(0, n - 1), second: r.int(0, n - 1) }
    const own = r.int(0, n >> 2), other = r.int(own ? 0 : 1, n >> 1), rest = n - own - other
    const ring = r.chance(0.75) ? r.int(1, rest) : 0
    if (ring > 1 && r.chance(0.5)) return notes(r, n, { own, other, ring, shift: r.int(1, ring - 1) })
    if (ring && ring < rest && r.chance(0.3)) return notes(r, n, { own, other, ring, apart: r.int(1, rest - ring) })
    return notes(r, n, { own, other, ring, both: ring < rest ? r.int(ring ? 0 : 1, rest - ring) : 0 })
  },
  worst: (n) => ({ next: range(0, n).map((i) => (i === (n >> 1) - 1 || i === n - 1 ? -1 : i + 1)), first: 0, second: n >> 1 }),
  approaches: [{ code: { js: `
function sharedBook(next, first, second) {
  function entrance(book) {
    let slow = book, fast = book;                     //@ start
    do {
      if (fast === -1 || next[fast] === -1) return -1;   //@ ends
      slow = next[slow];                              //@ chase
      fast = next[next[fast]];                        //@ chase
    } while (slow !== fast);
    slow = book;                                      //@ back
    while (slow !== fast) {
      slow = next[slow];                              //@ together
      fast = next[fast];                              //@ together
    }
    return slow;                                      //@ enter
  }
  function stepsTo(book, end) {
    let steps = 0;
    for (; book !== end; book = next[book]) steps++;
    return steps;
  }

  const one = entrance(first);
  const two = entrance(second);
  if (one !== two) {
    if (one === -1 || two === -1) return -1;          //@ apart
    let book = next[one];                             //@ round
    while (book !== one && book !== two) book = next[book];   //@ round
    return book === two ? one : -1;                   //@ gate
  }

  const ahead = stepsTo(first, one) - stepsTo(second, one);   //@ measure
  let a = first, b = second;                          //@ lead
  for (let i = 0; i < ahead; i++) a = next[a];        //@ skipA
  for (let i = 0; i < -ahead; i++) b = next[b];       //@ skipB
  while (a !== b) {
    a = next[a];                                      //@ pace
    b = next[b];                                      //@ pace
  }
  return a;                                           //@ meet
}
` } }],
}
