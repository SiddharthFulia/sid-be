// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function planted(r, below, pair) {
  const names = r.shuffle(range(0, below.length)), grows = Array(below.length)
  below.forEach((p, i) => { grows[names[i]] = p < 0 ? -1 : names[p] })
  return { grows, start: names[pair[0]], goal: names[pair[1]] }
}
export default {
  level: 'easy',
  sections: ['binary-trees'],
  call: {
    name: 'twigsBetween',
    takes: {
      grows: { type: 'int[]', label: 'Twig down to fork', min: -1, max: 99999, least: 1, upTo: 100000, most: 9 },
      start: { type: 'int', label: 'From fork', min: 0, max: 99999 },
      goal: { type: 'int', label: 'To fork', min: 0, max: 99999 },
    },
    gives: 'int',
    valid({ grows, start, goal }) {
      const n = grows.length
      if (grows.filter((p) => p < 0).length !== 1) return 'Exactly one fork is the lowest, and its entry is -1.'
      if (grows.some((p) => p >= n)) return `The last fork is number ${n - 1}.`
      if (start >= n || goal >= n) return `The ladybird stays in the bush: 0 to ${n - 1}.`
      const fine = Array(n).fill(false)
      fine[grows.indexOf(-1)] = true
      for (let i = 0; i < n; i++) {
        const way = []
        for (let v = i; !fine[v]; v = grows[v]) { if (way.length > n) return 'Some twigs form a ring and never lead down.'; way.push(v) }
        for (const v of way) fine[v] = true
      }
      return undefined
    },
  },
  examples: [
    { in: { grows: [3, 5, 1, 5, 1, -1, 3, 0], start: 7, goal: 6 }, out: 3, why: 'From 7 down to 0 and on to 3, and from there up to 6. It does not have to go down to the lowest fork, which is 5.' },
    { in: { grows: [2, 2, -1, 0], start: 3, goal: 2 }, out: 2, why: 'The goal lies right on the way down: 3, 0, 2.' },
    { in: { grows: [1, -1, 1], start: 0, goal: 0 }, out: 0, why: 'The ladybird is at its goal already.' },
  ],
  hidden: [
    { name: 'A single fork', in: { grows: [-1], start: 0, goal: 0 }, breaks: 'Going down from the lowest fork, to a place that does not exist.' },
    { name: 'From the lowest fork up', in: { grows: [-1, 0, 1, 2], start: 0, goal: 3 }, breaks: 'Going down from the start as well, where the entry is -1. It is the lowest fork already, so only the goal has a way to go.' },
    { name: 'Different heights', in: { grows: [4, 0, 0, 1, -1], start: 3, goal: 2 }, breaks: 'Going down one twig with both in every round. Then they pass each other on different heights.', catches: ['Goes down with both at once'] },
    { name: 'They meet high up', in: { grows: [-1, 0, 1, 2, 2], start: 3, goal: 4 }, breaks: 'Going down to the lowest fork every time. Both grow from fork 2, so two twigs are enough.', catches: ['Always goes down to the lowest fork'] },
    { name: 'The lowest fork is not 0', in: { grows: [1, 2, 3, -1, 0], start: 4, goal: 1 }, breaks: 'Believing that fork 0 is the lowest one and stopping there. Here it is in the middle of the bush.', catches: ['Takes fork 0 for the lowest one'] },
    { name: 'Numbers that say nothing', in: { grows: [5, 5, 0, 1, 0, -1], start: 2, goal: 3 }, breaks: 'Moving the one with the larger number. That only works if the numbers grow from the ground upwards.', catches: ['Moves the one with the larger number'] },
    { name: 'Five hundred by chance', size: 500, make: (r, n) => planted(r, range(0, n).map((i) => (i ? r.int(Math.max(0, i - 6), i - 1) : -1)), [n - 1 - r.int(0, n >> 3), r.int(n >> 1, n - 2)]), breaks: 'Every one of these slips once more, on two long ways that run together far from the ground.', catches: ['Goes down with both at once', 'Always goes down to the lowest fork', 'Moves the one with the larger number'] },
    { name: 'Largest size, one long branch', size: 100000, make: (r, n) => planted(r, range(-1, n - 1), [0, n - 1]), want: ({ grows }) => grows.length - 1, breaks: 'A function that calls itself from fork to fork. That would be 99,999 calls deep.', catches: ['Moves the one with the larger number'] },
    { name: 'Largest size, a short and a long arm', size: 100000, make: (r, n) => planted(r, range(-1, n - 1).map((p) => (p === (n >> 2) ? 0 : p)), [n >> 2, n - 1]), want: ({ grows }) => grows.length - 1, breaks: 'Searching a list of noted forks from the front each time. One arm has 25,000 forks, the other one 75,000.' },
    { name: 'Largest size, both on one stem', size: 100000, make: (r, n) => planted(r, range(-1, n - 1).map((p, i) => (i === n - 1 ? n - 3 : p)), [n - 1, n - 2]), want: () => 2, breaks: 'Adding both heights. The two are neighbours at the end of a very long stem, two twigs apart.', catches: ['Always goes down to the lowest fork'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.6)
    return planted(r, range(0, n).map((i) => (i ? r.int(near ? Math.max(0, i - 2) : 0, i - 1) : -1)), [r.int(0, n - 1), r.int(0, n - 1)])
  },
  worst: (n) => ({ grows: range(-1, n - 1), start: n - 1, goal: 0 }),
  approaches: [{ code: { js: `
function twigsBetween(grows, start, goal) {
  const height = (v) => {
    let twigs = 0;
    for (; grows[v] >= 0; v = grows[v]) twigs++;
    return twigs;
  };
  let a = start, b = goal, steps = 0;
  const gap = height(a) - height(b);              //@ measure
  for (let k = 0; k < gap; k++) {
    a = grows[a];                                 //@ lowerA
    steps++;
  }
  for (let k = 0; k < -gap; k++) {
    b = grows[b];                                 //@ lowerB
    steps++;
  }
  while (a !== b) {
    a = grows[a];                                 //@ both
    b = grows[b];                                 //@ both
    steps += 2;
  }
  return steps;                                   //@ meet
}
` } }],
}
