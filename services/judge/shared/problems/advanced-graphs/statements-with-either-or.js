// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs, last = 'and') => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} ${last} ${xs.at(-1)}` : String(xs[0]))
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const granted = (plan, wish) => plan[Math.abs(wish) - 1] === (wish > 0 ? 1 : 0)
const suits = (plan, [a, b]) => granted(plan, a) || granted(plan, b)
export default {
  level: 'very hard',
  call: {
    name: 'arrangeWindows',
    takes: {
      n: { type: 'int', label: 'Windows', min: 1, max: 10000, most: 4 },
      wishes: { type: 'int[][]', label: 'Guests, two wishes each', min: -10000, max: 10000, least: 0, upTo: 20000, most: 6 },
    },
    gives: 'int[]',
    valid({ n, wishes }) {
      if (wishes.some((w) => w.length !== 2)) return 'Each guest names two wishes, such as [2, -1].'
      if (wishes.some(([a, b]) => !a || !b)) return 'Windows are counted from 1. A wish is 1 or more for open, -1 or less for shut.'
      const far = wishes.flat().find((w) => Math.abs(w) > n)
      if (far !== undefined) return `There is no window ${Math.abs(far)}. The last one is ${n}.`
    },
  },
  same: (got, want, { n, wishes }) => Array.isArray(got) && (want.length ? got.length === n && got.every((x) => x === 0 || x === 1) && wishes.every((w) => suits(got, w)) : got.length === 0),
  examples: [
    { in: { n: 3, wishes: [[2, -1], [1, 3], [-3, -2], [-1, -2]] }, out: [0, 0, 1], why: 'With only window 3 open, the first and the last guest are glad that 1 is shut, the second that 3 is open, the third that 2 is shut.' },
    { in: { n: 2, wishes: [[1, 2], [-1, 2], [1, -2], [-1, -2]] }, out: [], why: 'The two windows can stand in four ways, and in each of them another guest gets neither wish.' },
    { in: { n: 4, wishes: [[4, -2], [-4, -3], [1, 1], [2, 3]] }, out: [1, 1, 0, 1], why: 'The third guest names window 1 twice, so it has to be open. Then [1, 0, 1, 0] is right as well.' },
  ],
  hidden: [
    { name: 'Nobody has a wish', in: { n: 3, wishes: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One window has to be shut', in: { n: 1, wishes: [[-1, -1]] }, breaks: 'Code that never tries a window shut after open has failed.', catches: ['Never tries a window shut after open has failed'] },
    { name: 'One window, open and shut', in: { n: 1, wishes: [[1, 1], [-1, -1]] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'A guest who is always content', in: { n: 2, wishes: [[1, -1], [-2, -2]] }, breaks: 'Code that never tries a window shut after open has failed.', catches: ['Never tries a window shut after open has failed'] },
    { name: 'Not both open', in: { n: 2, wishes: [[-1, -2]] }, breaks: 'Code that decides each window on its own, without telling the others.', catches: ['Decides each window on its own, without telling the others'] },
    { name: 'The last window shuts the first', in: { n: 3, wishes: [[-3, -1], [3, 3], [2, 1]] }, breaks: 'Code that grants each guest the first wish that is still possible.', catches: ['Grants each guest the first wish that is still possible', 'Never tries a window shut after open has failed', 'Draws only one of the two arrows for each guest'] },
    { name: 'Exactly one of two', in: { n: 3, wishes: [[1, 2], [-1, -2], [-2, 3], [-3, 2]] }, breaks: 'Code that decides each window on its own, without telling the others.', catches: ['Decides each window on its own, without telling the others'] },
    { name: 'All alike, and one shut', in: { n: 4, wishes: [[-1, 2], [-2, 3], [-3, 4], [-4, 1], [-3, -3]] }, breaks: 'Code that never tries a window shut after open has failed.', catches: ['Never tries a window shut after open has failed'] },
    { name: 'A long chain with a bad end', in: { n: 4, wishes: [[-1, 2], [-2, 3], [-3, 4], [-4, -1], [1, 4], [1, -3]] }, breaks: 'Code that never tries a window shut after open has failed.', catches: ['Never tries a window shut after open has failed'] },
    { name: 'All alike, but one open and one shut', in: { n: 4, wishes: [[-1, 2], [-2, 3], [-3, 4], [-4, 1], [-3, -3], [1, 1]] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Random, size 10,000', size: 10000, make: 'random', breaks: 'Ways that are right but too slow. “Try every plan for the night” runs out of time here.', catches: ['try-every-plan', 'Grants each guest the first wish that is still possible', 'Draws only one of the two arrows for each guest'] },
    { name: 'Hardest, size 10,000', size: 10000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Decide one window and follow what it forces” runs out of time here in Python.', catches: ['decide-and-follow: python', 'Never tries a window shut after open has failed'], near: ['decide-and-follow: js, java, cpp'] },
  ],
  random(r, n) {
    const size = n || r.int(1, 4), sign = (x) => (r.chance(0.5) ? x : -x), wish = () => sign(r.int(1, size))
    if (!n) return { n: size, wishes: r.list(r.int(0, 6), () => [wish(), wish()]) }
    // With a plan in mind, so that there is an answer
    const plan = r.ints(n, 0, 1), wishes = []
    while (wishes.length < 2 * n) { const w = [wish(), wish()]; if (suits(plan, w)) wishes.push(w) }
    return { n, wishes }
  },
  worst(n) {
    const wishes = upTo(n - 1).map((i) => [-(i + 1), i + 2])
    for (let i = 1; i + 2 <= n; i++) wishes.push([-i, i + 2])
    wishes.push([-n, -n])
    return { n, wishes }
  },
  approaches: [{ code: { js: `
function arrangeWindows(n, wishes) {
  // 0, 2, 4 … for open, 1, 3, 5 … for shut
  const point = (wish) => 2 * Math.abs(wish) - (wish > 0 ? 2 : 1);
  const follows = Array.from({ length: 2 * n }, () => []);
  for (const [a, b] of wishes) {
    follows[point(a) ^ 1].push(point(b));      //@ arrows
    follows[point(b) ^ 1].push(point(a));      //@ arrows
  }

  const order = [], seen = Array(2 * n).fill(false);
  for (let start = 0; start < 2 * n; start++) {
    const stack = [start];
    while (stack.length > 0) {
      const v = stack.pop();
      if (v < 0) {
        order.push(~v);                        //@ close
      } else if (!seen[v]) {                   //@ walk
        seen[v] = true;                        //@ walk
        stack.push(~v);                        // comes up again when v is done
        for (const w of follows[v]) if (!seen[w]) stack.push(w);
      }
    }
  }

  const group = Array(2 * n).fill(0);
  let count = 0;
  for (const start of order.reverse()) {       //@ group
    if (group[start]) continue;
    group[start] = ++count;
    const stack = [start];
    while (stack.length > 0) {
      const v = stack.pop();
      for (const w of follows[v ^ 1]) {        // so the opposite of w leads to v
        if (group[w ^ 1]) continue;
        group[w ^ 1] = count;                  //@ group
        stack.push(w ^ 1);
      }
    }
  }

  const answer = [];
  for (let v = 0; v < 2 * n; v += 2) {
    if (group[v] === group[v + 1]) return [];  //@ clash
    answer.push(group[v] > group[v + 1] ? 1 : 0);   //@ choose
  }
  return answer;
}
` } }],
}
