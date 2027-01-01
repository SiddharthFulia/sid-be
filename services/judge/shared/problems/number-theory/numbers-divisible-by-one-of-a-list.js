// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['numbers'],
  call: {
    name: 'postsWithRibbon',
    takes: {
      n: { type: 'long', label: 'Posts', min: 1, max: 1000000000000000, most: 40 },
      every: { type: 'int[]', label: 'Helpers', min: 1, max: 1000000000, least: 1, upTo: 16, most: 3 },
    },
    gives: 'long',
  },
  examples: [
    { in: { n: 30, every: [6, 10, 15] }, out: 8, why: '6, 10, 12, 15, 18, 20, 24 and 30. The three helpers tie 5 + 3 + 2 ribbons, but three of them hang on post 30.' },
    { in: { n: 20, every: [4, 6] }, out: 7, why: '5 posts get a ribbon for the 4 and 3 posts one for the 6. Post 12 is in both groups.' },
    { in: { n: 25, every: [3, 9] }, out: 8, why: 'The helper with the 9 only comes to posts that have a ribbon already.' },
    { in: { n: 10, every: [12, 11] }, out: 0, why: 'The road ends before either of them ties on a first ribbon.' },
  ],
  cases: [
    { name: 'One post, one helper', in: { n: 1, every: [1] } },
    { name: 'Somebody stops at every post', in: { n: 9, every: [5, 1] } },
    { name: 'The same number twice', in: { n: 13, every: [4, 4] } },
    { name: 'They meet at the very last post', in: { n: 36, every: [12, 18] } },
    { name: 'They would meet one post later', in: { n: 35, every: [12, 18] } },
    { name: 'Four numbers without a common factor', in: { n: 210, every: [2, 3, 5, 7] } },
    { name: 'Four ribbons on one post', in: { n: 130, every: [4, 6, 10, 15] } },
    { name: 'Much in common', in: { n: 5000, every: [12, 18, 30, 45, 8, 20] } },
    { name: 'A million posts, some large steps', in: { n: 1000000, every: [7, 1000000000, 1001, 999999, 13, 777777] } },
  ],
  large: [1000, 1000000, 1000000000000000],
  random(r, n) {
    if (!n) return { n: r.int(1, 40), every: r.list(r.int(1, 3), () => r.int(2, 15)) }
    const top = Math.min(n, 1000000000)
    return { n: r.int(Math.floor(n * 0.9), n), every: r.list(16, (i) => (i < 4 ? r.int(2, 40) : i < 10 ? r.int(20, Math.min(top, 5000)) : r.int(Math.floor(top / 50), top))) }
  },
  worst(n) {
    const e = Math.floor(Math.log10(n) + 1e-9), all = range(0, e + 1).flatMap((a) => range(0, e + 1).map((b) => 2 ** a * 5 ** b)).filter((x) => x > 1 && x <= 1000000000)
    return { n, every: (all.length ? all : [2]).sort((a, b) => b - a).slice(0, 16) }
  },
  approaches: [{ code: { js: `
function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

function postsWithRibbon(n, every) {
  function count(start, multiple) {          //@ start
    let total = 0;
    for (let i = start; i < every.length; i++) {
      const step = multiple / gcd(multiple, every[i]);
      if (step > Math.floor(n / every[i])) continue;   //@ cut
      const together = step * every[i];
      total += Math.floor(n / together) - count(i + 1, together);   //@ take
    }
    return total;                            //@ end
  }
  return count(0, 1);
}
` } }],
}
