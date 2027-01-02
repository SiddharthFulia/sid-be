// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function shelterOf(r, people, dogs, count, chance) {
  const fits = [], known = new Set(), one = new Set(), other = new Set(), plan = []
  for (let k = 0; k < 4 * count && fits.length < count; k++) { const p = r.int(0, people - 1), d = r.int(0, dogs - 1); if (!known.has(p * dogs + d)) { known.add(p * dogs + d); fits.push([p, d]) } }
  for (const [p, d] of r.shuffle(fits)) if (!one.has(p) && !other.has(d) && r.chance(chance)) { one.add(p); other.add(d); plan.push([p, d]) }
  return { people, dogs, fits, plan }
}
function crowdBefore(n) {
  const half = n >> 1, fits = [], plan = []
  for (let i = 0; i < n - half; i++) fits.push([i, 0])
  for (let i = 0; i < half; i++) { fits.push([n - half + i, i]); plan.push([n - half + i, i]); if (i + 1 < half) fits.push([n - half + i, i + 1]) }
  return { people: n, dogs: Math.max(1, half), fits: half ? fits : [], plan }
}
function allOut(r, n) {
  const order = r.shuffle(upTo(n)), plan = upTo(n).map((p) => [p, order[p]])
  return { people: n, dogs: n, fits: r.shuffle([...plan, ...(n > 1 ? upTo(n).map((p) => [p, order[(p + 1) % n]]) : [])]), plan }
}
function chain(r, n) {
  const who = r.shuffle(upTo(n)), dog = r.shuffle(upTo(n)), plan = upTo(n - 1).map((i) => [who[i], dog[i]])
  return { people: n, dogs: n, fits: r.shuffle([...plan, ...upTo(n).map((i) => [who[i], dog[(i + n - 1) % n]])]), plan: r.shuffle(plan) }
}
export default {
  level: 'medium',
  sections: ['graph-search'],
  call: {
    name: 'oneMorePair',
    takes: {
      people: { type: 'int', label: 'Volunteers', min: 1, max: 100000, most: 6 },
      dogs: { type: 'int', label: 'Dogs', min: 1, max: 100000, most: 6 },
      fits: { type: 'int[][]', label: 'Who gets along (volunteer, dog)', min: 0, max: 99999, least: 0, upTo: 200000, most: 12 },
      plan: { type: 'int[][]', label: 'Plan (volunteer, dog)', min: 0, max: 99999, least: 0, upTo: 100000, most: 6 },
    },
    gives: 'int[][]',
    valid({ people, dogs, fits, plan }) {
      for (const [name, pairs] of [['Who gets along', fits], ['Plan', plan]]) {
        if (pairs.some((x) => x.length !== 2)) return `${name}: each pair needs a volunteer and a dog, such as [0, 3].`
        const out = pairs.find(([p, d]) => p >= people || d >= dogs)
        if (out) return `${name}: [${out.join(', ')}] is outside. The last volunteer is ${people - 1}, the last dog is ${dogs - 1}.`
      }
      const known = new Set(fits.map(([p, d]) => p * dogs + d))
      const odd = plan.find(([p, d]) => !known.has(p * dogs + d))
      if (odd) return `Plan: volunteer ${odd[0]} and dog ${odd[1]} do not get along.`
      if (new Set(plan.map((x) => x[0])).size < plan.length || new Set(plan.map((x) => x[1])).size < plan.length) return 'Plan: each volunteer and each dog may be in one pair only.'
    },
  },
  same(got, want, { people, dogs, fits }) {
    if (!Array.isArray(got) || got.length !== want.length) return false
    const known = new Set(fits.map(([p, d]) => p * dogs + d)), one = new Set(), other = new Set()
    for (const x of got) {
      if (!Array.isArray(x) || x.length !== 2 || !x.every(Number.isInteger) || x[0] < 0 || x[0] >= people || x[1] < 0 || x[1] >= dogs || !known.has(x[0] * dogs + x[1])) return false
      one.add(x[0])
      other.add(x[1])
    }
    return one.size === got.length && other.size === got.length
  },
  examples: [
    { in: { people: 6, dogs: 5, fits: [[1, 0], [3, 1], [0, 0], [4, 3], [2, 1], [5, 4], [3, 2], [1, 1], [5, 3], [2, 0], [4, 2]], plan: [[4, 2], [1, 0], [5, 3], [2, 1]] }, out: [[1, 0], [2, 1], [3, 2], [4, 3], [5, 4]], why: 'Volunteer 5 takes dog 4, which was left over. So dog 3 is free for volunteer 4, and dog 2 for volunteer 3, who had none.' },
    { in: { people: 2, dogs: 3, fits: [[1, 2], [0, 0], [1, 0]], plan: [] }, out: [[0, 0]], why: 'Nothing is planned yet, so any of the three pairs is right. Two pairs would be one too many.' },
    { in: { people: 3, dogs: 2, fits: [[0, 1], [1, 1], [2, 1]], plan: [[1, 1]] }, out: [], why: 'All three only get along with dog 1, and it can go out with one of them.' },
  ],
  hidden: [
    { name: 'One volunteer, one dog', in: { people: 1, dogs: 1, fits: [[0, 0]], plan: [] }, breaks: 'Code that takes at least one pair in the plan for granted.' },
    { name: 'Nobody gets along', in: { people: 2, dogs: 3, fits: [], plan: [] }, breaks: 'Giving any dog to any volunteer. Only pairs from `fits` may go out.' },
    { name: 'One has to change', in: { people: 3, dogs: 4, fits: [[1, 0], [0, 3], [1, 3]], plan: [[1, 3]] }, breaks: 'Only adding a pair. Dog 3 is taken, but its volunteer also gets along with dog 0.', catches: ['Only adds a pair of two that are free', 'Forgets to take the old pairs away'] },
    { name: 'Two have to change', in: { people: 4, dogs: 3, fits: [[2, 0], [1, 0], [2, 2], [0, 1], [1, 1]], plan: [[2, 0], [1, 1]] }, breaks: 'Stopping after one change. Dog 1 moves on to volunteer 0, dog 0 to volunteer 1, and only then is dog 2 taken.', catches: ['Lets only one volunteer change'] },
    { name: 'The first one cannot be helped', in: { people: 4, dogs: 3, fits: [[0, 1], [2, 1], [3, 2], [1, 2], [1, 0]], plan: [[2, 1], [1, 2]] }, breaks: 'Trying only the first volunteer without a dog. Nothing can be done for 0, but 3 can get dog 2.', catches: ['Tries only the first one without a dog'] },
    { name: 'The last one of many', in: { people: 5, dogs: 2, fits: [[4, 1]], plan: [] }, breaks: 'Trying only the first volunteer without a dog. Four of them get along with no dog at all.', catches: ['Tries only the first one without a dog'] },
    { name: 'Three more would be possible', in: { people: 4, dogs: 4, fits: [[2, 2], [0, 3], [1, 1], [3, 0], [0, 1]], plan: [[1, 1]] }, breaks: 'Adding pairs as long as it works. Exactly one more is asked for, so the plan has two pairs.', catches: ['Adds every pair that still fits'] },
    { name: 'More volunteers than dogs', in: { people: 4, dogs: 2, fits: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 0], [3, 1]], plan: [[3, 1], [1, 0]] }, breaks: 'Returning the old plan. Both dogs are out already, so the answer is an empty list.', catches: ['Returns the old plan when nothing fits'] },
    { name: 'Everybody has a dog already', size: 100000, make: (r, n) => allOut(r, n), want: () => [], breaks: 'Searching although nobody is left. All 100,000 volunteers are in the plan.', catches: ['Returns the old plan when nothing fits'] },
    { name: 'Half of them want the same dog', size: 100000, make: (r, n) => crowdBefore(n), want: () => [], breaks: 'Beginning a new search for each of the 50,000. All of them go the same way through 50,000 dogs and come back with nothing.', catches: ['each-one-alone'] },
    { name: 'A chain through the whole shelter', size: 100000, make: (r, n) => chain(r, n), want: ({ fits, plan, dogs }) => { const old = new Set(plan.map(([p, d]) => p * dogs + d)); return fits.filter(([p, d]) => !old.has(p * dogs + d)) }, breaks: 'A function that calls itself for each volunteer on the chain. There are 100,000 of them, and all have to change.', catches: ['Lets only one volunteer change'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => shelterOf(r, n, n, 2 * n, 0.9), breaks: 'Adding all pairs that still fit. There are thousands of them, and one is asked for.', catches: ['Adds every pair that still fits'] },
  ],
  random(r, n) {
    const people = n ?? r.int(1, 6), dogs = n ?? r.int(1, 6)
    return shelterOf(r, people, dogs, n ? 2 * n : r.int(1, Math.min(10, people * dogs)), n ? 1 : r.pick([0.4, 0.8, 1]))
  },
  worst: (n) => crowdBefore(n),
  approaches: [{ code: { js: `
function oneMorePair(people, dogs, fits, plan) {
  const near = Array.from({ length: people }, () => []);
  for (const [p, d] of fits) near[p].push(d);
  const dogOf = Array(people).fill(-1), walker = Array(dogs).fill(-1);
  for (const [p, d] of plan) {
    dogOf[p] = d;
    walker[d] = p;
  }

  const askedBy = Array(dogs).fill(-1), queue = [];
  for (let p = 0; p < people; p++) if (dogOf[p] < 0) queue.push(p);   //@ start
  for (const p of queue) {                        //@ take
    for (const d of near[p]) {
      if (askedBy[d] >= 0) continue;
      askedBy[d] = p;                             //@ ask
      if (walker[d] >= 0) {
        queue.push(walker[d]);
        continue;
      }
      for (let dog = d; dog >= 0;) {              //@ swap
        const taker = askedBy[dog];
        [dogOf[taker], dog] = [dog, dogOf[taker]];   //@ swap
      }
      return dogOf.map((d, who) => [who, d]).filter(([, d]) => d >= 0);   //@ end
    }
  }
  return [];                                      //@ none
}
` } }],
}
