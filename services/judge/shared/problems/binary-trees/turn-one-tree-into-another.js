// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
function across(cells) {
  const kids = kidsOf(cells), out = [], open = []
  let i = 0
  while (i !== null || open.length) {
    while (i !== null) { open.push(i); i = kids[i][0] }
    const top = open.pop()
    out.push(top)
    i = kids[top][1]
  }
  return out
}
function seated(cells) { const out = [...cells]; across(cells).forEach((i, k) => { out[i] = k + 1 }); return out }
function team(cells) {
  const n = cells.filter((v) => v !== null).length, t = { n, left: Array(n + 1).fill(0), right: Array(n + 1).fill(0), boss: Array(n + 1).fill(0), top: cells[0] }
  kidsOf(cells).forEach(([a, b], i) => { if (a !== null) { t.left[cells[i]] = cells[a]; t.boss[cells[a]] = cells[i] } if (b !== null) { t.right[cells[i]] = cells[b]; t.boss[cells[b]] = cells[i] } })
  return t
}
function rise(t, v) {
  const p = t.boss[v], g = t.boss[p]
  if (!p) return false
  if (t.left[p] === v) { const inner = t.right[v]; t.left[p] = inner; if (inner) t.boss[inner] = p; t.right[v] = p } else { const inner = t.left[v]; t.right[p] = inner; if (inner) t.boss[inner] = p; t.left[v] = p }
  t.boss[p] = v
  t.boss[v] = g
  if (!g) t.top = v
  else if (t.left[g] === p) t.left[g] = v
  else t.right[g] = v
  return true
}
const chain = (n, side) => { const out = [0]; for (let i = 1; i < n; i++) out.push(...(side(i) ? [null, 0] : i < n - 1 ? [0, null] : [0])); return out }
export default {
  level: 'hard',
  sections: ['search-trees'],
  call: {
    name: 'promote',
    takes: {
      now: { type: 'tree', label: 'Team now, level by level', min: 1, max: 100000, least: 1, upTo: 100000, most: 8 },
      plan: { type: 'tree', label: 'The plan, level by level', min: 1, max: 100000, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'int[]',
    valid({ now, plan }) {
      for (const cells of [now, plan]) if (across(cells).some((i, k) => cells[i] !== k + 1)) return 'In both teams the seats from left to right have to be 1, 2, 3 and so on.'
      return now.filter((v) => v !== null).length === plan.filter((v) => v !== null).length ? undefined : 'Both teams need the same number of people.'
    },
  },
  same(got, want, { now, plan }) {
    const t = team(now), goal = team(plan)
    if (!Array.isArray(got) || got.length > 2 * t.n) return false
    for (const v of got) if (!Number.isInteger(v) || v < 1 || v > t.n || !rise(t, v)) return false
    return t.top === goal.top && t.left.every((x, v) => x === goal.left[v] && t.right[v] === goal.right[v])
  },
  examples: [
    { in: { now: [5, 2, null, 1, 4, null, null, 3], plan: [4, 3, 5, 1, null, null, null, null, 2] }, out: [2, 1, 4, 3, 3, 3, 4], why: 'After 2, 1, 4 and 3 have risen, 1 is at the top, and below it follow 2, 3, 4 and 5, each on the right. Then 3 rises twice and 4 once. That makes 7 promotions, and 10 are allowed.' },
    { in: { now: [1, null, 2], plan: [2, 1] }, out: [2], why: '2 rises over 1. The boss 1 now sits on the left of 2.' },
    { in: { now: [2, 1, 3], plan: [2, 1, 3] }, out: [], why: 'Nothing has to change. With [1, 2] the list would be longer, but right as well.' },
  ],
  hidden: [
    { name: 'One person', in: { now: [1], plan: [1] }, breaks: 'Promoting somebody in any case. Nobody has a boss here, so the list must be empty.' },
    { name: 'A line that turns over', in: { now: [3, 2, null, 1], plan: [1, null, 2, null, 3] }, breaks: 'Going on to the right after the first promotion. Then 1 still hangs on the left of 2.', catches: ['Looks only once at each place'] },
    { name: 'The way back', in: { now: [1, null, 2, null, 3, null, 4], plan: [4, 3, null, 2, null, 1] }, breaks: 'Taking the turns of the plan in the order in which they were found. The last one has to be undone first.', catches: ['Goes back in the same order', 'Promotes the same people on the way back'] },
    { name: 'From one end to the other', in: { now: [1, null, 2, null, 3, null, 4, null, 5, null, 6], plan: [6, 5, null, 4, null, 3, null, 2, null, 1] }, breaks: 'Bringing each boss of the plan to its place from the top down. That takes 5 + 4 + 3 + 2 + 1 promotions, and only 12 are allowed.', catches: ['Brings up one boss after the other'] },
    { name: 'A group that changes the boss', in: { now: [4, 1, null, null, 3, 2], plan: [2, 1, 4, null, null, 3] }, breaks: 'Forgetting the group in between. 3 and 2 hang on the right of 1, and when 1 rises they go over to 4.', catches: ['Looks only once at each place', 'Promotes the same people on the way back'] },
    { name: 'Two full levels below the top', in: { now: [4, 2, 6, 1, 3, 5, 7], plan: [7, 5, null, 3, 6, 1, 4, null, null, null, 2] }, breaks: 'Naming the one who rose instead of the one who went down when you take a promotion back.', catches: ['Promotes the same people on the way back', 'Looks only once at each place'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Starting at the top again after every promotion. The line gets longer and longer, and most of the time goes into walking along it.', catches: ['Goes back in the same order', 'Looks only once at each place'] },
    { name: 'Largest size, no promotion to spare', size: 100000, make: (r, n) => ({ now: seated(chain(n, () => false)), plan: seated(chain(n, (i) => i > n >> 1)) }), breaks: 'Wasting promotions. Combing these two teams takes 199,998 promotions, and 200,000 are allowed. There is no room for a detour.', catches: ['Brings up one boss after the other'] },
    { name: 'Largest size, zigzag to zigzag', size: 100000, make: (r, n) => ({ now: seated(chain(n, (i) => i % 2)), plan: seated(chain(n, (i) => i % 2 === 0)) }), breaks: 'A recursion. Both teams have 100,000 levels, and every second person has the group on the other side.', catches: ['Goes back in the same order', 'Promotes the same people on the way back', 'Looks only once at each place'] },
    { name: 'Largest size, line to full levels', size: 100000, make: (r, n) => ({ now: seated(chain(n, () => true)), plan: seated(Array(n).fill(0)) }), breaks: 'Bringing up the middle, then the middle of both halves and so on. For 17 levels that is about 50,000 promotions each time.', catches: ['Brings up one boss after the other', 'Goes back in the same order'] },
  ],
  random: (r, n = r.int(1, 7)) => ({ now: seated(r.tree(n, 0, 0)), plan: seated(r.tree(n, 0, 0)) }),
  worst: (n) => ({ now: seated(chain(n, () => false)), plan: seated(chain(n, () => false)) }),
  approaches: [{ code: { js: `
function promote(now, plan) {
  function read(top) {
    const turns = [], pile = [[top, 0]];
    while (pile.length > 0) {
      const [person, over] = pile.pop();               //@ take
      if (over > 0) turns.push([person.value, over]);  //@ note
      if (person.right) pile.push([person.right, over]); //@ right
      if (person.left) pile.push([person.left, person.value]); //@ left
    }
    return turns;
  }
  const steps = read(now).map(([person]) => person);   //@ team
  const back = read(plan).map(([, over]) => over);     //@ plan
  return steps.concat(back.reverse());                 //@ back end
}
` } }],
}
