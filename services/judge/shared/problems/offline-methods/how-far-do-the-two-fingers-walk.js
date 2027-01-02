// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function crossed(places) {
  const sorted = [...new Set([0, ...places])].sort((a, b) => a - b), rank = new Map(sorted.map((x, i) => [x, i])), change = Array(sorted.length + 1).fill(0)
  places.forEach((to, i) => { const a = rank.get(i ? places[i - 1] : 0), b = rank.get(to); change[Math.min(a, b)]++; change[Math.max(a, b)]-- })
  let now = 0, total = 0
  for (let i = 0; i + 1 < sorted.length; i++) { now += change[i]; total += now * (sorted[i + 1] - sorted[i]) }
  return total
}
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'fingerSteps',
    takes: {
      stretches: { type: 'int[][]', label: 'Stretches: [first, last]', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 7 },
    },
    gives: 'long',
    valid({ stretches }) {
      for (const s of stretches) {
        if (s.length !== 2) return 'Stretches: each one needs two places, the first and the last.'
        if (s[0] > s[1]) return `Stretches: ${s[0]} to ${s[1]} ends before it begins.`
      }
    },
  },
  examples: [
    { in: { stretches: [[3, 5], [4, 9], [7, 8], [1, 4]] }, out: 27, why: 'To the first stretch the left finger walks 3 steps and the right one 5, which makes 8. Then it is 1 + 4 = 5, then 3 + 1 = 4, and back to the last one 6 + 4 = 10. Together that is 27.' },
    { in: { stretches: [[1, 4], [3, 5], [4, 9], [7, 8]] }, out: 17, why: 'The same four stretches in another order: 5 + 3 + 5 + 4. Neither finger has to go far back now, and ten steps are saved.' },
  ],
  hidden: [
    { name: 'Nothing to walk', in: { stretches: [[0, 0]] }, breaks: 'Counting at least one step for each stretch. Both fingers lie on place 0 already.' },
    { name: 'A single place', in: { stretches: [[6, 6]] }, breaks: 'Starting to count at the first stretch. The way there from place 0 belongs to the answer, 6 steps for each finger.', catches: ['Begins at the first stretch', 'Adds the lengths of the stretches'] },
    { name: 'There and back', in: { stretches: [[5, 7], [0, 0]] }, breaks: 'Adding differences with their sign. The way back is as long as the way there and does not cancel it.', catches: ['Keeps the sign of the difference'] },
    { name: 'The left finger stays', in: { stretches: [[2, 9], [2, 3], [2, 8]] }, breaks: 'Following only the left finger. It walks 2 steps here, and the right one walks 20.', catches: ['Follows only the left finger'] },
    { name: 'Two ways of unequal length', in: { stretches: [[1, 8]] }, breaks: 'Taking the longer one of the two ways, as if time were asked. Every step counts, also when both fingers walk at once.', catches: ['Takes the longer one of the two ways'] },
    { name: 'The same stretch three times', in: { stretches: [[3, 8], [3, 8], [3, 8]] }, breaks: 'Measuring each stretch from place 0. The fingers stay where they are, so only the first one costs something.', catches: ['Goes back to the start each time'] },
    { name: 'The right finger jumps', size: 50, make: (r, n) => ({ stretches: range(0, n).map((i) => [0, i % 2 ? 1 : 1000000000]) }), want: ({ stretches: { length } }) => 1000000000 + (length - 1) * 999999999, breaks: 'A sum in 32 bits. No single way is too long for them, but the third one goes beyond.', catches: ['Adds up in 32 bits', 'Follows only the left finger', 'walk-place-by-place'] },
    { name: 'Largest size, always one further', size: 200000, make: (r, n) => ({ stretches: range(0, n).map((i) => [i, i + 10]) }), want: ({ stretches: { length } }) => 2 * length + 8, breaks: 'Adding the lengths of the stretches: each is 10 long, but next to each other they cost only 2 steps.', catches: ['Adds the lengths of the stretches', 'Goes back to the start each time'] },
    { name: 'Largest size, from end to end', size: 200000, make: (r, n) => ({ stretches: range(0, n).map((i) => (i % 2 ? [0, 0] : [1000000000, 1000000000])) }), want: ({ stretches: { length } }) => length * 2000000000, breaks: 'Walking place by place. That would be 400 trillion steps.', catches: ['walk-place-by-place', 'Adds up in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', want: ({ stretches }) => crossed(stretches.map((s) => s[0])) + crossed(stretches.map((s) => s[1])), breaks: 'Walking place by place. Without any order the fingers cross about a third of the strip each time.', catches: ['walk-place-by-place', 'Takes the longer one of the two ways'] },
  ],
  random(r, size) {
    const far = size ? 1000000000 : r.pick([4, 9])
    return { stretches: r.list(size ?? r.int(1, 7), () => { const a = r.int(0, far), b = r.int(0, far); return [Math.min(a, b), Math.max(a, b)] }) }
  },
  worst: (n) => ({ stretches: range(0, n).map((i) => (i % 2 ? [0, 500] : [500, 1000])) }),
  approaches: [{ code: { js: `
function fingerSteps(stretches) {
  let left = 0, right = 0, steps = 0;                 //@ begin
  for (const [first, last] of stretches) {            //@ next
    steps += Math.abs(first - left) + Math.abs(last - right);  //@ add
    left = first;                                     //@ move
    right = last;                                     //@ move
  }
  return steps;                                       //@ end
}
` } }],
}
