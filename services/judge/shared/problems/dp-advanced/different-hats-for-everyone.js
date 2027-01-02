// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['bits'],
  call: {
    name: 'waysToDress',
    takes: { likes: { type: 'int[][]', label: 'Hats for each person', min: 1, max: 40, least: 1, upTo: 10, most: 3 } },
    gives: 'long',
    valid: ({ likes }) => (likes.some((list) => !list.length || new Set(list).size < list.length) ? 'Hats for each person: at least one hat, and none of them twice.' : undefined),
  },
  examples: [
    { in: { likes: [[1, 2], [2, 3], [1, 2, 4]] }, out: 5, why: 'With hat 1 for A: B 2 and C 4, or B 3 and C 2, or B 3 and C 4. With hat 2 for A: B 3, and C has 1 or 4.' },
    { in: { likes: [[7], [7]] }, out: 0, why: 'Both can wear only hat 7, and it hangs there once.' },
    { in: { likes: [[1, 2, 3], [1, 2, 3]] }, out: 6, why: 'Three hats for the first person, and after that two are left for the second one.' },
    { in: { likes: [[40, 8, 15]] }, out: 3, why: 'One person can put on any of the three.' },
  ],
  hidden: [
    { name: 'Nobody shares a hat', in: { likes: [[1, 2], [3, 4], [5]] }, breaks: 'Code that takes one hat off each longer list and multiplies.', catches: ['Takes one hat off each longer list and multiplies'] },
    { name: 'Three people, two hats', in: { likes: [[1, 2], [1, 2], [1, 2]] }, breaks: 'Code that multiplies the lengths of the lists.', catches: ['Multiplies the lengths of the lists', 'Fills the one row from the front'] },
    { name: 'One hat decides everything', in: { likes: [[5], [5, 6], [5, 6, 9]] }, breaks: 'Code that fills the one row from the front.', catches: ['Multiplies the lengths of the lists', 'Fills the one row from the front'] },
    { name: 'Ten in a row, two hats each', in: { likes: upTo(10).map((i) => [i + 1, i + 2]) }, breaks: 'Code that takes one hat off each longer list and multiplies, or that multiplies the lengths of the lists.', catches: ['Multiplies the lengths of the lists', 'Takes one hat off each longer list and multiplies', 'Fills the one row from the front'] },
    { name: 'Eight people, the same eight hats', in: { likes: upTo(8).map(() => upTo(8).map((h) => 40 - h)) }, breaks: 'Code that counts which hats are worn, not who wears them.', catches: ['Multiplies the lengths of the lists', 'Fills the one row from the front', 'Counts which hats are worn, not who wears them'] },
    { name: 'Two people like all forty', in: { likes: [upTo(40).map((h) => h + 1), upTo(40).map((h) => h + 1)] }, breaks: 'Code that counts which hats are worn, not who wears them.', catches: ['Multiplies the lengths of the lists', 'Fills the one row from the front', 'Counts which hats are worn, not who wears them'] },
    { name: 'The first and the last hook', in: { likes: [[1, 40], [40, 1], [20]] }, breaks: 'Code that fills the one row from the front, or that takes one hat off each longer list and multiplies.', catches: ['Multiplies the lengths of the lists', 'Takes one hat off each longer list and multiplies', 'Fills the one row from the front', 'Counts which hats are worn, not who wears them'] },
    { name: 'Two groups that do not meet', in: { likes: [[1, 2, 3], [2, 3], [11, 12], [12, 13], [11, 13]] }, breaks: 'Code that counts which hats are worn, not who wears them.', catches: ['Multiplies the lengths of the lists', 'Takes one hat off each longer list and multiplies', 'Fills the one row from the front', 'Counts which hats are worn, not who wears them'] },
    { name: 'A ring of four', in: { likes: [[1, 2], [2, 3], [3, 4], [4, 1]] }, breaks: 'Code that multiplies the lengths of the lists, or that fills the one row from the front.', catches: ['Multiplies the lengths of the lists', 'Takes one hat off each longer list and multiplies', 'Fills the one row from the front', 'Counts which hats are worn, not who wears them'] },
    { name: 'Random, size 40', size: 40, make: 'random', breaks: 'Ways that are right but too slow. “Dress one person after the other” runs out of time here.', catches: ['person-after-person', 'Multiplies the lengths of the lists', 'Takes one hat off each longer list and multiplies', 'Fills the one row from the front'] },
    { name: 'Hardest, size 40', size: 40, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Dress one person after the other” runs out of time here.', catches: ['person-after-person', 'Multiplies the lengths of the lists', 'Fills the one row from the front'] },
  ],
  random: (r, n) => {
    if (n) return { likes: r.list(Math.min(10, Math.max(2, Math.floor(n * 0.75))), () => r.shuffle(upTo(n).map((h) => h + 1)).slice(0, r.int(Math.ceil(n / 4), n))) }
    const size = r.pick([2, 3, 3, 3]), most = r.pick([3, 4, 5])
    return { likes: r.list(size, () => r.shuffle(upTo(most).map((h) => h + 1)).slice(0, r.int(1, Math.min(3, most))).sort((a, b) => a - b)) }
  },
  worst: (n) => ({ likes: upTo(Math.min(10, Math.max(1, n - 1))).map(() => upTo(n).map((h) => h + 1)) }),
  approaches: [{ code: { js: `
function waysToDress(likes) {
  const sets = 2 ** likes.length;
  const ways = Array(sets).fill(0);
  ways[0] = 1;                                   //@ start
  for (let hat = 1; hat <= 40; hat++) {
    const fans = [];
    likes.forEach((list, i) => { if (list.includes(hat)) fans.push(2 ** i); });
    for (let have = sets - 1; have > 0; have--) {
      for (const fan of fans) {
        if (have & fan) ways[have] += ways[have - fan];   //@ add
      }
    }
  }
  return ways[sets - 1];                         //@ end
}
` } }],
}
