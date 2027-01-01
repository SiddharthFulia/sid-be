// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const some = (k, one) => (k === 1 ? `1 ${one}` : `${k} ${one}s`)
const FIRST = [5, 6, 6, 1, 7, 1, 4, 2, 8]
function renamed(r, links) {
  const name = r.shuffle(range(0, links.length)), out = []
  links.forEach((y, x) => { out[name[x]] = name[y] })
  return { links: out, name }
}
export default {
  level: 'very hard',
  sections: ['tree-techniques'],
  call: {
    name: 'fewestClicks',
    takes: {
      links: { type: 'int[]', label: 'Page to which each page leads', min: 0, max: 99999, least: 1, upTo: 100000, most: 9 },
      questions: { type: 'int[][]', label: 'From page, to page', min: 0, max: 99999, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
    valid({ links, questions }) {
      const n = links.length, far = links.find((y) => y >= n)
      if (far !== undefined) return `There is no page ${far}. With ${some(n, 'page')} the last one is ${n - 1}.`
      if (questions.some((q) => q.length !== 2)) return 'Each question needs two pages, such as [0, 3].'
      const lost = questions.flat().find((y) => y >= n)
      if (lost !== undefined) return `A question asks for page ${lost}, but the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { links: FIRST, questions: [[0, 7], [0, 1], [4, 5], [7, 6]] }, out: [5, 2, -1, 2], why: 'From 0 the clicks lead to 5, 1, 6, 4 and 7. That is page 1 after 2 clicks and page 7 after 5. From 4 you go round and round by 7, 2 and 6, and never see 5.' },
    { in: { links: [1, 2, 2, 2], questions: [[0, 2], [2, 2], [0, 3]] }, out: [2, 0, -1], why: 'The link on page 2 leads to page 2. Everybody ends there, and no link leads to page 3.' },
    { in: { links: [3, 0, 1, 2, 5, 4], questions: [[2, 3], [5, 4], [1, 5]] }, out: [3, 1, -1], why: 'From 2 by 1 and 0 to 3, although 3 leads straight to 2. Pages 4 and 5 lead only to each other.' },
  ],
  hidden: [
    { name: 'One page with a link to itself', in: { links: [0], questions: [[0, 0]] }, breaks: 'Counting a click where none is needed. You are there already.', catches: ['Goes round once when it is there already'] },
    { name: 'Start and goal are the same', in: { links: [2, 0, 1, 1], questions: [[1, 1], [3, 3], [0, 0]] }, breaks: 'Going once around the wheel to come back to the start. Zero clicks are enough, on a wheel and in a tree.', catches: ['Goes round once when it is there already'] },
    { name: 'From the wheel out into a tree', in: { links: [1, 2, 0, 1, 3], questions: [[1, 3], [0, 4], [3, 4]] }, breaks: 'Following a link backwards. Trees lead to the wheel, and from there no link leads back into a tree.' },
    { name: 'The goal is in another branch', in: { links: [0, 0, 1, 0, 3, 4], questions: [[5, 1], [2, 3], [5, 3], [4, 2]] }, breaks: 'Comparing only how far both are from the wheel. 5 is two clicks further away than 1, but its way leads through 3.', catches: ['Compares only the depths'] },
    { name: 'Nearly all the way round', in: { links: [1, 2, 3, 4, 0], questions: [[3, 2], [4, 0], [1, 0]] }, breaks: 'Taking the short way round against the arrows. From 3 to 2 it is 4 clicks, not 1.', catches: ['Takes the shorter way round', 'Gives up when the goal lies behind'] },
    { name: 'Two wheels of the same size', in: { links: [1, 2, 0, 4, 5, 3, 0], questions: [[0, 4], [6, 5], [6, 2], [3, 1]] }, breaks: 'Comparing places without asking for the wheel. 4 is the second page of its wheel, as 1 is on the other, but no link joins the two.', catches: ['Mixes up two wheels'] },
    { name: 'Page 0 is a wheel of its own', in: { links: [0, 2, 1, 1, 0, 4], questions: [[5, 0], [3, 0], [5, 3], [2, 0]] }, breaks: 'Overlooking a wheel with one page. Page 0 leads to itself, 4 and 5 lead to it, and from 1, 2 and 3 there is no way to it.' },
    { name: 'From deep in a tree round the wheel', in: { links: [3, 0, 1, 4, 5, 6, 3], questions: [[2, 6], [2, 3], [1, 5]] }, breaks: 'Forgetting the way to the wheel. From 2 it takes 3 clicks to get to the entrance 3, and 3 more to 6.', catches: ['Forgets the way to the wheel'] },
    { name: 'The entrance lies behind the goal', in: { links: [1, 2, 3, 0, 3, 4], questions: [[5, 1], [5, 3], [4, 0]] }, breaks: 'Subtracting places without going round. The entrance has a larger place than the goal here.', catches: ['Gives up when the goal lies behind', 'Forgets the way to the wheel'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Clicking through the pages for each question. Whenever the goal is never reached, that takes 100,000 clicks.', catches: ['click-by-click'] },
    { name: 'Largest size, one wheel', size: 100000, make(r, n) { const { links } = renamed(r, range(0, n).map((x) => (x + 1) % n)); return { links, questions: r.list(n, () => [r.int(0, n - 1), r.int(0, n - 1)]) } }, breaks: 'Going around the wheel. On average 50,000 clicks lie between the two pages.', catches: ['click-by-click', 'Takes the shorter way round'] },
    { name: 'Largest size, one long line', size: 100000, make(r, n) { const { links, name } = renamed(r, range(0, n).map((x) => Math.min(n - 1, x + 1))); return { links, questions: r.list(n, () => { const a = r.int(0, n - 1), b = r.int(0, n - 1); return r.chance(0.8) ? [name[Math.min(a, b)], name[Math.max(a, b)]] : [name[a], name[b]] }) } }, breaks: 'A function that calls itself once for each page. The line to the last page is 99,999 clicks long.', catches: ['click-by-click'] },
    { name: 'Largest size, a comb', size: 100000, make(r, n) { const half = n >> 1, { links, name } = renamed(r, range(0, n).map((x) => (x < half ? Math.max(0, x - 1) : Math.min(half - 1, x - half)))); return { links, questions: r.list(n, () => [name[r.int(0, n - 1)], name[r.chance(0.7) ? r.int(0, half - 1) : r.int(half, n - 1)]]) } }, breaks: 'Comparing only the depths in a large tree. At each page of a long line hangs one more, and many goals lie beside the way.', catches: ['click-by-click', 'Compares only the depths'] },
    { name: 'Largest size, many small wheels', size: 100000, make(r, n) { const at = range(0, n).map((x) => x - (x % 7)), { links, name } = renamed(r, at.map((low, x) => { const size = Math.min(7, n - low); return x - low < 4 ? low + ((x - low + 1) % Math.min(4, size)) : r.int(low, x - 1) })); return { links, questions: r.list(n, () => { const x = r.int(0, n - 1), low = at[x]; return [name[x], name[r.chance(0.8) ? r.int(low, Math.min(n, low + 7) - 1) : r.int(0, n - 1)]] }) } }, breaks: 'Mixing up wheels of the same size. There are over 14,000 of them, each with up to three more pages.', catches: ['click-by-click', 'Mixes up two wheels', 'Forgets the way to the wheel'] },
  ],
  random(r, size) {
    const n = size ?? r.int(2, 8), near = r.chance(0.5)
    const raw = range(0, n).map((x) => (size ? r.int(Math.max(0, x - 40), Math.min(n - 1, x + 20)) : near ? r.int(Math.max(0, x - 2), Math.min(n - 1, x + 1)) : r.int(0, n - 1)))
    const { links } = renamed(r, raw)
    return { links, questions: r.list(size ?? r.int(3, 5), () => { const a = r.int(0, n - 1); if (r.chance(0.35)) return [a, r.int(0, n - 1)]; let b = a; for (let i = r.int(0, size ? 60 : n); i > 0; i--) b = links[b]; return [a, b] }) }
  },
  worst: (n) => ({ links: range(0, n).map((x) => Math.min(n - 1, x + 1)), questions: range(0, n).map((x) => [n - 1 - x, x]) }),
  approaches: [{ code: { js: `
function fewestClicks(links, questions) {
  const n = links.length, incoming = new Int32Array(n), outside = [];
  for (const y of links) incoming[y]++;
  for (let x = 0; x < n; x++) {
    if (incoming[x] === 0) outside.push(x);      //@ left
  }
  for (let i = 0; i < outside.length; i++) {
    const y = links[outside[i]];
    incoming[y]--;                               //@ peel
    if (incoming[y] === 0) outside.push(y);
  }
  const wheel = new Int32Array(n).fill(-1);
  const place = new Int32Array(n), size = new Int32Array(n);
  for (let x = 0; x < n; x++) {
    if (incoming[x] === 0 || wheel[x] >= 0) continue;
    for (let y = x; wheel[y] < 0; y = links[y]) {
      wheel[y] = x;                              //@ wheel
      place[y] = size[x]++;                      //@ wheel
    }
  }

  const count = new Int32Array(n).fill(1), depth = new Int32Array(n);
  for (const x of outside) count[links[x]] += count[x];    //@ count
  const entrance = Int32Array.from(links.keys());
  const low = new Int32Array(n), free = new Int32Array(n);
  let given = 0;
  for (let x = 0; x < n; x++) {
    if (wheel[x] < 0) continue;
    low[x] = given;                              //@ base
    free[x] = given + 1;                         //@ base
    given += count[x];                           //@ base
  }
  for (let i = outside.length - 1; i >= 0; i--) {
    const x = outside[i], y = links[x];
    depth[x] = depth[y] + 1;                     //@ deal
    entrance[x] = entrance[y];                   //@ deal
    low[x] = free[y];                            //@ deal
    free[x] = low[x] + 1;                        //@ deal
    free[y] += count[x];                         //@ deal
  }

  const answers = [];
  for (const [x, y] of questions) {              //@ ask
    const door = entrance[x], round = size[wheel[y]];
    if (wheel[y] < 0) {
      if (low[y] <= low[x] && low[x] < low[y] + count[y]) {
        answers.push(depth[x] - depth[y]);       //@ tree
      } else {
        answers.push(-1);                        //@ beside
      }
    } else if (wheel[door] !== wheel[y]) {
      answers.push(-1);                          //@ other
    } else {
      answers.push(depth[x] + ((place[y] - place[door] + round) % round));    //@ ride
    }
  }
  return answers;                                //@ end
}
` } }],
}
