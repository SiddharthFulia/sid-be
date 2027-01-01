// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) || 0
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a))
const name = (p) => `(${p[0]}, ${p[1]})`
export default {
  level: 'easy',
  call: {
    name: 'beansInBed',
    takes: {
      corners: { type: 'int[][]', label: 'The three posts', min: -10000000, max: 10000000, least: 3, upTo: 3, most: 3 },
      beans: { type: 'int[][]', label: 'Places of the beans', min: -10000000, max: 10000000, least: 1, upTo: 50000, most: 7 },
    },
    gives: 'bool[]',
    valid({ corners, beans }) {
      if ([...corners, ...beans].some((p) => p.length !== 2)) return 'Every place needs exactly two numbers, x and y.'
      if (corners.length === 3 && turn(...corners) === 0) return 'The three posts stand on one line, so there is no bed between them.'
    },
  },
  examples: [
    { in: { corners: [[1, 1], [9, 3], [3, 9]], beans: [[5, 4], [6, 6], [7, 7], [5, 1], [9, 3]] }, out: [true, true, false, false, true], why: '(6, 6) lies under the string from (9, 3) to (3, 9). (7, 7) is just beyond it, and (5, 1) lies below the lowest side. (9, 3) is a post.' },
    { in: { corners: [[2, 8], [8, 8], [5, 1]], beans: [[5, 5], [2, 5], [5, 8]] }, out: [true, false, true], why: 'These posts are named with the clock. That changes nothing about the bed.' },
    { in: { corners: [[0, 0], [6, 0], [0, 6]], beans: [[8, 0], [3, 3], [0, -1], [2, 1]] }, out: [false, true, false, true], why: '(8, 0) and (0, -1) are on a line with two posts, but past the end of the string.' },
  ],
  cases: [
    { name: 'The posts themselves', in: { corners: [[-3, 2], [4, 7], [5, -6]], beans: [[-3, 2], [4, 7], [5, -6]] } },
    { name: 'A narrow bed', in: { corners: [[0, 0], [10, 1], [20, 1]], beans: [[10, 1], [5, 0], [11, 1], [9, 1], [15, 1], [30, 2]] } },
    { name: 'One bean around each post', in: { corners: [[2, 2], [8, 2], [5, 7]], beans: [[1, 2], [9, 2], [5, 8], [2, 1], [8, 3]] } },
    { name: 'On the lines, past the posts', in: { corners: [[4, 4], [2, 6], [6, 8]], beans: [[1, 7], [6, 2], [3, 5], [8, 9], [3, 2], [5, 6]] } },
    { name: 'With the clock, below zero', in: { corners: [[-9, -9], [-5, -1], [-1, -8]], beans: [[-5, -5], [-9, -1], [-7, -5], [-3, -4]] } },
    { name: 'One step beside a long string', in: { corners: [[-10000000, -10000000], [10000000, 9999999], [-9999999, 10000000]], beans: [[0, 0], [0, -1], [1, 0], [-9999999, -9999999]] } },
    { name: 'Four kilometres wide', in: { corners: [[0, 0], [4000000, 1000000], [1000000, 3500000]], beans: [[2000000, 2000000], [3000000, 3000000], [2400000, 600000], [2400000, 599999], [100000, 350001]] } },
    { name: 'A single bean, far outside', in: { corners: [[0, 0], [8, 0], [0, 8]], beans: [[10000000, 10000000]] } },
    { name: 'A single bean at a far corner', in: { corners: [[-10000000, -10000000], [10000000, -10000000], [0, 10000000]], beans: [[-10000000, -10000000]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const top = n ? 10000000 : 10, unit = n ? 100000 : 1, side = n ? 100 : 9
    let corners
    do corners = r.list(3, () => [r.int(n ? -side : 0, side) * unit, r.int(n ? -side : 0, side) * unit]); while (turn(...corners) === 0)
    // Two of three beans lie on the line of a side or one step beside it.
    const beans = r.list(n || r.int(1, 6), () => {
      const [a, b] = r.shuffle(corners), g = gcd(b[0] - a[0], b[1] - a[1]), k = r.int(-Math.ceil(g / 3), g + Math.ceil(g / 3))
      const p = [a[0] + ((b[0] - a[0]) / g) * k + (r.chance(0.4) ? r.pick([-1, 1]) : 0), a[1] + ((b[1] - a[1]) / g) * k]
      return r.chance(0.65) && p.every((v) => Math.abs(v) <= top) ? p : [r.int(n ? -top : -1, top), r.int(n ? -top : -1, top)]
    })
    return { corners, beans }
  },
  worst: (n) => ({ corners: [[-10000000, -10000000], [10000000, -9999999], [1, 10000000]], beans: range(0, n).map((i) => [(i % 2 ? 1 : -1) * i * 97, 9999000 - i * 3]) }),
  approaches: [{ code: { js: `
function turn(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function beansInBed(corners, beans) {
  const [a, b, c] = corners;           //@ begin
  const answer = [];
  for (const p of beans) {
    const first = turn(a, b, p), second = turn(b, c, p), third = turn(c, a, p);   //@ turns
    const left = first > 0 || second > 0 || third > 0;
    const right = first < 0 || second < 0 || third < 0;
    answer.push(!(left && right));     //@ compare
  }
  return answer;                       //@ end
}
` } }],
}
