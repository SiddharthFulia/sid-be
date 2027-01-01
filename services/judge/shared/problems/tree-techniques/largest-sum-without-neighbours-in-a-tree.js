// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function school(teacher) {
  const pupils = teacher.map(() => []), first = teacher.indexOf(-1), order = first < 0 ? [] : [first]
  teacher.forEach((t, i) => pupils[t]?.push(i))
  for (let i = 0; i < order.length; i++) order.push(...pupils[order[i]])
  const group = (v) => [v, ...pupils[v].flatMap(group)]
  return { pupils, first, order, group, tree: (tone = {}, notes) => ({ cells: range(0, teacher.length), kids: pupils, root: first, tone, ...(notes ? { notes } : {}) }) }
}
export default {
  level: 'medium',
  sections: ['binary-trees', 'dp-advanced'],
  call: {
    name: 'bestEvening',
    takes: {
      teacher: { type: 'int[]', label: 'Teacher of each magician', min: -1, max: 49999, least: 1, upTo: 50000, most: 8 },
      applause: { type: 'int[]', label: 'Applause for each magician', min: 0, max: 1000, least: 1, upTo: 50000, most: 8 },
    },
    gives: 'int',
    valid({ teacher, applause }) {
      if (teacher.length !== applause.length) return 'Both lists need one entry for each magician.'
      if (teacher.filter((t) => t === -1).length !== 1) return 'Exactly one magician has no teacher. Write -1 there.'
      if (teacher.some((t) => t >= teacher.length)) return `The magicians have the numbers 0 to ${teacher.length - 1}.`
      if (school(teacher).order.length < teacher.length) return 'Some magicians have learned from each other in a circle. Everybody has to lead back to the founder.'
      return undefined
    },
  },
  examples: [
    { in: { teacher: [2, 0, -1, 4, 0, 2, 4], applause: [6, 4, 8, 5, 9, 3, 6] }, out: 23, why: 'Magicians 2, 1, 3 and 6 bring 8 + 4 + 5 + 6 = 23. Magician 4 has the most applause of all and stays at home.' },
    { in: { teacher: [1, 3, 0, -1], applause: [2, 1, 9, 9] }, out: 18, why: 'The founder 3 and magician 2 at the other end. The two between them both stay at home.' },
    { in: { teacher: [-1, 0, 0, 0], applause: [7, 3, 2, 4] }, out: 9, why: 'Three pupils of the same teacher may come together: 3 + 2 + 4 is more than the 7 of the founder.' },
  ],
  cases: [
    { name: 'Only the founder', in: { teacher: [-1], applause: [6] } },
    { name: 'Founder and one pupil', in: { teacher: [1, -1], applause: [5, 4] } },
    { name: 'No applause for anybody', in: { teacher: [-1, 0, 0, 1], applause: [0, 0, 0, 0] } },
    { name: 'Everybody brings the same', in: { teacher: [-1, 0, 1, 2, 3, 4, 5], applause: [5, 5, 5, 5, 5, 5, 5] } },
    { name: 'The founder outweighs all pupils', in: { teacher: [3, 3, 3, -1, 3], applause: [2, 3, 1, 9, 2] } },
    { name: 'Two stay at home twice', in: { teacher: [-1, 0, 1, 2, 3, 4, 5], applause: [9, 1, 1, 9, 1, 2, 9] } },
    { name: 'A better pupil below each teacher', in: { teacher: [-1, 0, 0, 1, 2, 3, 4], applause: [1, 5, 4, 6, 6, 9, 3] } },
    { name: 'Most applause possible', in: { teacher: [-1, 0, 0, 1, 1, 2, 2], applause: [1000, 1000, 1000, 1000, 1000, 1000, 1000] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const small = n === undefined, count = small ? r.int(1, 8) : n, near = r.chance(0.5), names = r.shuffle(range(0, count)), teacher = Array(count).fill(-1)
    for (let i = 1; i < count; i++) teacher[names[i]] = names[r.int(near ? Math.max(0, i - 3) : 0, i - 1)]
    return { teacher, applause: r.list(count, () => r.int(0, small ? 9 : 1000)) }
  },
  worst: (n) => ({ teacher: range(-1, n - 1), applause: range(0, n).map((i) => (i * 37) % 101) }),
  approaches: [{ code: { js: `
function bestEvening(teacher, applause) {
  const pupils = teacher.map(() => []);
  teacher.forEach((t, i) => { if (t >= 0) pupils[t].push(i); });
  const order = [teacher.indexOf(-1)];
  for (let i = 0; i < order.length; i++) {
    for (const p of pupils[order[i]]) order.push(p);
  }

  const on = [...applause], off = teacher.map(() => 0);   //@ begin
  for (let i = order.length - 1; i > 0; i--) {
    const v = order[i], t = teacher[v];
    on[t] += off[v];                                //@ on
    off[t] += Math.max(on[v], off[v]);              //@ off
  }
  return Math.max(on[order[0]], off[order[0]]);     //@ end
}
` } }],
}
