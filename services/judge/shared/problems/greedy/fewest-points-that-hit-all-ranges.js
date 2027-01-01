// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'fewestPhotos',
    takes: { guests: { type: 'int[][]', label: 'Guests: from, to', min: 0, max: 1000000, least: 0, upTo: 20000, most: 8 } },
    gives: 'int',
    valid({ guests }) {
      const odd = guests.find((x) => x.length !== 2 || x[0] > x[1])
      if (odd) return `[${odd.join(', ')}] is no guest. Write two numbers, coming before leaving.`
    },
  },
  examples: [
    { in: { guests: [[3, 7], [0, 2], [1, 5], [10, 12], [1, 4], [6, 9], [4, 8]] }, out: 3, why: 'Photos at 2, 7 and 12 show everybody. The guests from 0 to 2, 3 to 7 and 10 to 12 never meet, so two photos are not enough.' },
    { in: { guests: [[1, 4], [4, 6], [4, 9]] }, out: 1, why: 'At 4 all three are there: one is just leaving, two are just coming.' },
    { in: { guests: [[0, 9], [1, 3], [5, 8]] }, out: 2, why: 'The guest from 0 to 9 is on any photo. The other two never meet, so each of them needs one.' },
  ],
  cases: [
    { name: 'No guest', in: { guests: [] } },
    { name: 'One guest', in: { guests: [[2, 7]] } },
    { name: 'Nobody meets anybody', in: { guests: [[8, 9], [0, 1], [4, 6]] } },
    { name: 'All there at the same time', in: { guests: [[0, 9], [3, 6], [5, 12], [2, 5]] } },
    { name: 'Inside each other', in: { guests: [[0, 20], [1, 9], [2, 3], [5, 6], [12, 15]] } },
    { name: 'A chain that touches', in: { guests: [[0, 2], [2, 4], [4, 6], [6, 8]] } },
    { name: 'Only for a moment', in: { guests: [[3, 3], [1, 5], [5, 5], [4, 8]] } },
    { name: 'A crowd in the middle', in: { guests: [[0, 2], [1, 4], [1, 5], [3, 7], [4, 8], [6, 9]] } },
    { name: 'Couples come and go together', in: { guests: [[3, 6], [1, 4], [0, 1], [1, 4], [6, 7], [3, 6]] } },
    { name: 'First and last possible time', in: { guests: [[0, 1000000], [0, 0], [1000000, 1000000]] } },
  ],
  large: [1000, 20000],
  random(r, n = null) {
    if (n) return { guests: r.list(n, () => { const a = r.int(0, 990000); return [a, a + r.int(0, 600)] }) }
    return { guests: r.list(r.int(0, 8), () => { const a = r.int(0, 11); return [a, a + r.int(0, 5)] }) }
  },
  worst: (n) => ({ guests: range(0, n).map((i) => (i * 7919) % n).map((k) => [3 * k, 3 * k + 1]) }),
  approaches: [{ code: { js: `
function fewestPhotos(guests) {
  const order = [...guests].sort((a, b) => a[1] - b[1]);   //@ sort
  let photos = 0, last = -1;
  for (const [come, leave] of order) {
    if (come > last) {                              //@ on
      photos++;                                     //@ photo
      last = leave;                                 //@ photo
    }
  }
  return photos;                                    //@ end
}
` } }],
}
