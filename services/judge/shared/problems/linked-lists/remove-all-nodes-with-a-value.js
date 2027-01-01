// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'takeOut',
    takes: {
      head: { type: 'list', label: 'Colours of the clips', min: 1, max: 50, least: 0, upTo: 100000, most: 7 },
      x: { type: 'int', label: 'Colour to take out', min: 1, max: 50, most: 50 },
    },
    gives: 'list',
  },
  examples: [
    { in: { head: [4, 7, 4, 4, 2], x: 4 }, out: [7, 2], why: 'The first clip goes, and so do the two in a row in the middle. 7 and 2 are left.' },
    { in: { head: [5, 5, 5], x: 5 }, out: [], why: 'Every clip has the colour 5, so nothing is left.' },
    { in: { head: [6, 1, 9], x: 3 }, out: [6, 1, 9], why: 'There is no clip of colour 3. The chain stays as it is.' },
    { in: { head: [3, 3, 8, 3], x: 3 }, out: [8], why: 'Two go at the top and one at the bottom.' },
  ],
  cases: [
    { name: 'No clip at all', in: { head: [], x: 7 } },
    { name: 'One clip that goes', in: { head: [9], x: 9 } },
    { name: 'One clip that stays', in: { head: [9], x: 8 } },
    { name: 'Only the last one goes', in: { head: [1, 2, 3], x: 3 } },
    { name: 'Only the first one goes', in: { head: [1, 2, 3], x: 1 } },
    { name: 'The first two go', in: { head: [5, 5, 1, 2], x: 5 } },
    { name: 'Three in a row in the middle', in: { head: [1, 6, 6, 6, 2], x: 6 } },
    { name: 'Always in turn', in: { head: [2, 1, 2, 1, 2, 1], x: 2 } },
    { name: 'Smallest and largest colour', in: { head: [50, 1, 50], x: 50 } },
    { name: '800 clips of three colours', in: { head: from(0, 800).map((i) => 1 + ((i * i) % 3)), x: 2 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 7)) => (n > 7 ? { head: r.ints(n, 1, 50), x: r.int(1, 50) } : { head: r.ints(n, 1, 3), x: r.int(1, 3) }),
  worst: (n) => ({ head: from(0, n).map((i) => (i % 3 ? 1 : 2 + (i % 40))), x: 1 }),
  approaches: [{ code: { js: `
function takeOut(head, x) {
  const leader = new ListNode(0, head);  //@ leader
  let at = leader;                       //@ leader
  while (at.next) {
    if (at.next.value === x) {
      at.next = at.next.next;            //@ out
    } else {
      at = at.next;                      //@ go
    }
  }
  return leader.next;                    //@ end
}
` } }],
}
