// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const lists = (n, pairs) => { const out = Array.from({ length: n }, () => []); for (const [a, b] of pairs) out[a].push(b); return out }
function inOrder(n, rules) {
  const next = lists(n, rules), waits = Array(n).fill(0)
  for (const [, b] of rules) waits[b]++
  const line = waits.flatMap((w, i) => (w ? [] : [i]))
  for (const x of line) for (const y of next[x]) if (--waits[y] === 0) line.push(y)
  return line
}
export default {
  level: 'medium',
  call: {
    name: 'projectDays',
    takes: {
      days: { type: 'int[]', label: 'Days for each task', min: 1, max: 1000, least: 1, upTo: 50000, most: 7 },
      rules: { type: 'int[][]', label: 'Rules (first, then)', min: 0, max: 49999, least: 0, upTo: 100000, most: 10 },
    },
    gives: 'int',
    valid({ days, rules }) {
      if (rules.some((r) => r.length !== 2)) return 'Each rule needs two tasks, such as [0, 3].'
      const far = rules.flat().find((x) => x >= days.length)
      if (far !== undefined) return `There is no task ${far}. With ${days.length} ${days.length === 1 ? 'task' : 'tasks'} the last one is ${days.length - 1}.`
      if (inOrder(days.length, rules).length < days.length) return 'The rules go round in a circle, so some tasks could never begin.'
    },
  },
  examples: [
    { in: { days: [3, 2, 4, 7, 1, 2], rules: [[0, 2], [1, 2], [1, 3], [2, 4], [4, 5], [3, 5]] }, out: 11, why: 'Task 1 takes 2 days, then task 3 takes 7, then task 5 takes 2. These three cannot overlap, and everything else fits in beside them.' },
    { in: { days: [4, 9, 2], rules: [[0, 2]] }, out: 9, why: 'Task 1 needs nobody and alone takes 9 days. Tasks 0 and 2 are finished after 6.' },
    { in: { days: [1, 1, 5, 1], rules: [[3, 1], [1, 0], [2, 0]] }, out: 6, why: 'Task 0 has to wait for task 2, until day 5. That tasks 3 and 1 are ready after 2 days does not help.' },
  ],
  cases: [
    { name: 'One task', in: { days: [6], rules: [] } },
    { name: 'No rules at all', in: { days: [3, 8, 5, 8], rules: [] } },
    { name: 'One long chain', in: { days: [2, 3, 1, 4], rules: [[3, 0], [0, 2], [2, 1]] } },
    { name: 'Many short ones against one long one', in: { days: [1, 1, 1, 1, 10, 1], rules: [[0, 1], [1, 2], [2, 3], [3, 5], [4, 5]] } },
    { name: 'The same rule twice', in: { days: [2, 5, 3], rules: [[0, 1], [0, 1], [1, 2]] } },
    { name: 'One waits for all', in: { days: [4, 1, 6, 2, 3], rules: [[1, 0], [2, 0], [3, 0], [4, 0]] } },
    { name: 'A rule that changes nothing', in: { days: [3, 3, 3], rules: [[0, 1], [1, 2], [0, 2]] } },
    { name: 'Two separate halves', in: { days: [5, 5, 7, 4, 1], rules: [[0, 1], [2, 3], [3, 4]] } },
  ],
  large: [500, 50000],
  random(r, n) {
    const size = n || r.int(1, 7), mix = r.shuffle(r.list(size, (i) => i)), days = r.list(size, () => r.int(1, n ? 1000 : 9)), rules = []
    if (n) {
      const reach = Math.ceil(n / 10)
      return { days, rules: r.list(2 * n, () => { const a = r.int(0, n - 2); return [mix[a], mix[r.int(a + 1, Math.min(n - 1, a + reach))]] }) }
    }
    for (let a = 0; a < size; a++) for (let b = a + 1; b < size; b++) if (rules.length < 10 && r.chance(0.35)) rules.push([mix[a], mix[b]])
    return { days, rules: r.shuffle(rules) }
  },
  worst(n) {
    const wide = Math.max(2, Math.floor(Math.sqrt(n))), rules = []
    for (let i = 0; i < n; i++) for (const step of [0, 1]) {
      const next = (Math.floor(i / wide) + 1) * wide + ((i + step) % wide)
      if (next < n) rules.push([n - 1 - i, n - 1 - next])
    }
    return { days: Array.from({ length: n }, (_, i) => 1 + ((i * 37) % 1000)), rules }
  },
  approaches: [{ code: { js: `
function projectDays(days, rules) {
  const n = days.length;
  const later = Array.from({ length: n }, () => []);
  const waits = Array(n).fill(0);
  for (const [a, b] of rules) {
    later[a].push(b);
    waits[b]++;
  }

  const begins = Array(n).fill(0);             //@ begin
  let answer = 0;
  const line = [];
  for (let task = 0; task < n; task++) if (waits[task] === 0) line.push(task);   //@ free
  for (const task of line) {
    const end = begins[task] + days[task];     //@ turn
    answer = Math.max(answer, end);            //@ turn
    for (const other of later[task]) {
      begins[other] = Math.max(begins[other], end);   //@ tell
      waits[other]--;
      if (waits[other] === 0) line.push(other);   //@ next
    }
  }
  return answer;                               //@ end
}
` } }],
}
