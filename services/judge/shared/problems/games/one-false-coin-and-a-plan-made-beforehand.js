// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const mostCoins = (k) => (3 ** k - 3) / 2
const leastWeighings = (n) => { let k = 1; while (mostCoins(k) < n) k++; return k }
const digits = (x, k) => x.toString(3).padStart(k, '0')
const turned = (row, t) => [...row].map((d) => (Number(d) + t) % 3).join('')
const planOf = (rows, k) => upTo(rows.length ? k : 0).map((w) => rows.map((r) => '-LR'[r[w]]).join(''))
const SPECIAL = [[], ['001', '012', '102', '221'], ['012', '102', '220', '111', '221']]
function groupsOf(n, k) {
  if (n < 3 || n > mostCoins(k)) return []
  const long = (t) => t + t[2].repeat(k - 3), out = n % 3 ? [SPECIAL[n % 3].map(long)] : [], used = n % 3 ? [long('001'), long('012')] : []
  for (let x = 1, have = out.flat().length; have < n; x++) { const row = digits(x, k); if (x.toString(3)[0] === '1' && !used.includes(row)) { out.push([0, 1, 2].map((t) => turned(row, t))); have += 3 } }
  return out
}
function holds(plan, n, k) {
  if (!Array.isArray(plan) || !plan.length || plan.length > k) return false
  for (const t of plan) { if (typeof t !== 'string' || t.length !== n || /[^LR-]/.test(t) || t.split('L').length !== t.split('R').length) return false }
  const level = '-'.repeat(plan.length), seen = new Set()
  for (let i = 0; i < n; i++) {
    const heavy = plan.map((t) => t[i]).join(''), light = [...heavy].map((c) => (c === 'L' ? 'R' : c === 'R' ? 'L' : c)).join('')
    if (heavy === level || seen.has(heavy) || seen.has(light)) return false
    seen.add(heavy); seen.add(light)
  }
  return true
}
export default {
  level: 'very hard',
  sections: ['numbers', 'number-theory'],
  call: {
    name: 'weighingPlan',
    takes: {
      coins: { type: 'int', label: 'Number of coins', min: 1, max: 10000, most: 10 },
      weighings: { type: 'int', label: 'Weighings allowed', min: 1, max: 9, most: 5 },
    },
    gives: 'string[]',
  },
  examples: [
    { in: { coins: 7, weighings: 3 }, out: ['--LR-LR', '-L-RLR-', 'LRRL-LR'], why: 'If coin 3 is too heavy, the right side goes down twice and then the left one. If it is too light, it is the other way round. The 14 cases all give different results.' },
    { in: { coins: 3, weighings: 2 }, out: ['-LR', 'LR-'], why: 'If only the first weighing is level, coin 0 is false. If only the second one is, it is coin 2. Otherwise it is coin 1. The side that goes down tells whether it is too heavy or too light.' },
    { in: { coins: 4, weighings: 2 }, out: [], why: 'There are 8 cases, and two weighings have 9 possible results. Without equal numbers in the pans it would just work. But then all 8 results are needed, and in each weighing 3 coins lie on the pans, which cannot be halved.' },
  ],
  same: (got, want, { coins, weighings }) => (want.length ? holds(got, coins, weighings) : Array.isArray(got) && got.length === 0),
  hidden: [
    { name: 'One coin alone', in: { coins: 1, weighings: 1 }, breaks: 'Saying that a single coin needs no plan. It must be the false one, but nobody can say whether it is too light or too heavy.', catches: ['Promises one coin too many'] },
    { name: 'Two coins', in: { coins: 2, weighings: 4 }, breaks: 'Trusting in many weighings. One coin against the other always shows the same, and nobody knows which of them is right.', catches: ['Leaves the rest on the table'] },
    { name: 'One weighing', in: { coins: 3, weighings: 1 }, breaks: 'Planning more weighings than allowed. One weighing has three results, and three coins make six cases.', catches: ['Does not look how many weighings are allowed'] },
    { name: 'Five coins', in: { coins: 5, weighings: 3 }, breaks: 'Treating the coins in groups of three only. Two are left over, and they cannot both stay on the table.', catches: ['Leaves the rest on the table', 'Knows only multiples of three'] },
    { name: 'Nine coins', in: { coins: 9, weighings: 3 }, breaks: 'Two coins with mirrored rows. If one of them is too heavy, it looks just as if the other one were too light.', catches: ['Gives two coins mirrored rows'] },
    { name: 'Eleven coins', in: { coins: 11, weighings: 3 }, breaks: 'Forgetting that the pans need equal numbers. Almost all rows are in use here, so there is little choice.', catches: ['Forgets to level the pans', 'Knows only multiples of three'] },
    { name: 'More weighings than needed', in: { coins: 8, weighings: 4 }, breaks: 'A plan that fits only for the largest number of coins. With few coins most rows stay free.', catches: ['Leaves the rest on the table', 'Knows only multiples of three'] },
    { name: 'The most coins for four weighings', size: 39, make: (r, n) => ({ coins: n, weighings: leastWeighings(n) }), want: ({ coins: n, weighings: k }) => planOf(groupsOf(n, k).flat(), k), breaks: 'Giving up one coin too early. With four weighings 39 coins are possible, and no more.', catches: ['Gives up at the largest number'] },
    { name: 'One coin too many for four weighings', size: 40, make: (r, n) => ({ coins: n, weighings: leastWeighings(n) - 1 }), want: () => [], breaks: 'Counting only the results. 80 cases and 81 results seem to fit, but then 27 coins would have to lie on the pans in each weighing.', catches: ['give-rows-one-by-one', 'Promises one coin too many', 'Does not look how many weighings are allowed'] },
    { name: 'The most coins for five weighings', size: 120, make: (r, n) => ({ coins: n, weighings: leastWeighings(n) }), want: ({ coins: n, weighings: k }) => planOf(groupsOf(n, k).flat(), k), breaks: 'Two coins with the same results. All pairs of mirrored results but one are in use here.', catches: ['give-rows-one-by-one', 'Gives up at the largest number', 'Forgets to level the pans'] },
    { name: 'Two coins below the most', size: 9838, make: (r, n) => ({ coins: n, weighings: leastWeighings(n) }), want: ({ coins: n, weighings: k }) => planOf(groupsOf(n, k).flat(), k), breaks: 'Special rows that lie in more than two groups of three. Then too few whole groups are left for the other coins.', catches: ['give-rows-one-by-one', 'Leaves the rest on the table', 'Knows only multiples of three'] },
    { name: 'One coin below the most', size: 9839, make: (r, n) => ({ coins: n, weighings: leastWeighings(n) }), want: ({ coins: n, weighings: k }) => planOf(groupsOf(n, k).flat(), k), breaks: 'Special rows that lie in more than two groups of three. Five coins are left over here, and one whole group less.', catches: ['give-rows-one-by-one', 'Leaves the rest on the table', 'Knows only multiples of three'] },
    { name: 'The most coins for nine weighings', size: 9840, make: 'worst', want: ({ coins: n, weighings: k }) => planOf(groupsOf(n, k).flat(), k), breaks: 'Trying rows one after the other. There are 9,841 pairs of rows, and the one that has to stay free must be the right one.', catches: ['give-rows-one-by-one', 'Gives up at the largest number'] },
    { name: 'Ten thousand coins', size: 10000, make: (r, n) => ({ coins: n, weighings: Math.min(9, leastWeighings(n)) }), want: ({ coins: n, weighings: k }) => planOf(groupsOf(n, k).flat(), k), breaks: 'Using a tenth weighing. Nine are not enough for 10,000 coins, so the answer is an empty list.', catches: ['Does not look how many weighings are allowed'] },
  ],
  random: (r, n) => (n ? { coins: n, weighings: Math.min(9, leastWeighings(n) + r.int(0, 1)) } : r.chance(0.3) ? { coins: r.int(3, 10), weighings: 4 } : r.chance(0.8) ? { coins: r.int(3, 10), weighings: 3 } : { coins: r.int(1, 10), weighings: r.int(1, 2) }),
  worst: (n) => ({ coins: Math.min(9840, n), weighings: leastWeighings(Math.min(9840, n)) }),
  approaches: [{ code: { js: `
function weighingPlan(coins, weighings) {
  if (coins < 3 || coins > (3 ** weighings - 3) / 2) return [];   //@ limit
  const special = [[], ['001', '012', '102', '221'], ['012', '102', '220', '111', '221']];
  const stretch = (row) => row + row[2].repeat(weighings - 3);
  let rows = [], used = [];   // digits: 0 table, 1 left, 2 right
  if (coins % 3) {
    rows = special[coins % 3].map(stretch);          //@ special
    used = [stretch('001'), stretch('012')];
  }
  for (let x = 1; rows.length < coins; x++) {
    const digits = x.toString(3), row = digits.padStart(weighings, '0');
    if (digits[0] !== '1' || used.includes(row)) continue;
    rows.push(row);                                  //@ first
    for (const turn of [1, 2]) {
      rows.push([...row].map((d) => (Number(d) + turn) % 3).join(''));   //@ turn
    }
  }
  const plan = [];
  for (let w = 0; w < weighings; w++) {
    plan.push(rows.map((row) => '-LR'[row[w]]).join(''));   //@ plan
  }
  return plan;
}
` } }],
}
