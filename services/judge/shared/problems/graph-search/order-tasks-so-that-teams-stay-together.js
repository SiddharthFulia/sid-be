// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const blocksOf = (teams) => teams.map((t, x) => (t < 0 ? teams.length + x : t))
const FIRST = [0, 1, -1, 0, 1, 0]
function fits(got, want, { teams, rules }) {
  if (!got.length || !want.length) return got.length === want.length
  const n = teams.length, place = Array(n).fill(-1), block = blocksOf(teams), closed = new Set()
  if (got.length !== n) return false
  for (const [i, x] of got.entries()) {
    if (!(x >= 0 && x < n) || place[x] >= 0) return false
    place[x] = i
    if (i && block[x] !== block[got[i - 1]]) closed.add(block[got[i - 1]])
    if (closed.has(block[x])) return false
  }
  return rules.every(([a, b]) => place[a] < place[b])
}
export default {
  level: 'hard',
  call: {
    name: 'orderWithTeams',
    takes: {
      teams: { type: 'int[]', label: 'Troupe of each act, or -1', min: -1, max: 49999, least: 1, upTo: 50000, most: 7 },
      rules: { type: 'int[][]', label: 'Rules (first, later)', min: 0, max: 49999, least: 0, upTo: 100000, most: 8 },
    },
    gives: 'int[]',
    valid({ teams, rules }) {
      const n = teams.length
      if (teams.some((t) => t >= n)) return `With ${n} acts the troupes are numbered from 0 to ${n - 1}, or -1 for none.`
      if (rules.some((x) => x.length !== 2 || x[0] === x[1])) return 'Each rule needs two different acts, such as [3, 0].'
      const far = rules.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no act ${far}. With ${n} acts the last one is ${n - 1}.`
    },
  },
  same: fits,
  examples: [
    { in: { teams: FIRST, rules: [[3, 0], [4, 1], [1, 2], [2, 5]] }, out: [4, 1, 2, 3, 0, 5], why: 'Troupe 1 plays 4 and 1, then comes act 2, then troupe 0 with 3, 0 and 5. To begin with act 3 is not possible: troupe 0 would have to go on with 5, and 5 waits for 2.' },
    { in: { teams: [0, 0, 1, 1], rules: [[0, 2], [3, 1]] }, out: [], why: 'Act 0 has to come before 2, so troupe 0 before troupe 1. Act 3 has to come before 1, and that asks for the opposite.' },
    { in: { teams: [-1, 0, -1, 0], rules: [[3, 0], [2, 1]] }, out: [2, 3, 1, 0], why: 'Acts 2 and 0 have no troupe. They need not stand together, so one of them can open and the other close the programme.' },
  ],
  hidden: [
    { name: 'One act, no rules', in: { teams: [-1], rules: [] }, breaks: 'Code that expects at least one troupe or one rule. The programme is just act 0.' },
    { name: 'In between is not possible', in: { teams: [0, 1, 0], rules: [[0, 1], [1, 2]] }, breaks: 'Looking for circles among the acts only. 0, 1, 2 keeps the rules, but act 1 would stand between two acts of troupe 0.', catches: ['Sorts only the acts', 'Overlooks a circle between the troupes'] },
    { name: 'A circle inside a troupe', in: { teams: [0, 0, 1], rules: [[0, 1], [1, 0]] }, breaks: 'Looking for circles among the troupes only. Nothing stands between the two troupes, but acts 0 and 1 wait for each other.', catches: ['Gives back a part when acts run in a circle'] },
    { name: 'Only a part runs in a circle', in: { teams: [0, 0, 0, -1], rules: [[0, 1], [1, 2], [2, 1], [3, 0]] }, breaks: 'Returning the acts that could be placed, here 3 and 0. Acts 1 and 2 wait for each other, so the answer is an empty list.', catches: ['Gives back a part when acts run in a circle'] },
    { name: 'Nobody in front, nobody behind', in: { teams: [0, -1, 0, -1], rules: [[1, 0], [2, 3]] }, breaks: 'Treating all acts without a troupe as one troupe. Then 1 and 3 would have to touch, and there seems to be no programme.', catches: ['Takes all acts without a troupe as one troupe'] },
    { name: 'Backwards inside one troupe', in: { teams: [0, 0, 0], rules: [[2, 1], [1, 0]] }, breaks: 'Counting a rule inside a troupe for the troupe as well. It would have to wait for itself and never begin.', catches: ['Lets a troupe wait for itself'] },
    { name: 'The higher number goes first', in: { teams: [1, 0, 1], rules: [[0, 1]] }, breaks: 'Taking the troupes in the order of their numbers. Act 0 of troupe 1 has to come before act 1 of troupe 0.', catches: ['Forgets the rules between troupes'] },
    { name: 'Two rules between the same troupes', in: { teams: [0, 0, -1, -1, 1], rules: [[0, 4], [1, 4], [2, 3], [3, 4]] }, breaks: 'Counting troupe 0 once among those that troupe 1 waits for, but taking it off twice. Then act 4 is set free before act 3.', catches: ['Counts a troupe once but takes it off twice'] },
    { name: 'The same rule twice', in: { teams: [0, -1, -1, 1], rules: [[0, 3], [0, 3], [1, 2], [2, 3]] }, breaks: 'Counting a repeated rule once and taking it off twice. Act 3 then seems to be free before act 2 is placed.', catches: ['Counts a troupe once but takes it off twice'] },
    { name: 'Large, by chance', size: 2000, make: 'random', breaks: 'Sorting only the acts. In a mixture of 200 troupes the acts of one troupe come out far apart.', catches: ['Sorts only the acts'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Going through all rules again for every free troupe and every act: 50,000 times 100,000 steps.', catches: ['one-after-the-other', 'Sorts only the acts'] },
    { name: 'Largest size, a chain of pairs', size: 50000, make: 'worst', want: ({ teams }) => range(0, teams.length).reverse(), breaks: 'Walking along the rules by recursion. Every act waits for the one behind it, 50,000 in a row.', catches: ['one-after-the-other', 'Lets a troupe wait for itself'] },
    { name: 'Largest size, 1,000 troupes in turn', size: 50000, make: (r, n, many = Math.min(1000, n >> 1)) => ({ teams: range(0, n).map((x) => n - 1 - (x % many)), rules: range(1, n).map((x) => [x - 1, x]) }), want: () => [], breaks: 'Testing only the acts for circles. They form one long row, but after 1,000 acts it is the turn of the first troupe again.', catches: ['Overlooks a circle between the troupes'] },
    { name: 'Largest size, one troupe in a ring', size: 50000, make: (r, n) => ({ teams: Array(n).fill(0), rules: range(0, n).map((x) => [x, x + 1 < n ? x + 1 : 1]) }), want: () => [], breaks: 'Testing only the troupes for circles. There is one troupe, but its act 1 waits for the last act. So only act 0 can be placed.', catches: ['Gives back a part when acts run in a circle'] },
  ],
  random(r, n = r.int(1, 7)) {
    const few = n <= 7, k = few ? r.int(1, Math.min(3, n)) : Math.ceil(n / 10)
    const teams = r.list(n, () => (r.chance(0.25) ? -1 : r.int(0, k - 1))), block = blocksOf(teams)
    // A programme that fits is thrown first. The rules follow it, in small inputs not always.
    const rank = new Map(r.shuffle([...new Set(block)]).map((b, i) => [b, i])), key = teams.map((_, x) => rank.get(block[x]) + r.int(0, 999999) / 1e6)
    const rules = n < 2 ? [] : r.list(few ? r.int(0, Math.min(8, 2 * n - 2)) : 2 * n, () => {
      const a = r.int(0, n - 1), b = (a + r.int(1, n - 1)) % n
      return (key[a] < key[b] || (key[a] === key[b] && a < b)) !== (few && r.chance(0.12)) ? [a, b] : [b, a]
    })
    return { teams, rules }
  },
  worst: (n) => ({ teams: range(0, n).map((x) => x >> 1), rules: range(1, n).map((x) => [x, x - 1]) }),
  approaches: [{ code: { js: `
function sortByRules(count, arrows) {
  const next = Array.from({ length: count }, () => []), waits = Array(count).fill(0);
  for (const [a, b] of arrows) {
    next[a].push(b);
    waits[b]++;
  }
  const order = [];
  for (let x = 0; x < count; x++) if (waits[x] === 0) order.push(x);
  for (let i = 0; i < order.length; i++) {
    for (const y of next[order[i]]) if (--waits[y] === 0) order.push(y);
  }
  return order;
}

function orderWithTeams(teams, rules) {
  const n = teams.length;
  const block = teams.map((t, x) => (t >= 0 ? t : n + x));           //@ alone
  const between = rules.filter(([a, b]) => block[a] !== block[b])    //@ lift
    .map(([a, b]) => [block[a], block[b]]);                          //@ lift

  const acts = sortByRules(n, rules);                                //@ acts
  const blocks = sortByRules(2 * n, between);                        //@ blocks
  if (acts.length < n || blocks.length < 2 * n) return [];           //@ none

  const members = Array.from({ length: 2 * n }, () => []);
  for (const x of acts) members[block[x]].push(x);                   //@ deal
  const order = [];
  for (const b of blocks) for (const x of members[b]) order.push(x); //@ end
  return order;                                                      //@ end
}
` } }],
}
