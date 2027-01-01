// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'waysToTheTop',
    takes: {
      kinds: { type: 'int[]', label: 'Steps over 1, 2, 3 … stairs', min: 0, max: 9, least: 1, upTo: 40, most: 4 },
      stairs: { type: 'long', label: 'Number of stairs', min: 1, max: 1000000000000000, most: 10 },
    },
    gives: 'int',
  },
  examples: [
    { in: { kinds: [1, 0, 1], stairs: 9 }, out: 19, why: '1 way with ones only, 7 with one step of three, 10 with two and 1 with three: 1 + 7 + 10 + 1.' },
    { in: { kinds: [1, 1], stairs: 8 }, out: 34, why: 'Steps over one or two stairs. There are 5 ways for 4 stairs, but 34 for 8, and not 5 · 5.' },
    { in: { kinds: [2], stairs: 5 }, out: 32, why: 'Each stair is taken with the left or the right foot: 2 · 2 · 2 · 2 · 2.' },
    { in: { kinds: [0, 1], stairs: 7 }, out: 0, why: 'Going up by two at a time, the robot never stands on stair 7.' },
  ],
  cases: [
    { name: 'One stair', in: { kinds: [1, 1], stairs: 1 } },
    { name: 'Fewer stairs than the longest step', in: { kinds: [1, 0, 0, 1], stairs: 3 } },
    { name: 'Only one kind of step', in: { kinds: [1], stairs: 1000 } },
    { name: 'No step at all', in: { kinds: [0, 0], stairs: 6 } },
    { name: 'Several steps of the same height', in: { kinds: [2, 3], stairs: 10 } },
    { name: 'The first count with eight digits', in: { kinds: [1, 1], stairs: 35 } },
    { name: 'More digits than a computer number', in: { kinds: [1, 2, 1], stairs: 150 } },
    { name: 'A power of two', in: { kinds: [1, 1, 1], stairs: 1024 } },
    { name: 'All binary digits are 1', in: { kinds: [9, 8, 9, 9], stairs: 4095 } },
    { name: 'Steps over up to eleven stairs', in: { kinds: [9, 7, 0, 9, 9, 8, 9, 0, 9, 9, 9], stairs: 300 } },
  ],
  large: [100000, 1000000000000000],
  random: (r, n) => ({ kinds: Array.from({ length: n ? r.int(3, 40) : r.int(1, 4) }, () => r.int(0, n ? 9 : 2)), stairs: n ? r.int(Math.ceil(n * 0.7), n) : r.int(1, 10) }),
  worst: (n) => ({ kinds: Array(40).fill(9), stairs: n }),
  approaches: [{ code: { js: `
function waysToTheTop(kinds, stairs) {
  const k = kinds.length, first = [1];           //@ first
  while (first.length < k) {
    let ways = 0;
    for (let i = 0; i < first.length; i++) ways += kinds[i] * first[first.length - 1 - i];
    first.push(ways % 10000000);
  }
  let tokens = kinds.map((_, i) => (i === 0 ? 1 : 0));   //@ start
  for (const digit of stairs.toString(2)) {
    const wide = Array(2 * k).fill(0), one = Number(digit);
    for (let i = 0; i < k; i++) {
      for (let j = 0; j < k; j++) wide[i + j + one] += tokens[i] * tokens[j];   //@ double
    }
    for (let stair = 2 * k - 1; stair >= k; stair--) {
      const here = wide[stair] % 10000000;
      for (let i = 0; i < k; i++) wide[stair - 1 - i] += here * kinds[i];   //@ push
    }
    tokens = wide.slice(0, k).map((count) => count % 10000000);
  }
  let sum = 0;
  for (let i = 0; i < k; i++) sum += tokens[i] * first[i];
  return sum % 10000000;                         //@ end
}
` } }],
}
