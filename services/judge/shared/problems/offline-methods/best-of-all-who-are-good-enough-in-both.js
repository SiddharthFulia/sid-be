// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const crowd = (r, n) => {
  const top = 1000000000, near = (x) => Math.max(1, Math.min(top, x)), pair = () => { const s = r.int(1, top); return [s, near(top - s + r.int(-9000000, 9000000))] }
  return { people: r.list(n, pair), roles: r.list(n, () => pair().map((x) => near(x - r.int(0, 12000000)))) }
}
const people = (n) => (n === 1 ? '1 person' : `${n} people`)
export default {
  level: 'hard',
  sections: ['stacks-and-queues', 'range-queries'],
  call: {
    name: 'bestTotals',
    takes: {
      people: { type: 'int[][]', label: 'People: [sing, dance]', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 7 },
      roles: { type: 'int[][]', label: 'Roles: [sing, dance]', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 5 },
    },
    gives: 'int[]',
    valid({ people, roles }) {
      if (people.some((p) => p.length !== 2)) return 'People: each one needs two marks.'
      if (roles.some((r) => r.length !== 2)) return 'Roles: each one needs two marks.'
    },
  },
  examples: [
    { in: { people: [[7, 2], [3, 9], [5, 6], [9, 1], [4, 4]], roles: [[4, 3], [6, 1], [2, 7], [8, 5]] }, out: [11, 10, 12, -1], why: 'For the first role 5 + 6 = 11 and 4 + 4 = 8 are good enough in both. The 3 + 9 = 12 would be more, but 3 is too little singing. For the last role one person sings well enough and one dances well enough, but nobody does both.' },
    { in: { people: [[6, 6], [6, 2]], roles: [[6, 2], [6, 7]] }, out: [12, -1], why: 'Exactly the mark that is asked for is enough. A 7 in dancing nobody has.' },
  ],
  hidden: [
    { name: 'One person, one role', in: { people: [[1000000000, 1000000000]], roles: [[1000000000, 1000000000]] }, breaks: 'Asking for more than the mark of the role. This person reaches both exactly, with the largest total there can be.', catches: ['Asks for more than the mark of the role'] },
    { name: 'Good enough in one only', in: { people: [[9, 2], [2, 8]], roles: [[5, 5]] }, breaks: 'Code that checks the marks one after the other. One person sings well enough and another dances well enough, but that is not one person with both.', catches: ['Looks at the singing only'] },
    { name: 'Easy role first', in: { people: [[3, 9], [8, 2]], roles: [[2, 2], [6, 1]] }, breaks: 'Sorting the people but not the roles. The first role lets everybody in, and the second one then still sees the person who sings only a 3.', catches: ['Takes the roles as they come'] },
    { name: 'Hardest role last', in: { people: [[4, 4], [6, 3]], roles: [[1, 1], [5, 1], [7, 1]] }, breaks: 'Handing back the answers in the order in which they were found, the hardest role first.', catches: ['Returns the answers in the sorted order', 'Takes the roles as they come'] },
    { name: 'A weak dancer comes late', in: { people: [[9, 5], [8, 2]], roles: [[7, 3]] }, breaks: 'Letting everybody new into the list. The 2 in dancing lands behind the 5, and the search by halves finds nobody with a 3.', catches: ['Lets everybody new into the list'] },
    { name: 'Everybody the same', in: { people: [[5, 5], [5, 5], [5, 5]], roles: [[5, 5], [6, 5], [5, 6]] }, breaks: 'Stumbling over equal marks, or over a role that asks for just one more.', catches: ['Asks for more than the mark of the role'] },
    { name: 'Three with the same total', in: { people: [[7, 1], [6, 2], [5, 3], [4, 9]], roles: [[5, 2], [4, 4], [6, 3], [7, 1]] }, breaks: 'Remembering a single best person. Three of them have a total of 8 and dance differently, and the fourth has 13 but sings too little for three roles.', catches: ['Returns the answers in the sorted order'] },
    { name: 'Largest size, nobody is good enough', size: 100000, make: (r, n) => ({ people: range(0, n).map((i) => [4000 * (i + 1), 4000 * (n - i)]), roles: range(0, n).map((i) => [4000 * (i + 1), 4000 * (n - i) + 1]) }), want: ({ roles }) => roles.map(() => -1), breaks: 'Going through the people from the best total down and stopping at the first who fits. Nobody ever fits here, so all 10 billion looks are needed.', catches: ['ask-everybody', 'Looks at the singing only'] },
    { name: 'Largest size, everybody stays useful', size: 100000, make: (r, n) => ({ people: r.shuffle(range(0, n).map((i) => [2 * (n - i), i + 1])), roles: range(0, n).map(() => [1, r.int(1, n)]) }), want: ({ people, roles }) => roles.map(([, dance]) => 2 * (people.length - dance + 1) + dance), breaks: 'Searching the list of useful people from one end. All 100,000 of them are in it, because whoever dances better has less in total.', catches: ['ask-everybody'] },
    { name: 'Largest size, by chance', size: 100000, make: crowd, breaks: 'Whatever goes wrong only after thousands of people have come and gone, and looking at everybody for each role.', catches: ['ask-everybody', 'Looks at the singing only', 'Lets everybody new into the list'] },
  ],
  random(r, n = r.int(1, 7)) {
    const top = n > 8 ? 1000000000 : r.pick([5, 9]), count = n > 8 ? n : r.int(1, 5), pair = () => [r.int(1, top), r.int(1, top)]
    return { people: r.list(n, pair), roles: r.list(count, pair) }
  },
  worst: (n) => ({ people: range(0, n).map((i) => [2 * (n - i), i + 1]), roles: range(0, n).map((i) => [1 + (i * 7) % n, 1 + (i * 5) % n]) }),
  approaches: [{ code: { js: `
function bestTotals(people, roles) {
  const sorted = [...people].sort((a, b) => b[0] - a[0]);                            //@ sort
  const order = roles.map((_, i) => i).sort((a, b) => roles[b][0] - roles[a][0]);    //@ sort
  const answers = new Array(roles.length).fill(-1), dances = [], totals = [];        //@ sort
  let used = 0;
  for (const i of order) {
    const [sing, dance] = roles[i];
    while (used < sorted.length && sorted[used][0] >= sing) {
      const [s, d] = sorted[used++];                                                 //@ enter
      if (dances.length && dances[dances.length - 1] >= d) continue;                 //@ useless
      while (totals.length && totals[totals.length - 1] <= s + d) {
        dances.pop();                                                                //@ remove
        totals.pop();                                                                //@ remove
      }
      dances.push(d);                                                                //@ push
      totals.push(s + d);                                                            //@ push
    }
    let lo = 0, hi = dances.length;                                                  //@ search
    while (lo < hi) {                                                                //@ search
      const mid = (lo + hi) >> 1;
      if (dances[mid] < dance) lo = mid + 1; else hi = mid;
    }
    if (lo < dances.length) answers[i] = totals[lo];                                 //@ write
  }
  return answers;                                                                    //@ end
}
` } }],
}
