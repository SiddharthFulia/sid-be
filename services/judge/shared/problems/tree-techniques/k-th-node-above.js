// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const kidsOf = (inside) => { const kids = inside.map(() => []); inside.forEach((p, i) => { if (p >= 0) kids[p].push(i) }); return kids }
function oneOutermost(inside) {
  const kids = kidsOf(inside), seen = [inside.indexOf(-1)]
  for (let i = 0; i < seen.length; i++) seen.push(...kids[seen[i]] ?? [])
  return inside.filter((p) => p === -1).length === 1 && seen.length === inside.length
}
export default {
  level: 'medium',
  sections: ['offline-methods'],
  call: {
    name: 'foldersAbove',
    takes: {
      inside: { type: 'int[]', label: 'Each folder lies in', min: -1, max: 49999, least: 1, upTo: 50000, most: 9 },
      questions: { type: 'int[][]', label: 'Questions: folder, steps up', min: 0, max: 50000, least: 1, upTo: 50000, most: 4 },
    },
    gives: 'int[]',
    valid({ inside, questions }) {
      const n = inside.length
      if (inside.filter((p) => p === -1).length !== 1) return 'Exactly one folder is the outermost, with the entry -1.'
      if (inside.some((p) => p >= n)) return `There is no folder ${Math.max(...inside)}. The last one is ${n - 1}.`
      if (!oneOutermost(inside)) return 'Some folders lie in each other in a circle. All have to lie in the outermost one.'
      if (questions.some((q) => q.length !== 2)) return 'Each question is a folder and a number of steps.'
      if (questions.some(([v]) => v >= n)) return `Questions: the last folder is number ${n - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { inside: [7, 3, 8, -1, 2, 7, 8, 3, 0], questions: [[4, 5], [6, 3], [5, 4], [2, 0]] }, out: [3, 7, -1, 2], why: 'From 4 it goes up through 2, 8, 0, 7 to 3, that is five steps. Folder 5 has only 7 and 3 around it, so four steps are too many.' },
    { in: { inside: [1, 2, 3, 4, -1], questions: [[0, 3], [0, 4], [0, 5], [3, 1]] }, out: [3, 4, -1, 4], why: 'Each folder lies in the next one. Four steps from folder 0 just reach the outermost, the fifth leads nowhere.' },
    { in: { inside: [2, 2, -1, 0, 0], questions: [[1, 1], [3, 1], [4, 2], [2, 0]] }, out: [2, 0, 2, 2], why: 'The answers stand in the order of the questions. Zero steps from folder 2 is folder 2.' },
  ],
  cases: [
    { name: 'A single folder, many steps', in: { inside: [-1], questions: [[0, 0], [0, 1], [0, 50000]] } },
    { name: 'No steps at all', in: { inside: [1, -1, 1, 0], questions: [[3, 0], [1, 0], [2, 0]] } },
    { name: 'All in the outermost', in: { inside: [2, 2, -1, 2, 2], questions: [[0, 1], [4, 1], [3, 2], [1, 0]] } },
    { name: 'A long chain, all distances', in: { inside: range(-1, 20), questions: range(0, 22).map((k) => [20, k]) } },
    { name: 'The same folder with different steps', in: { inside: [3, 0, 1, -1, 2, 1], questions: [[4, 2], [4, 1], [4, 4], [4, 3], [4, 5]] } },
    { name: 'Seven steps, all three jumps', in: { inside: [1, 2, 3, 4, 5, 6, 7, 8, -1], questions: [[0, 7], [1, 7], [2, 7]] } },
    { name: 'Two branches of equal depth', in: { inside: [-1, 0, 0, 1, 2, 3, 4, 5, 6], questions: [[7, 2], [8, 2], [8, 3], [7, 3]] } },
    { name: 'Questions from the bottom to the top', in: { inside: [-1, 0, 1, 1, 3, 0], questions: [[4, 1], [3, 1], [2, 2], [5, 1], [1, 1]] } },
    { name: 'Only the outermost folder', in: { inside: [-1], questions: [[0, 1]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const small = n === undefined, size = small ? r.int(1, 9) : n, near = r.chance(0.7), names = r.shuffle(range(0, size)), inside = Array(size)
    for (let i = 0; i < size; i++) inside[names[i]] = i ? names[r.int(near ? Math.max(0, i - 2) : 0, i - 1)] : -1
    return { inside, questions: r.list(small ? r.int(1, 4) : n, () => [r.int(0, size - 1), small ? r.pick([0, 1, 1, 2, 2, 3, 3, 4, 5, 6]) : r.int(0, n >> 1)]) }
  },
  worst: (n) => ({ inside: range(0, n).map((i) => (i + 1 < n ? i + 1 : -1)), questions: range(0, n).map((i) => [i % 7 % n, Math.max(0, n - 4 - (i % 5))]) }),
  approaches: [{ code: { js: `
function foldersAbove(inside, questions) {
  const n = inside.length, kids = inside.map(() => []);
  for (let i = n - 1; i >= 0; i--) {
    if (inside[i] >= 0) kids[inside[i]].push(i);
  }
  const asked = inside.map(() => []);
  questions.forEach(([v], i) => asked[v].push(i));            //@ sort

  const depth = Array(n).fill(0), way = Array(n).fill(0);
  const out = Array(questions.length).fill(-1);
  const waiting = [inside.indexOf(-1)];
  while (waiting.length) {
    const v = waiting.pop();
    if (inside[v] >= 0) depth[v] = depth[inside[v]] + 1;      //@ visit
    way[depth[v]] = v;                                        //@ visit
    for (const i of asked[v]) {
      const k = questions[i][1];
      if (k <= depth[v]) {                                    //@ past
        out[i] = way[depth[v] - k];                           //@ answer
      }
    }
    for (const kid of kids[v]) waiting.push(kid);
  }
  return out;                                                 //@ end
}
` } }],
}
