// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'turnList',
    takes: {
      head: { type: 'list', label: 'Runners', min: 0, max: 1000, least: 0, upTo: 100000, most: 7 },
      k: { type: 'int', label: 'Whistles', min: 0, max: 1000000000, most: 9999 },
    },
    gives: 'list',
  },
  examples: [
    { in: { head: [4, 9, 2, 7, 5], k: 2 }, out: [7, 5, 4, 9, 2], why: 'First the 5 sprints to the front, then the 7. The others keep their order.' },
    { in: { head: [3, 8, 6], k: 7 }, out: [6, 3, 8], why: 'After 3 whistles everybody has sprinted once, and after 6 twice. The seventh one brings the 6 to the front.' },
    { in: { head: [10, 20], k: 4 }, out: [10, 20], why: 'With two runners every second whistle brings back the old line.' },
    { in: { head: [], k: 3 }, out: [], why: 'Nobody is there to hear the whistle.' },
  ],
  cases: [
    { name: 'One runner, many whistles', in: { head: [6], k: 1000000000 } },
    { name: 'No whistle', in: { head: [1, 2, 3], k: 0 } },
    { name: 'One whistle', in: { head: [1, 2, 3, 4], k: 1 } },
    { name: 'Everybody sprints but the first', in: { head: [1, 2, 3, 4], k: 3 } },
    { name: 'As many whistles as runners', in: { head: [1, 2, 3, 4, 5], k: 5 } },
    { name: 'One whistle more than runners', in: { head: [1, 2, 3, 4, 5], k: 6 } },
    { name: 'A billion whistles for seven', in: { head: [1, 2, 3, 4, 5, 6, 7], k: 1000000000 } },
    { name: 'Smallest and largest number', in: { head: [1000, 0, 0], k: 1 } },
    { name: '700 runners', in: { head: from(0, 700), k: 450 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 7)) => ({ head: r.ints(n, 0, n > 7 ? 1000 : 40), k: n > 7 ? r.int(0, 1000000000) : r.int(0, 20) }),
  worst: (n) => ({ head: from(0, n).map((i) => i % 1000), k: n - 1 }),
  approaches: [{ code: { js: `
function turnList(head, k) {
  if (!head) return null;                                //@ none
  let node = head, size = 1;
  for (; node.next; node = node.next) size++;            //@ count
  node.next = head;                                      //@ close
  const steps = size - k % size;                         //@ steps
  for (let i = 0; i < steps; i++) node = node.next;      //@ walk
  head = node.next;                                      //@ head
  node.next = null;                                      //@ cut
  return head;                                           //@ end
}
` } }],
}
