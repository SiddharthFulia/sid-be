// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length < 2 ? `${xs[0] ?? ''}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
export default {
  level: 'medium',
  sections: ['linked-lists'],
  call: {
    name: 'booksLifted',
    takes: {
      n: { type: 'int', label: 'Books in the pile', min: 1, max: 50000, most: 5 },
      wanted: { type: 'int[]', label: 'Book of each evening', min: 1, max: 50000, least: 1, upTo: 50000, most: 5 },
    },
    gives: 'int[]',
    valid({ n, wanted }) {
      const strange = wanted.find((b) => b > n)
      return strange === undefined ? undefined : `Wanted: there is no book ${strange}, only 1 to ${n}.`
    },
  },
  examples: [
    { in: { n: 5, wanted: [3, 5, 3, 3, 1] }, out: [2, 4, 1, 0, 2], why: 'Books 1 and 2 lie on book 3. Then it lies on top itself, so for book 5 all four others are lifted. The next evening only book 5 lies on book 3, and after that nothing.' },
    { in: { n: 4, wanted: [4, 3, 2, 1] }, out: [3, 3, 3, 3], why: 'Each evening the wanted book is the one at the very bottom.' },
    { in: { n: 3, wanted: [1, 2, 1] }, out: [0, 1, 1], why: 'Book 1 lies on top already. Book 2 is laid on it, so on the third evening one book is lifted.' },
  ],
  cases: [
    { name: 'A single book', in: { n: 1, wanted: [1, 1, 1] } },
    { name: 'Always the top one', in: { n: 6, wanted: [1, 1, 1, 1] } },
    { name: 'Two books in turn', in: { n: 5, wanted: [2, 4, 2, 4, 2, 4] } },
    { name: 'From the top to the bottom', in: { n: 6, wanted: [1, 2, 3, 4, 5, 6] } },
    { name: 'Twice through the pile', in: { n: 4, wanted: [4, 3, 2, 1, 4, 3, 2, 1] } },
    { name: 'More evenings than books', in: { n: 3, wanted: [3, 1, 3, 2, 2, 1, 3, 1, 2, 3, 3] } },
    { name: 'More books than evenings', in: { n: 40, wanted: [40, 1, 40, 17] } },
    { name: 'Some books are never read', in: { n: 9, wanted: [7, 2, 7, 5, 2, 9] } },
    { name: 'The lowest book, once', in: { n: 5, wanted: [5] } },
  ],
  large: [1000, 50000],
  random(r, n) { const top = n ?? r.int(1, 5); return { n: top, wanted: r.list(n ?? r.int(2, 5), () => r.int(1, top)) } },
  worst: (n) => ({ n, wanted: range(0, n).map((i) => n - i) }),
  approaches: [{ code: { js: `
function booksLifted(n, wanted) {
  const size = n + wanted.length, cells = new Int32Array(size + 1);
  const add = (place, by) => {
    for (let c = place + 1; c <= size; c += c & -c) cells[c] += by;
  };
  const before = (place) => {
    let count = 0;
    for (let c = place; c > 0; c -= c & -c) count += cells[c];   //@ count
    return count;
  };
  let front = wanted.length;                  //@ begin
  const place = Array.from({ length: n + 1 }, (_, book) => front + book - 1);   //@ begin
  for (let book = 1; book <= n; book++) add(place[book], 1);   //@ build
  return wanted.map((book) => {
    const above = before(place[book]);        //@ count
    add(place[book], -1);                     //@ leave
    front--;                                  //@ front
    place[book] = front;                      //@ front
    add(front, 1);                            //@ front
    return above;
  });
}
` } }],
}
