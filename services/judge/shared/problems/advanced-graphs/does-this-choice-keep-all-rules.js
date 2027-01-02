// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function kept(r, on) {
  const s = r.int(1, on.length), t = r.int(1, on.length), pair = [on[s - 1] ? s : -s, r.chance(0.5) ? t : -t]
  return r.chance(0.5) ? pair : [pair[1], pair[0]]
}
function broken(r, on) {
  const wrong = () => { const s = r.int(1, on.length); return on[s - 1] ? -s : s }
  return [wrong(), wrong()]
}
export default {
  level: 'easy',
  sections: ['bits'],
  call: {
    name: 'firstBrokenRule',
    takes: {
      on: { type: 'bool[]', label: 'Is it on?', least: 1, upTo: 100000, most: 6 },
      rules: { type: 'int[][]', label: 'Rules', min: -100000, max: 100000, least: 0, upTo: 100000, most: 8 },
    },
    gives: 'int',
    valid({ on, rules }) {
      for (const rule of rules) {
        if (rule.length !== 2) return 'Each rule needs two halves, such as [-4, 2].'
        for (const x of rule) if (x === 0 || Math.abs(x) > on.length) return `There is no switch ${Math.abs(x)}. They have the numbers 1 to ${on.length}.`
      }
    },
  },
  examples: [
    { in: { on: [true, false, true, true, false], rules: [[2, 4], [-5, 1], [-1, 3], [5, -2], [-4, 2], [5, 5]] }, out: 5, why: 'Rule 5 wants switch 4 off or switch 2 on. But 4 is on and 2 is off, so neither half is true. Rule 6 is broken as well, but it comes later.' },
    { in: { on: [false, true, true], rules: [[3, 2], [1, -1], [-1, 3]] }, out: 0, why: 'In rule 1 both halves are true, and that is fine. Rule 2 is always kept: switch 1 is on or off.' },
    { in: { on: [false, true], rules: [[-2, -2], [1, 2]] }, out: 1, why: 'Rule 1 says twice that switch 2 is off. It is on, so the rule is broken.' },
  ],
  hidden: [
    { name: 'No rule at all', in: { on: [false], rules: [] }, breaks: 'Code that looks at the first rule without asking. Without rules nothing can be broken.' },
    { name: 'The very first rule', in: { on: [false, false, true], rules: [[1, 2], [3, 1]] }, breaks: 'Counting rules from 0. Then this would be the same answer as “all kept”.', catches: ['Counts the rules from 0'] },
    { name: 'Both halves are true', in: { on: [true, true, false], rules: [[1, 2], [-3, 2], [-3, -3]] }, breaks: 'Asking for exactly one true half. In all three rules both are true.', catches: ['Wants exactly one half to be true'] },
    { name: 'Only one half is true', in: { on: [false, true, false, true], rules: [[1, 2], [4, 3], [-4, -3]] }, breaks: 'Asking for both halves. In each rule only one is true, and that is enough.', catches: ['Wants both halves to be true'] },
    { name: 'The sign decides', in: { on: [true, false, true], rules: [[-2, 2], [-2, -3], [3, -1], [-1, -3]] }, breaks: 'Forgetting the minus. With -2 and -3 the rule asks for switches that are off.', catches: ['Overlooks the minus'] },
    { name: 'The same switch twice', in: { on: [true, false, true], rules: [[1, 1], [2, 2], [-3, -3]] }, breaks: 'Taking a rule with the same switch twice for one that is always kept. `[2, 2]` says that 2 has to be on.', catches: ['Skips rules with one switch only'] },
    { name: 'Three broken rules', in: { on: [false, true, false, false], rules: [[2, 4], [4, 3], [-2, 2], [1, -2], [4, 1]] }, breaks: 'Going on after the first hit and keeping the last one, or counting how many are broken.', catches: ['Returns the last broken rule', 'Returns how many are broken'] },
    { name: 'The last switch', in: { on: [false, false, false, true], rules: [[4, 1], [-3, 4], [3, -4]] }, breaks: 'Looking one place too far in the list. Switch 4 stands at place 3.', catches: ['Looks one place too far'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => { const on = r.list(n, () => r.chance(0.5)); return { on, rules: [...r.list(n - 9, () => kept(r, on)), ...r.list(9, () => broken(r, on))] } }, want: ({ rules }) => rules.length - 8, breaks: 'Searching the switches for each rule. And only the ninth rule from the end is the first one that is broken.', catches: ['Wants exactly one half to be true', 'Returns the last broken rule'] },
    { name: 'Largest size, all are kept', size: 100000, make: (r, n) => { const on = r.list(n, () => r.chance(0.5)); return { on, rules: r.list(n, () => kept(r, on)) } }, want: () => 0, breaks: 'Asking for too much. In about half of these rules both halves are true, in the others only one is.', catches: ['Wants both halves to be true', 'Overlooks the minus'] },
    { name: 'Largest size, only the last one', size: 100000, make: (r, n) => { const on = r.list(n, () => r.chance(0.5)); on[n - 1] = false; on[0] = true; return { on, rules: [...r.list(n - 2, () => kept(r, on)), [-n, 1], [n, n]] } }, want: ({ rules }) => rules.length, breaks: 'Stopping one rule too early, or counting from 0.', catches: ['Counts the rules from 0', 'Skips rules with one switch only'] },
  ],
  random(r, n) {
    const size = n ?? r.int(1, 5), on = r.list(size, () => r.chance(0.5)), half = () => (r.chance(0.5) ? 1 : -1) * r.int(1, size)
    return { on, rules: r.list(n ?? r.int(0, 7), () => (n || r.chance(0.5) ? kept(r, on) : [half(), half()])) }
  },
  worst: (n) => ({ on: Array(n).fill(true), rules: upTo(n).map((i) => [-1 - i, n - i]) }),
  approaches: [{ code: { js: `
function firstBrokenRule(on, rules) {
  const holds = Array(2 * on.length).fill(false);
  for (let s = 0; s < on.length; s++) {
    holds[2 * s] = on[s];                      //@ table
    holds[2 * s + 1] = !on[s];                 //@ table
  }
  const code = (half) => 2 * (Math.abs(half) - 1) + (half < 0 ? 1 : 0);

  for (let i = 0; i < rules.length; i++) {
    const p = code(rules[i][0]), q = code(rules[i][1]);
    if (holds[p ^ 1] && !holds[q]) {           //@ arrow
      return i + 1;                            //@ broken
    }
  }
  return 0;                                    //@ end
}
` } }],
}
