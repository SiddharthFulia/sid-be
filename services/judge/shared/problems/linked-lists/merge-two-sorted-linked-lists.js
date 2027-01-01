// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const rises = (list) => list.every((x, i) => !i || list[i - 1] <= x)
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'mergeLists',
    takes: {
      a: { type: 'list', label: 'First list, in order', min: -1000000, max: 1000000, least: 0, upTo: 100000, most: 5 },
      b: { type: 'list', label: 'Second list, in order', min: -1000000, max: 1000000, least: 0, upTo: 100000, most: 5 },
    },
    gives: 'list',
    valid: ({ a, b }) => (!rises(a) ? 'First list: the values must not get smaller.' : !rises(b) ? 'Second list: the values must not get smaller.' : undefined),
  },
  examples: [
    { in: { a: [2, 5, 9], b: [3, 5, 6, 12] }, out: [2, 3, 5, 5, 6, 9, 12], why: 'Both nodes with a 5 are in the answer. Behind the 9 only the 12 of the second list is left.' },
    { in: { a: [7, 8], b: [1, 4] }, out: [1, 4, 7, 8], why: 'The second list comes first as a whole.' },
    { in: { a: [], b: [3] }, out: [3], why: 'With one list empty, the other one is the answer.' },
  ],
  cases: [
    { name: 'Both lists empty', in: { a: [], b: [] } },
    { name: 'Second list empty', in: { a: [1, 2, 3], b: [] } },
    { name: 'One node each', in: { a: [2], b: [1] } },
    { name: 'All values equal', in: { a: [4, 4], b: [4, 4, 4] } },
    { name: 'One value between all others', in: { a: [1, 9], b: [5] } },
    { name: 'All of a before all of b', in: { a: [1, 2, 3], b: [4, 5] } },
    { name: 'Smallest and largest values', in: { a: [-1000000, 1000000], b: [-1000000, 0, 1000000] } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const some = (k) => r.ints(k, n ? -n : 0, n ?? 15).sort((x, y) => x - y)
    return { a: some(n ?? r.int(0, 5)), b: some(n ?? r.int(0, 5)) }
  },
  worst: (n) => ({ a: Array.from({ length: n }, (_, i) => 2 * i), b: Array.from({ length: n }, (_, i) => 2 * i + 1) }),
  approaches: [{ code: { js: `
function mergeLists(a, b) {
  const helper = new ListNode(0);  //@ begin
  let last = helper;               //@ begin
  while (a && b) {
    if (a.value <= b.value) {
      last.next = a;               //@ from-a
      a = a.next;                  //@ from-a
    } else {
      last.next = b;               //@ from-b
      b = b.next;                  //@ from-b
    }
    last = last.next;              //@ from-a from-b
  }
  last.next = a || b;              //@ rest
  return helper.next;              //@ end
}
` } }],
}
