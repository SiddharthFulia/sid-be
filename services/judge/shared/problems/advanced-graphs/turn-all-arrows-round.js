// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function spread(r, n, entries) {
  const seeAlso = upTo(n).map(() => [])
  for (let k = 0; k < entries; k++) { const i = r.int(0, n - 1), j = r.int(0, n - 1); if (seeAlso[i].filter((x) => x === j).length < (n > 3 ? 2 : 1)) seeAlso[i].push(j) }
  return seeAlso
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'namedBy',
    takes: { seeAlso: { type: 'int[][]', label: '“See also” under each article', min: 0, max: 99999, least: 1, upTo: 100000, most: 12 } },
    gives: 'int[][]',
    valid({ seeAlso }) {
      const n = seeAlso.length, far = seeAlso.flat().find((j) => j >= n)
      if (far !== undefined) return `There is no article ${far}. With ${n} ${n === 1 ? 'list' : 'lists'} the last article is ${n - 1}.`
      if (seeAlso.reduce((sum, names) => sum + names.length, 0) > 200000) return 'All lists together may name 200,000 articles at most.'
    },
  },
  examples: [
    { in: { seeAlso: [[3, 1], [3], [], [5, 3], [1, 3, 1], [0]] }, out: [[5], [0, 4], [], [0, 1, 3, 4], [], [3]], why: 'Article 1 is named by 0 and by 4. That 4 names it twice makes no difference. Article 3 also names itself. Nobody names 2 and 4, so their lists are empty.' },
    { in: { seeAlso: [[], [], []] }, out: [[], [], []], why: 'Nothing is named anywhere. Each of the three articles still gets its list.' },
    { in: { seeAlso: [[1, 2], [2], [1]] }, out: [[], [0, 2], [0, 1]], why: '1 and 2 name each other, so each of them stands in the list of the other one, before and after.' },
  ],
  hidden: [
    { name: 'One article with no entry', in: { seeAlso: [[]] }, breaks: 'Code that takes at least one entry for granted. The answer is one empty list.', catches: ['Leaves out articles that nobody names'] },
    { name: 'One article that names itself', in: { seeAlso: [[0, 0]] }, breaks: 'Leaving out an article that names itself. The answer is one list with a single 0.', catches: ['Leaves out those that name themselves', 'Writes an article down twice'] },
    { name: 'Three that name one', in: { seeAlso: [[], [0], [0], [0]] }, breaks: 'Leaving out lists that stay empty, or writing the entries from the back. Article 0 is named by 1, 2, 3.', catches: ['Leaves out articles that nobody names', 'Goes from the last article to the first', 'Enters each arrow in both directions'] },
    { name: 'More than ten articles', in: { seeAlso: [[], [0], [0, 4], [], [], [], [4], [], [], [0], [0], [4, 0]] }, breaks: 'Sorting the numbers as if they were texts. Then 10 and 11 come before 2 and 9.', catches: ['Sorts the numbers as text'] },
    { name: 'Twice, but not one after the other', in: { seeAlso: [[], [2, 0, 2], [0, 1, 0]] }, breaks: 'Comparing only neighbours in the old list. Article 1 names 2, then 0, and then 2 again.', catches: ['Writes an article down twice', 'Skips only doubles that stand side by side'] },
    { name: 'The same entries in other lists', in: { seeAlso: [[1, 3, 1], [1, 0, 1], [3, 0, 3], []] }, breaks: 'Comparing only neighbours in the old list, or leaving out article 1, which names itself.', catches: ['Skips only doubles that stand side by side', 'Leaves out those that name themselves'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ seeAlso: spread(r, n, 2 * n) }), breaks: 'Going through all lists for each article. There are 100,000 of both.', catches: ['search-all-lists', 'Goes from the last article to the first', 'Sorts the numbers as text'] },
    { name: 'Largest size, all name the same one', size: 100000, make: (r, n) => ({ seeAlso: upTo(n).map((i) => [n >> 1, ...(i % 3 ? [] : [i === n - 1 ? 0 : i + 1]), ...(i % 2 ? [n >> 1] : [])]) }), want: ({ seeAlso }) => { const n = seeAlso.length; return upTo(n).map((j) => (j === n >> 1 ? upTo(n) : [j ? j - 1 : n - 1].filter((i) => i % 3 === 0))) }, breaks: 'Searching the whole list “named by” before each entry. One of them gets 100,000 entries.', catches: ['search-all-lists', 'Writes an article down twice', 'Skips only doubles that stand side by side'] },
    { name: 'Largest size, one large circle', size: 100000, make: (r, n) => ({ seeAlso: upTo(n).map((i) => [(i + 1) % n]) }), want: ({ seeAlso: { length: n } }) => upTo(n).map((j) => [(j + n - 1) % n]), breaks: 'Going through all lists for each article. Every article is named by the one before it, and the first one by the last.', catches: ['search-all-lists'] },
  ],
  random(r, n) {
    return { seeAlso: n ? spread(r, n, 2 * n) : spread(r, r.int(1, 7), r.int(0, 9)) }
  },
  worst: (n) => ({ seeAlso: upTo(n).map((i) => [(i + 1) % n, (i + 2) % n]) }),
  approaches: [{ code: { js: `
function namedBy(seeAlso) {
  const result = seeAlso.map(() => []);           //@ empty
  for (let i = 0; i < seeAlso.length; i++) {      //@ read
    for (const j of seeAlso[i]) {
      if (result[j].at(-1) !== i) result[j].push(i);   //@ write
    }
  }
  return result;                                  //@ end
}
` } }],
}
