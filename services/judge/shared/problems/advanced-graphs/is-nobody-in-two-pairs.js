// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const name = ([a, b]) => `${a}–${b}`
function club(r, n, kind) {
  const order = r.shuffle(upTo(n)), half = n >> 1, plan = upTo(half).map((i) => [order[2 * i], order[2 * i + 1]]), known = new Set(), fits = []
  const key = (a, b) => Math.min(a, b) * n + Math.max(a, b)
  for (const [a, b] of plan) known.add(key(a, b))
  let last = null, twin = null
  if (kind === 'stranger') {
    const up = Math.floor(2 ** 32 / n), rest = 2 ** 32 % n
    last = plan.find(([a, b]) => { const c = Math.min(a, b) - up, d = Math.max(a, b) - rest; twin = [c, d]; return c >= 0 && d >= 0 && c < d }) ?? plan.at(-1)
    known.add(key(...last))
  }
  for (let k = 0; k < 4 * n && n > 2 && fits.length + plan.length < 2 * n; k++) { const a = r.int(0, n - 1), b = r.int(0, n - 1); if (a !== b && !known.has(key(a, b))) fits.push([a, b]) }
  if (last) {
    const others = plan.filter((p) => p !== last)
    return { riders: n, fits: [...fits.slice(0, 2 * n - others.length - 1), ...(twin && twin[0] >= 0 && twin[1] > twin[0] ? [twin] : []), ...others], tandems: [...r.shuffle(others), last] }
  }
  return { riders: n, fits: [...fits, ...plan], tandems: kind === 'twice' && half ? [...plan, r.pick(plan).slice().reverse()] : plan }
}
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'firstWrongTandem',
    takes: {
      riders: { type: 'int', label: 'Riders', min: 1, max: 100000, most: 8 },
      fits: { type: 'int[][]', label: 'Pairs that fit', min: 0, max: 99999, least: 0, upTo: 200000, most: 10 },
      tandems: { type: 'int[][]', label: 'The plan', min: 0, max: 99999, least: 0, upTo: 50001, most: 5 },
    },
    gives: 'int',
    valid({ riders, fits, tandems }) {
      for (const [what, pairs] of [['Pairs that fit', fits], ['The plan', tandems]]) {
        if (pairs.some((p) => p.length !== 2)) return `${what}: each entry needs two riders, such as [0, 3].`
        const far = pairs.flat().find((x) => x >= riders)
        if (far !== undefined) return `${what}: there is no rider ${far}. The last one is ${riders - 1}.`
      }
      if (fits.some(([a, b]) => a === b)) return 'Pairs that fit: each pair needs two different riders.'
    },
  },
  examples: [
    { in: { riders: 7, fits: [[3, 0], [1, 4], [5, 2], [2, 0], [4, 6], [1, 5]], tandems: [[0, 3], [4, 1], [2, 5], [6, 4]] }, out: 3, why: 'The first three are right. 6 and 4 fit together as well, but 4 sits on tandem 1 already.' },
    { in: { riders: 6, fits: [[2, 5], [0, 1], [3, 1], [4, 0]], tandems: [[5, 2], [1, 3]] }, out: -1, why: 'Both pairs are in the list, and nobody is named twice. That 0 and 4 stay at home is allowed.' },
    { in: { riders: 5, fits: [[0, 4], [2, 3], [1, 4]], tandems: [[4, 0], [1, 1], [0, 3]] }, out: 1, why: 'Rider 1 cannot have both seats, and there is no such pair in the list. Tandem 2 is wrong too, but the first one is asked for.' },
  ],
  hidden: [
    { name: 'No tandem at all', in: { riders: 1, fits: [], tandems: [] }, breaks: 'Code that takes a first tandem for granted. An empty plan breaks no rule.' },
    { name: 'The same two twice', in: { riders: 4, fits: [[1, 2], [3, 0]], tandems: [[1, 2], [2, 1]] }, breaks: 'Treating the turned pair as a new one. Both of them have a seat already.', catches: ['Looks only whether the pair is in the list', 'Compares only riders on the same seat'] },
    { name: 'Everybody the other way round', in: { riders: 6, fits: [[0, 5], [1, 4], [2, 3]], tandems: [[4, 1], [3, 2], [5, 0]] }, breaks: 'Looking for the pair only as it is written. It does not matter who sits in front.', catches: ['Finds a pair only as it is written'] },
    { name: 'In front and then behind', in: { riders: 7, fits: [[2, 0], [3, 2], [4, 1]], tandems: [[2, 0], [4, 1], [3, 2], [6, 5]] }, breaks: 'Comparing front with front and back with back. Rider 2 is in front first and at the back later.', catches: ['Compares only riders on the same seat', 'Looks only whether the pair is in the list'] },
    { name: 'Twice in front', in: { riders: 6, fits: [[1, 3], [1, 0], [2, 4]], tandems: [[1, 3], [4, 2], [1, 0], [5, 0]] }, breaks: 'Forgetting who has a seat already. Rider 1 fits with 3 and with 0, but he can ride with one of them only.', catches: ['Looks only whether the pair is in the list', 'Checks one rule after the other'] },
    { name: 'Free, but not a pair', in: { riders: 6, fits: [[0, 1], [2, 3], [4, 5]], tandems: [[2, 3], [5, 1]] }, breaks: 'Looking only for riders who are named twice. 5 and 1 are free, but they do not fit together.', catches: ['Looks only for riders named twice', 'Counts the tandems from 1'] },
    { name: 'Twice first, then a stranger', in: { riders: 7, fits: [[0, 1], [1, 2], [3, 4]], tandems: [[0, 1], [2, 1], [5, 6]] }, breaks: 'Checking one rule for the whole plan and then the other one. Tandem 1 comes before tandem 2.', catches: ['Checks one rule after the other'] },
    { name: 'Almost the same number', in: { riders: 100000, fits: [[5, 30000], [8362, 11397], [7, 8]], tandems: [[8, 7], [42954, 97296]] }, breaks: 'Keeping `a * riders + b` in 32 bits. 530,000 and 4,295,497,296 look the same there.', catches: ['Squeezes the pair into 32 bits'] },
    { name: 'The same digits', in: { riders: 225, fits: [[12, 24], [0, 3]], tandems: [[3, 0], [1, 224]] }, breaks: 'Gluing the two numbers together as a text without a sign between them. 12 and 24 become 1224, and so do 1 and 224.', catches: ['Looks only for riders named twice'] },
    { name: 'Largest size, the plan is right', size: 100000, make: (r, n) => club(r, n, 'right'), want: () => -1, breaks: 'Searching the whole list for each of the 50,000 tandems. Their pairs stand at the end of it.', catches: ['search-the-list'] },
    { name: 'Largest size, the last one is wrong', size: 100000, make: (r, n) => club(r, n, 'twice'), want: ({ tandems }) => tandems.length - 1, breaks: 'Searching the list for each tandem. Only the last of 50,001 names two riders for the second time.', catches: ['search-the-list', 'Looks only whether the pair is in the list'] },
    { name: 'Largest size, a stranger at the end', size: 100000, make: (r, n) => club(r, n, 'stranger'), want: ({ tandems }) => tandems.length - 1, breaks: 'Keeping the pair in 32 bits. The last two do not fit together, but a pair in the list looks the same there.', catches: ['search-the-list', 'Squeezes the pair into 32 bits', 'Looks only for riders named twice'] },
    { name: 'The stranger with many pairs around', size: 99000, make: (r, n) => club(r, n, 'stranger'), want: ({ tandems }) => tandems.length - 1, breaks: 'Keeping the pair in 32 bits, now with another number of riders.', catches: ['search-the-list', 'Squeezes the pair into 32 bits'] },
  ],
  random(r, n) {
    if (n) return club(r, n, 'right')
    const riders = r.int(2, 8), two = () => { const a = r.int(0, riders - 1); return [a, (a + r.int(1, riders - 1)) % riders] }
    const fits = r.list(r.int(1, 10), two), plan = [], taken = new Set()
    for (const [a, b] of r.shuffle(fits)) if (!taken.has(a) && !taken.has(b)) { taken.add(a).add(b); plan.push(r.chance(0.5) ? [a, b] : [b, a]) }
    if (r.chance(0.7)) plan.splice(r.int(0, plan.length), 0, r.chance(0.5) ? r.pick(fits) : two())
    return { riders, fits, tandems: plan }
  },
  worst: (n) => ({ riders: n, fits: [...upTo(n - 2).map((i) => [i, i + 2]), ...upTo(n >> 1).map((i) => [2 * i, 2 * i + 1])], tandems: upTo(n >> 1).map((i) => [2 * i, 2 * i + 1]) }),
  approaches: [{ code: { js: `
function firstWrongTandem(riders, fits, tandems) {
  const key = (a, b) => Math.min(a, b) * riders + Math.max(a, b);
  const known = new Set(fits.map(([a, b]) => key(a, b)));   //@ pairs
  const seated = Array(riders).fill(false);
  for (let i = 0; i < tandems.length; i++) {
    const [a, b] = tandems[i];
    if (seated[a] || seated[b] || !known.has(key(a, b))) {   //@ ask
      return i;                                   //@ wrong
    }
    seated[a] = seated[b] = true;                 //@ sit
  }
  return -1;                                      //@ right
}
` } }],
}
