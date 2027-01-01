// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
function isCopy(got, { links, home }) {
  const newOf = new Map([[home, 0]]), oldOf = new Map([[0, home]]), waiting = [0]
  while (waiting.length) {
    const page = waiting.pop(), before = links[oldOf.get(page)], after = got[page]
    if (!Array.isArray(after) || after.length !== before.length) return false
    for (const [i, to] of before.entries()) {
      if (!newOf.has(to) && !oldOf.has(after[i])) { newOf.set(to, after[i]); oldOf.set(after[i], to); waiting.push(after[i]) }
      if (newOf.get(to) !== after[i]) return false
    }
  }
  return oldOf.size === got.length
}
export default {
  level: 'medium',
  call: {
    name: 'copyPages',
    takes: {
      links: { type: 'int[][]', label: 'Links of each page', min: 0, max: 9999, least: 1, upTo: 10000, most: 7 },
      home: { type: 'int', label: 'Home page', min: 0, max: 9999, most: 6 },
    },
    gives: 'int[][]',
    valid({ links, home }) {
      const far = links.flat().find((p) => p >= links.length)
      if (far !== undefined) return `There is no page ${far}. With ${links.length} ${links.length === 1 ? 'page' : 'pages'} the last one is ${links.length - 1}.`
      if (home >= links.length) return `The home page has to be one of the pages, 0 to ${links.length - 1}.`
    },
  },
  examples: [
    { in: { links: [[2, 1], [], [5, 0], [5], [3], [0, 1]], home: 2 }, out: [[1, 2], [2, 3], [0, 3], []], why: 'Here 2 became 0, 5 became 1, 0 became 2 and 1 became 3. Page 0 links back to the home page, so its copy does so too. Pages 3 and 4 cannot be reached.' },
    { in: { links: [[1, 1], [0], [0]], home: 1 }, out: [[1], [0, 0]], why: 'Page 1 becomes 0 and page 0 becomes 1. Page 0 has two links to the same page, and both are copied. Nothing leads to page 2.' },
    { in: { links: [[1], [2], [2]], home: 2 }, out: [[0]], why: 'Page 2 only links to itself, so its copy links to itself as well. The other two pages are left out.' },
  ],
  cases: [
    { name: 'One page without links', in: { links: [[]], home: 0 } },
    { name: 'The home page has no links', in: { links: [[1], [], [0, 1]], home: 1 } },
    { name: 'A circle through all pages', in: { links: [[3], [0], [1], [2]], home: 1 } },
    { name: 'A chain against the numbers', in: { links: [[], [0], [1], [2], [3]], home: 4 } },
    { name: 'Two ways to the same page', in: { links: [[], [3, 2], [0], [0]], home: 1 } },
    { name: 'Everybody links to everybody', in: { links: [[1, 2, 3], [0, 2, 3], [0, 1, 3], [0, 1, 2]], home: 3 } },
    { name: 'A page that waits twice', in: { links: [[4], [2, 3], [4, 3], [4, 0], [1]], home: 1 } },
  ],
  large: [500, 10000],
  random(r, n) {
    if (n) return { links: r.list(n, () => r.list(r.int(0, 4), () => r.int(0, n - 1))), home: r.int(0, n - 1) }
    n = r.int(1, 7)
    return { links: r.list(n, () => r.shuffle(r.list(n, (i) => i)).slice(0, r.int(0, Math.min(2, n)))), home: r.int(0, n - 1) }
  },
  worst: (n) => ({ links: Array.from({ length: n }, (_, i) => [(i + n - 1) % n, (i * 7 + 3) % n, (i * 11 + 5) % n]), home: n - 1 }),
  same: (got, want, input) => Array.isArray(got) && isCopy(got, input),
  approaches: [{ code: { js: `
function copyPages(links, home) {
  const newOf = new Map([[home, 0]]);    //@ begin
  const old = [home];                    //@ begin
  const copy = [];
  for (let i = 0; i < old.length; i++) {
    const row = [];
    for (const to of links[old[i]]) {    //@ take
      if (!newOf.has(to)) {              //@ add
        newOf.set(to, old.length);       //@ add
        old.push(to);                    //@ add
      }
      row.push(newOf.get(to));           //@ link
    }
    copy.push(row);
  }
  return copy;                           //@ end
}
` } }],
}
