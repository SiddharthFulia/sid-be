// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const whole = (digits) => digits.length === 1 || digits.at(-1) !== 0
export default {
  level: 'medium',
  call: {
    name: 'addLists',
    takes: {
      a: { type: 'list', label: 'First number, ones first', min: 0, max: 9, least: 1, upTo: 100000, most: 6 },
      b: { type: 'list', label: 'Second number, ones first', min: 0, max: 9, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'list',
    valid: ({ a, b }) => (whole(a) && whole(b) ? undefined : 'A number may not end with a needless 0, for it is the highest digit.'),
  },
  examples: [
    { in: { a: [7, 5, 9], b: [4, 6] }, out: [1, 2, 0, 1], why: '957 + 64 = 1021. The sum has one digit more than the longer number.' },
    { in: { a: [2, 4], b: [3, 1] }, out: [5, 5], why: '42 + 13 = 55. No column reaches ten, so nothing is carried.' },
    { in: { a: [0], b: [8, 0, 1] }, out: [8, 0, 1], why: '0 + 108 = 108. The number 0 is a list with a single node.' },
  ],
  cases: [
    { name: 'Zero and zero', in: { a: [0], b: [0] } },
    { name: 'One digit each, with a carry', in: { a: [5], b: [5] } },
    { name: 'A carry that runs through', in: { a: [1], b: [9, 9, 9, 9] } },
    { name: 'All nines', in: { a: [9, 9, 9, 9, 9], b: [9, 9, 9, 9, 9] } },
    { name: '20 digits', in: { a: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 3], b: [9, 8, 7, 6, 5, 4, 3, 2, 1] } },
    { name: '18 digits and a 1', in: { a: [1], b: [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9] } },
    { name: '25 digits and 24', in: { a: range(0, 25).map((i) => (i * 7 + 3) % 10), b: range(0, 24).map((i) => (i * 3 + 2) % 10) } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const some = (k) => { const digits = r.list(k, () => (r.chance(0.3) ? 9 : r.int(0, 9))); if (k > 1 && !digits[k - 1]) digits[k - 1] = r.int(1, 9); return digits }
    return n ? { a: some(n), b: some(r.int(1, n)) } : { a: some(r.int(1, 5)), b: some(r.int(1, 5)) }
  },
  worst: (n) => ({ a: range(0, n).map(() => 9), b: range(0, n).map((i) => (i ? 9 : 1)) }),
  approaches: [{ code: { js: `
function addLists(a, b) {
  const helper = new ListNode(0);          //@ begin
  let last = helper, carry = 0;            //@ begin
  while (a || b || carry) {
    let total = carry;                     //@ node
    if (a) {                               //@ node
      total += a.value;                    //@ node
      a = a.next;
    }
    if (b) {                               //@ node
      total += b.value;                    //@ node
      b = b.next;
    }
    last.next = new ListNode(total % 10);  //@ node
    last = last.next;                      //@ node
    carry = total > 9 ? 1 : 0;             //@ node
  }
  return helper.next;                      //@ end
}
` } }],
}
