// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const inOrder = (xs) => [...xs].sort((a, b) => a - b)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'penalties',
    takes: { errors: { type: 'int[]', label: 'Errors', min: -10000, max: 10000, least: 1, upTo: 100000, most: 9 } },
    gives: 'int[]',
    valid: ({ errors }) => (errors.some((x, i) => i > 0 && x < errors[i - 1]) ? 'Errors: the numbers have to be in rising order.' : undefined),
  },
  examples: [
    { in: { errors: [-7, -4, -1, 2, 4, 5] }, out: [1, 4, 16, 16, 25, 49], why: 'The smallest penalty comes from -1, in the middle of the list. 4 and -4 both give 16, and both are listed.' },
    { in: { errors: [-5, -2, -1] }, out: [1, 4, 25], why: 'With negative numbers only, the order turns around: -5 is the smallest error and has the largest square.' },
    { in: { errors: [0, 3, 10] }, out: [0, 9, 100], why: 'Without negative numbers the squares are in order from the start.' },
  ],
  cases: [
    { name: 'One board', in: { errors: [-3] } },
    { name: 'All exactly right', in: { errors: [0, 0, 0] } },
    { name: 'Same size, both signs', in: { errors: [-6, -6, 6, 6] } },
    { name: 'Only one negative', in: { errors: [-8, 1, 2, 3] } },
    { name: 'Only one positive', in: { errors: [-3, -2, -1, 9] } },
    { name: 'One, two and three digits', in: { errors: [-11, -10, -9, 2, 3] } },
    { name: 'Largest values', in: { errors: [-10000, -9999, 1, 10000] } },
    { name: 'Equal negatives', in: { errors: [-4, -4, -1] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => { const far = n > 9 ? 10000 : r.pick([4, 9, 15]), low = r.pick([-far, -far, -far, -1, -far - 5]), high = low < -far ? -1 : far; return { errors: inOrder(r.ints(n, Math.max(low, -10000), high)) } },
  worst: (n) => ({ errors: range(0, n).map((i) => Math.round(-10000 + (20000 * i) / Math.max(1, n - 1))) }),
  approaches: [{ code: { js: `
function penalties(errors) {
  const answer = Array(errors.length);               //@ begin
  let lo = 0, hi = errors.length - 1;                //@ begin
  for (let place = errors.length - 1; place >= 0; place--) {
    if (Math.abs(errors[lo]) > Math.abs(errors[hi])) {
      answer[place] = errors[lo] ** 2;               //@ left
      lo++;                                          //@ left
    } else {
      answer[place] = errors[hi] ** 2;               //@ right
      hi--;                                          //@ right
    }
  }
  return answer;                                     //@ end
}
` } }],
}
