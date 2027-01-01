// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const sum = (list) => list.reduce((a, b) => a + b, 0)
function below(above) {
  const kids = above.map(() => [])
  above.forEach((p, i) => kids[p]?.push(i))
  return kids
}
const map = (above, gems) => { const kids = below(above), cells = range(0, above.length); return (tone = {}, notes = gems) => ({ cells, kids, root: 0, notes: [...notes], tone }) }
function combed({ gems, k }) {
  const aside = []
  let up = 0
  for (let i = (gems.length - 1) & ~1; i >= 0; i -= 2) {
    const side = gems[i + 1] ?? 0
    aside.push(Math.min(up, side))
    up = Math.max(up, side) + gems[i]
  }
  return sum([...aside, up].sort((a, b) => b - a).slice(0, k))
}
export default {
  level: 'hard',
  sections: ['greedy', 'heaps'],
  call: {
    name: 'mostGems',
    takes: {
      above: { type: 'int[]', label: 'Chamber above', min: -1, max: 99998, least: 1, upTo: 100000, most: 8 },
      gems: { type: 'int[]', label: 'Gems in it', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 8 },
      k: { type: 'int', label: 'Divers', min: 1, max: 100000 },
    },
    gives: 'long',
    valid({ above, gems }) {
      if (above.length !== gems.length) return 'Both rows need the same length, one entry for each chamber.'
      if (above[0] !== -1) return 'Chamber 0 is the entrance. Write -1 there.'
      const odd = above.findIndex((p, i) => i && (p < 0 || p >= i))
      return odd < 0 ? undefined : `Chamber ${odd} needs a chamber above it with a smaller number.`
    },
  },
  examples: [
    { in: { above: [-1, 0, 0, 1, 1, 2, 2, 3], gems: [3, 9, 2, 1, 5, 1, 6, 6], k: 2 }, out: 27, why: 'One diver takes chambers 0, 1, 3 and 7 with 19 gems. The other one goes through the empty entrance to 2 and 6 and finds 8 more.' },
    { in: { above: [-1, 0, 0, 2, 1], gems: [1, 5, 3, 8, 2], k: 1 }, out: 12, why: 'Chamber 1 looks better from the entrance. But behind chamber 2 lies 3, and 1 + 3 + 8 is more than 1 + 5 + 2.' },
    { in: { above: [-1, 0, 1, 1], gems: [4, 0, 7, 2], k: 5 }, out: 13, why: 'There are only two ways. Three divers find nothing, and all gems are brought up.' },
  ],
  hidden: [
    { name: 'One chamber', in: { above: [-1], gems: [6], k: 1 }, breaks: 'A solution that only looks at pairs of chambers. The entrance is the end as well.' },
    { name: 'More divers than ways', in: { above: [-1, 0, 1, 1, 0], gems: [2, 7, 1, 4, 3], k: 9 }, breaks: 'Reading past the end of the list. There are three ways, and then nothing is left to take.', catches: ['Reads past the end of the list'] },
    { name: 'The best two share nearly everything', in: { above: [-1, 0, 1, 2, 2, 0], gems: [5, 20, 30, 3, 2, 8], k: 2 }, breaks: 'Choosing the two ways that are the best ones alone. The second one brings only 2 new gems, the short way to chamber 5 brings 8.', catches: ['Takes the best ways one by one', 'Adds up whole ways'] },
    { name: 'A rich chamber with nothing behind', in: { above: [-1, 0, 0, 1, 1, 4], gems: [1, 4, 2, 9, 1, 15], k: 1 }, breaks: 'Going on to the chamber that has the most gems itself. In chamber 1 the way through 4 is better than the one to 3.', catches: ['Goes on to the richest next chamber'] },
    { name: 'A long branch without much', in: { above: [-1, 0, 1, 2, 3, 0], gems: [1, 1, 1, 1, 1, 10], k: 1 }, breaks: 'Keeping the deepest branch whole. Here the short one has more gems.', catches: ['Keeps the deepest branch whole'] },
    { name: 'Nothing there', in: { above: [-1, 0, 0, 1], gems: [0, 0, 0, 0], k: 2 }, breaks: 'Asking whether something was found instead of whether there is a way. The answer is 0.' },
    { name: 'Three hundred by chance', size: 300, make: 'random', breaks: 'Every rule of thumb for the choice, in a cave with many branches.', catches: ['Takes the best ways one by one', 'Adds up whole ways', 'Goes on to the richest next chamber'] },
    { name: 'Largest size, one way with side chambers', size: 100000, make: (r, n) => ({ above: range(0, n).map((i) => (i ? i - (i % 2 ? 1 : 2) : -1)), gems: range(0, n).map(() => r.int(1, 1e9)), k: Math.ceil(n / 4) }), want: combed, breaks: 'Looking through the whole cave again for each of 25,000 divers.', catches: ['look-again-for-every-diver'] },
    { name: 'Largest size, one long way', size: 100000, make: (r, n) => ({ above: range(-1, n - 1), gems: Array(n).fill(1e9), k: 2 }), breaks: 'A recursion that goes 100,000 chambers deep. And the sum is far too large for 32 bits.', catches: ['Reads past the end of the list'] },
    { name: 'Largest size, all from the entrance', size: 100000, make: (r, n) => ({ above: range(-1, n - 1).map((p) => Math.min(p, 0)), gems: range(0, n).map(() => r.int(0, 1000)), k: n }), want: ({ gems }) => sum(gems), breaks: 'Looking again for every diver, and reading past the end: there is one way fewer than divers.', catches: ['look-again-for-every-diver'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ above: range(0, n).map((i) => (i ? r.int(Math.max(0, i - 30), i - 1) : -1)), gems: range(0, n).map(() => r.int(0, 1e9)), k: 3 }), breaks: 'Many branches at every depth, and only three divers.' },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5), most = r.pick([3, 9, 20])
    return { above: range(0, n).map((i) => (i ? r.int(near ? Math.max(0, i - 3) : 0, i - 1) : -1)), gems: range(0, n).map(() => r.int(0, most)), k: r.chance(0.8) ? r.int(1, Math.ceil(n / 3)) : r.int(1, n + 1) }
  },
  worst: (n) => ({ above: range(0, n).map((i) => (i ? i - (i % 2 ? 1 : 2) : -1)), gems: range(0, n).map((i) => (i * 37) % 101), k: Math.ceil(n / 4) }),
  approaches: [{ code: { js: `
function mostGems(above, gems, k) {
  const n = above.length;
  const longest = Array(n).fill(0);               //@ start
  const aside = [];
  for (let i = n - 1; i > 0; i--) {
    const arm = gems[i] + longest[i];             //@ arm
    const p = above[i];
    aside.push(Math.min(arm, longest[p]));        //@ aside
    longest[p] = Math.max(arm, longest[p]);       //@ up
  }
  aside.push(gems[0] + longest[0]);               //@ top
  aside.sort((a, b) => b - a);                    //@ sort
  return aside.slice(0, k).reduce((a, b) => a + b, 0);    //@ end
}
` } }],
}
