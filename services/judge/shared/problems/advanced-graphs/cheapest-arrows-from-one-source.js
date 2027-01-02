// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function byChance(r, n, count) {
  const at = [0, ...r.shuffle(upTo(n - 1)).map((x) => x + 1)], links = []
  for (let i = 1; i < n; i++) links.push([at[r.int(Math.max(0, i - 5), i - 1)], at[i], r.int(500000000, 1000000000)])
  while (links.length < count) { const i = r.int(1, n - 1), j = Math.min(n - 1, Math.max(0, i + r.int(-9, 9))); if (i !== j) links.push([at[i], at[j], r.int(1, 1000000000)]) }
  return { stations: n, links: r.shuffle(links).slice(0, 5000) }
}
function ringAfterRing(r, n) {
  const links = upTo(n - 1).flatMap((i) => [[i, i + 1, i ? r.int(900000000, 1000000000) : 1000000000], ...(i ? [[i + 1, i, r.int(1, 9)]] : [])])
  while (links.length < 10 * n) { const i = r.int(1, n - 2), j = r.int(i + 1, n - 1); links.push([j, i, r.int(10, 1000)]) }
  return { stations: n, links: r.shuffle(links) }
}
export default {
  level: 'very hard',
  sections: ['shortest-paths', 'tree-techniques'],
  call: {
    name: 'cheapestOpening',
    takes: {
      stations: { type: 'int', label: 'Stations', min: 1, max: 500, most: 6 },
      links: { type: 'int[][]', label: 'Links (from, to, price)', min: 0, max: 1000000000, least: 0, upTo: 5000, most: 12 },
    },
    gives: 'long',
    valid({ stations, links }) {
      if (links.some((l) => l.length !== 3)) return 'Each link needs two stations and a price, such as [0, 3, 5].'
      for (const [a, b, price] of links) {
        if (a >= stations || b >= stations) return `There is no station ${Math.max(a, b)}. With ${stations} ${stations === 1 ? 'station' : 'stations'} the last one is ${stations - 1}.`
        if (a === b) return 'A link has to lead to another station.'
        if (price < 1) return 'A link costs at least 1.'
      }
    },
  },
  examples: [
    { in: { stations: 6, links: [[0, 1, 7], [3, 0, 2], [2, 3, 3], [5, 4, 1], [0, 3, 8], [1, 2, 2], [3, 4, 4], [1, 5, 7], [3, 1, 1], [4, 5, 3], [2, 4, 6]] }, out: 18, why: 'Open 0 → 3 for 8, 3 → 1 for 1, 1 → 2 for 2, 3 → 4 for 4 and 4 → 5 for 3. To begin with the cheaper link 0 → 1 would make it 19.' },
    { in: { stations: 4, links: [[0, 2, 3], [2, 1, 6], [1, 2, 1], [1, 0, 2]] }, out: -1, why: 'No link leads to station 3, so nobody gets there.' },
    { in: { stations: 3, links: [[0, 1, 4], [0, 2, 9], [1, 2, 5], [2, 1, 1]] }, out: 9, why: 'Either 0 → 1 and 1 → 2 for 4 + 5. Or 0 → 2 and 2 → 1 for 9 + 1, which is 1 more.' },
  ],
  hidden: [
    { name: 'Only the valley', in: { stations: 1, links: [] }, breaks: 'Code that takes at least one link for granted. Nothing has to be opened.' },
    { name: 'A ring nobody gets into', in: { stations: 4, links: [[0, 3, 2], [1, 2, 3], [2, 1, 5], [2, 3, 1], [1, 0, 4]] }, breaks: 'Seeing that every station has a link and stopping there. 1 and 2 reach each other, but from the valley nobody reaches them.', catches: ['Skips what nobody can reach', 'Uses the links in both directions'] },
    { name: 'The dearer way in pays off', in: { stations: 4, links: [[0, 1, 5], [0, 2, 6], [2, 1, 1], [1, 3, 2]] }, breaks: 'Growing outwards from the valley, always by the cheapest link. 0 → 1 is taken first and is not needed in the end.', catches: ['Always adds the cheapest link outwards'] },
    { name: 'Short ways, high price', in: { stations: 5, links: [[0, 1, 3], [1, 2, 3], [2, 3, 3], [3, 4, 3], [0, 3, 8], [0, 4, 9], [0, 2, 5]] }, breaks: 'Opening the shortest way to each station. The row 0, 1, 2, 3, 4 costs 12 in all.', catches: ['Opens the shortest ways'] },
    { name: 'One ring, two ways in', in: { stations: 4, links: [[0, 1, 9], [3, 1, 5], [1, 2, 2], [2, 3, 4], [0, 3, 10]] }, breaks: 'Paying for a link into the ring and for the one it replaces. With 0 → 1 the link 3 → 1 is closed again.', catches: ['Does not lower the prices into a ring'] },
    { name: 'A ring within a ring', in: { stations: 5, links: [[0, 1, 6], [1, 2, 5], [2, 1, 1], [2, 3, 4], [3, 2, 1], [3, 4, 7], [4, 3, 1]] }, breaks: 'Melting the rings only once. A melted ring can be part of the next one.', catches: ['Melts rings only once'] },
    { name: 'Rings beside and in each other', in: { stations: 6, links: [[0, 5, 9], [5, 1, 3], [1, 5, 2], [1, 2, 6], [2, 1, 5], [0, 3, 8], [3, 4, 2], [4, 3, 1], [4, 2, 7]] }, breaks: 'Melting the rings only once. Here 1 joins with 5 first, and the two of them join with 2 only afterwards.', catches: ['Melts rings only once'] },
    { name: 'A cheap way down to the valley', in: { stations: 4, links: [[0, 2, 3], [2, 3, 4], [3, 0, 1], [3, 1, 5], [1, 0, 1]] }, breaks: 'Giving the valley a link too. Everybody starts there, so nothing has to lead to it.', catches: ['Gives the valley a link too'] },
    { name: 'Middle size, by chance', size: 60, make: (r, n) => byChance(r, n, 8 * n), breaks: 'Trying every choice. With about 8 links to each of 59 stations there are more of them than atoms in a human body.', catches: ['every-choice', 'Opens the shortest ways', 'Always adds the cheapest link outwards'] },
    { name: 'Largest size, ring after ring', size: 500, make: (r, n) => ringAfterRing(r, n), want: ({ links }) => links.filter(([a, b]) => b === a + 1).reduce((s, l) => s + l[2], 0), breaks: 'Every station is drawn to the one behind it, so 498 rings close one after the other. The prices add up to far more than 32 bits hold.', catches: ['every-choice', 'Melts rings only once', 'Takes the cheapest link to each station'] },
    { name: 'Largest size, by chance', size: 500, make: (r, n) => byChance(r, n, 10 * n), breaks: 'Trying every choice, and everything that goes wrong only where rings of many sizes lie in each other.', catches: ['every-choice', 'Does not lower the prices into a ring'] },
  ],
  random(r, n) {
    if (n) return byChance(r, n, 6 * n)
    const stations = r.int(1, 6), links = []
    for (let i = 1; i < stations; i++) if (!r.chance(0.06)) links.push([r.int(0, i - 1), i, r.int(2, 9)])
    if (stations > 1) for (let k = r.int(0, 7); k > 0; k--) { const a = r.int(0, stations - 1), c = r.int(0, stations - 2), b = c < a ? c : c + 1; if (links.filter((l) => l.slice(0, 2).includes(a) && l.slice(0, 2).includes(b)).length < 2) links.push([a, b, r.int(1, 9)]) }
    return { stations, links: r.shuffle(links) }
  },
  worst: (n) => ({ stations: n, links: upTo(n - 1).flatMap((i) => [[i, i + 1, 5], ...(i ? [[i + 1, i, 1]] : [])]) }),
  approaches: [{ code: { js: `
function cheapestOpening(stations, links) {
  let n = stations, start = 0, total = 0;
  let arrows = links.filter((l) => l[1] !== 0);
  while (true) {
    const best = Array(n).fill(0), source = Array(n).fill(-1);
    for (const [a, b, price] of arrows) {
      if (source[b] >= 0 && price >= best[b]) continue;
      best[b] = price;                            //@ cheapest
      source[b] = a;                              //@ cheapest
    }
    for (let x = 0; x < n; x++) {
      if (x === start) continue;
      if (source[x] < 0) return -1;               //@ none
      total += best[x];                           //@ pay
    }
    const group = Array(n).fill(-1), seen = Array(n).fill(-1);
    let count = 0;
    for (let x = 0; x < n; x++) {
      let y = x;
      while (y !== start && seen[y] < 0) {
        seen[y] = x;
        y = source[y];                            //@ follow
      }
      if (y === start || seen[y] !== x) continue;
      for (; group[y] < 0; y = source[y]) group[y] = count;   //@ ring
      count++;
    }
    if (count === 0) return total;                //@ end
    for (let x = 0; x < n; x++) if (group[x] < 0) group[x] = count++;
    const next = [];
    for (const [a, b, price] of arrows) {
      if (group[a] !== group[b]) next.push([group[a], group[b], price - best[b]]);   //@ melt
    }
    arrows = next;
    start = group[start];
    n = count;
  }
}
` } }],
}
