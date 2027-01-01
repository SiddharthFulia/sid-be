// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const M = 1000000007
const times = (a, b) => Number((BigInt(a) * BigInt(b)) % 1000000007n)
const power = (base, e) => { let out = 1; for (let b = base; e > 0; e = Math.floor(e / 2), b = times(b, b)) if (e % 2) out = times(out, b); return out }
const factorial = (n) => { let out = 1; for (let i = 2; i <= n; i++) out = times(out, i); return out }
const choose = (n, k) => times(factorial(n), power(times(factorial(k), factorial(n - k)), M - 2))
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const different = (r, n, most) => {
  const all = new Set()
  while (all.size < n) all.add(r.int(1, most))
  return r.shuffle([...all])
}
const evenly = (n) => {
  const out = [], waiting = [[1, n]]
  for (const [lo, hi] of waiting) if (lo <= hi) {
    const middle = (lo + hi) >> 1
    out.push(middle)
    waiting.push([lo, middle - 1], [middle + 1, hi])
  }
  return out
}
const twoBranches = (n) => {
  const top = (n >> 1) + 1, out = [top]
  for (let i = 1; out.length < n; i++) {
    if (top - i >= 1) out.push(top - i)
    if (top + i <= n) out.push(top + i)
  }
  return out
}
export default {
  level: 'hard',
  sections: ['binary-trees', 'number-theory'],
  call: {
    name: 'sameFrame',
    takes: { lanterns: { type: 'int[]', label: 'Numbers in the order of hanging', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 13 } },
    gives: 'int',
    valid({ lanterns }) {
      const seen = new Set()
      for (const x of lanterns) {
        if (seen.has(x)) return `Lantern ${x} is there twice. Each number may occur only once.`
        seen.add(x)
      }
    },
  },
  examples: [
    { in: { lanterns: [40, 15, 60, 25, 5, 75] }, out: 20, why: '40 has to come first. 15 must come before 5 and 25, and 60 before 75. There are 20 orders that keep to this.' },
    { in: { lanterns: [80, 10, 65, 30] }, out: 1, why: 'Every lantern hangs below the one before, so no two of them can change places.' },
    { in: { lanterns: [9, 4, 12, 2] }, out: 3, why: '9 is first and 4 comes before 2. The 12 can come right after the 9, between 4 and 2, or last.' },
  ],
  hidden: [
    { name: 'A single lantern', in: { lanterns: [1000000000] }, breaks: 'Counting an empty hook as 0 orders. One lantern can be hung in exactly one order.' },
    { name: 'Left and right by turns', in: { lanterns: [12, 31, 18, 25, 20] }, breaks: 'Mixing lanterns that hang below each other. The frame is one long branch that bends three times, and only one order builds it.' },
    { name: 'A long branch beside a short one', in: { lanterns: [50, 30, 80, 20, 10] }, breaks: 'Hanging level by level, or one side completely before the other. 80 can come at any of four places: before, between or after 30, 20 and 10.', catches: ['Goes level by level', 'Hangs one side completely before the other', 'Counts all later lanterns, not those of its part'] },
    { name: 'Two branches of two', in: { lanterns: [6, 3, 11, 1, 9] }, breaks: 'Taking only the two orders that finish one side first. There are six, because the sides can take turns.', catches: ['Hangs one side completely before the other', 'Goes level by level'] },
    { name: 'The part lies on the left', in: { lanterns: [90, 70, 20, 80, 10, 30] }, breaks: 'Measuring the part of 90 only to the right. Nothing is larger than 90, and still all six belong to its part.', catches: ['Measures each part only to the right'] },
    { name: 'More orders than the divisor', in: { lanterns: [32, 16, 48, 8, 24, 40, 56, 4, 12, 20, 28, 36, 44, 52, 60, 2, 10, 18, 26, 34] }, breaks: 'Dividing two remainders as if they were whole numbers. These 20 lanterns can be hung in far more than 1,000,000,007 orders.', catches: ['Divides after taking the remainder'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Dividing the remainders. The number of orders has hundreds of thousands of digits here.', catches: ['Divides after taking the remainder', 'Measures each part only to the right'] },
    { name: 'Largest size, evenly spread', size: 200000, make: (r, n) => ({ lanterns: evenly(n) }), breaks: 'Going level by level. The frame has only 18 levels, and nearly half of all lanterns have two below them.', catches: ['Goes level by level', 'Divides after taking the remainder'] },
    { name: 'Largest size, one long branch', size: 200000, make: 'worst', want: () => 1, breaks: 'Walking down for each lantern, or splitting the list again and again. Each one hangs below all that came before.', catches: ['split-by-the-first', 'hang-them-for-real'] },
    { name: 'Largest size, two long branches', size: 200000, make: (r, n) => ({ lanterns: twoBranches(n) }), want: ({ lanterns }) => choose(lanterns.length - 1, lanterns.filter((x) => x < lanterns[0]).length), breaks: 'Walking down for each lantern. Two branches of 100,000 can be mixed in any way that keeps the order in each.', catches: ['split-by-the-first', 'hang-them-for-real', 'Hangs one side completely before the other', 'Divides after taking the remainder'] },
  ],
  random: (r, n = r.chance(0.15) ? 13 : r.int(1, 9)) => ({ lanterns: different(r, n, n > 30 ? 1000000000 : 5 * n) }),
  worst: (n) => ({ lanterns: range(1, n + 1) }),
  approaches: [{ code: { js: `
const M = 1000000007;

function times(a, b) {
  return (((a * (b >>> 16)) % M) * 65536 + a * (b & 65535)) % M;
}

function power(a, e) {
  let out = 1;
  for (; e > 0; e = Math.floor(e / 2)) {
    if (e % 2 === 1) out = times(out, a);
    a = times(a, a);
  }
  return out;
}

function sameFrame(lanterns) {
  const n = lanterns.length;
  const order = lanterns.map((x, i) => i);
  order.sort((a, b) => lanterns[a] - lanterns[b]);   //@ sort
  let orders = 1, parts = 1;
  const waiting = [];
  for (let k = 0; k <= n; k++) {
    const time = k < n ? order[k] : -1;
    let begin = k;
    while (waiting.length > 0 && waiting[waiting.length - 1][0] > time) {
      begin = waiting.pop()[1];                    //@ close
      parts = times(parts, k - begin);             //@ close
    }
    if (k < n) {
      orders = times(orders, k + 1);               //@ next
      waiting.push([time, begin]);                 //@ open
    }
  }
  return times(orders, power(parts, M - 2));       //@ done
}
` } }],
}
