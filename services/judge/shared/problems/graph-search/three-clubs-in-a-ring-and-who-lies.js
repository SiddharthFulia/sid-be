// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['number-theory'],
  call: {
    name: 'countLies',
    takes: {
      n: { type: 'int', label: 'Fans', min: 1, max: 50000, most: 7 },
      reports: { type: 'int[][]', label: 'Reports (a, b, 1 beats, 0 same)', min: 0, max: 49999, least: 0, upTo: 100000, most: 8 },
    },
    gives: 'int',
    valid({ n, reports }) {
      if (reports.some((x) => x.length !== 3)) return 'Each report needs two fans and a 1 or 0, such as [0, 3, 1].'
      if (reports.some((x) => x[2] > 1)) return 'The third number of a report is 1 for “beats” or 0 for “same club”.'
      const far = reports.flatMap(([a, b]) => [a, b]).find((x) => x >= n)
      if (far !== undefined) return `There is no fan ${far}. With ${n} ${n === 1 ? 'fan' : 'fans'} the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 5, reports: [[0, 1, 1], [2, 3, 1], [1, 2, 1], [0, 3, 1], [4, 4, 1], [4, 2, 0], [4, 0, 1]] }, out: 2, why: 'After the first three reports 3 is in the club of 0, so the club of 0 cannot beat that of 3. And no club beats itself, so the fifth report is a lie too. The last one is fine: 4 is in the club of 2, which beats that of 3, and 0 is in the club of 3.' },
    { in: { n: 3, reports: [[0, 1, 0], [1, 2, 1], [2, 0, 0], [0, 2, 1]] }, out: 1, why: '0 and 1 are in one club, and it beats the club of 2. So 2 and 0 are not in the same club, and the third report is a lie. The fourth one says what is known already.' },
    { in: { n: 3, reports: [[0, 1, 1], [1, 2, 1], [2, 0, 1], [0, 2, 1]] }, out: 1, why: 'The first three go once round the ring and fit together. The club of 2 beats that of 0, so the club of 0 does not beat that of 2.' },
  ],
  hidden: [
    { name: 'One fan, nothing said', in: { n: 1, reports: [] }, breaks: 'Code that looks at a first report without asking whether there is one.' },
    { name: 'The same fan twice', in: { n: 2, reports: [[1, 1, 0], [1, 1, 1], [1, 1, 1]] }, breaks: 'Skipping reports about a single fan. That 1 is in the club of 1 is true, that this club beats itself is a lie each time.', catches: ['Skips reports about one fan'] },
    { name: 'There and back', in: { n: 2, reports: [[0, 1, 1], [1, 0, 1]] }, breaks: 'Checking only that the two are not in one club. They are not, but it is the club of 0 that beats that of 1, not the other way round.', catches: ['Asks for only one of the two contradictions'] },
    { name: 'Once round the ring', in: { n: 4, reports: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 0, 0], [2, 0, 1]] }, breaks: 'Counting places without going round. 3 stands three places behind 0, and that is the same club again.', catches: ['Counts the places without going round'] },
    { name: 'Nobody spoke about these two', in: { n: 4, reports: [[0, 1, 0], [1, 2, 0], [2, 3, 1], [0, 3, 0]] }, breaks: 'Comparing only with earlier reports about the same two fans. There is none about 0 and 3, but 0 is in the club of 2, and that one beats the club of 3.', catches: ['Compares only reports on the same two'] },
    { name: 'Two pairs are joined', in: { n: 4, reports: [[0, 1, 1], [2, 3, 1], [1, 2, 0], [0, 2, 1]] }, breaks: 'Joining two groups as if the report were about their tops. It is about 1 and 2, and from it follows that the club of 0 beats that of 2.', catches: ['Joins the tops with the word of the report'] },
    { name: 'The same question twice', in: { n: 4, reports: [[2, 3, 1], [1, 2, 1], [0, 1, 1], [0, 3, 0], [0, 3, 0]] }, breaks: 'Hanging 3 directly below the top without adding up its way. The first answer is still right, the second is not.', catches: ['Shortens the ways without adding them up'] },
    { name: 'A lie that would spoil the rest', in: { n: 3, reports: [[0, 1, 1], [1, 2, 1], [1, 2, 0], [2, 0, 1], [0, 2, 1]] }, breaks: 'Believing a lie after counting it. If 1 were in the club of 2, the next report would look like a lie as well.', catches: ['Believes the lies too'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'A search through the believed reports for each new one. Most fans hang together here, so every search is long.', catches: ['search-the-reports', 'Compares only reports on the same two'] },
    { name: 'Largest size, asked end to end', size: 100000, make: 'worst', want: ({ n, reports }) => reports.length - n + 1, breaks: 'A search from one end of the chain to the other. 50,001 reports ask about the first and the last of 50,000 fans.', catches: ['search-the-reports', 'Compares only reports on the same two'] },
    { name: 'Largest size, hung on in front', size: 100000, make: (r, n) => { const h = n >> 1; return { n: h, reports: [...range(1, h).map((i) => [h - 1 - i, h - i, 1]), ...range(0, h + 1).map(() => { const a = r.int(0, h - 1); return [a, h - 1, r.int(0, 1)] })] } }, breaks: 'Climbing by recursion, or searching the links anew for each report. The fans form one chain, and a way through it can have 49,999 steps.', catches: ['Counts the places without going round', 'search-the-reports'] },
  ],
  random(r, n) {
    const size = n ?? r.int(1, 8), fans = n ? Math.max(1, Math.min(50000, size >> 1)) : r.int(1, 5), club = r.ints(fans, 0, 2)
    return {
      n: fans,
      reports: r.list(size, () => {
        const a = r.int(0, fans - 1), b = r.int(0, fans - 1), far = (club[b] - club[a] + 3) % 3
        if (r.chance(n ? 0.1 : 0.3)) return [a, b, r.int(0, 1)]
        return far === 2 ? [b, a, 1] : [a, b, far]
      }),
    }
  },
  worst(n) {
    // With 3k + 2 fans the club of the first beats that of the last, so each “same club” is a lie.
    let h = Math.max(2, n >> 1)
    while (h % 3 !== 2) h--
    return { n: h, reports: range(0, Math.max(n, 2)).map((i) => (i < h - 1 ? [i, i + 1, 1] : [0, h - 1, 0])) }
  },
  approaches: [{ code: { js: `
function countLies(n, reports) {
  const parent = Array.from({ length: n }, (_, x) => x);    //@ begin
  const shift = Array(n).fill(0);                           //@ begin

  function top(x) {
    let root = x, total = 0;
    while (parent[root] !== root) {
      total += shift[root];
      root = parent[root];
    }
    while (x !== root) {
      const above = parent[x], rest = total - shift[x];
      parent[x] = root;
      shift[x] = total % 3;
      x = above;
      total = rest;
    }
    return root;
  }

  let lies = 0;
  for (const [a, b, beats] of reports) {
    const p = top(a), q = top(b);                           //@ climb
    if (p !== q) {
      parent[q] = p;                                        //@ join
      shift[q] = (beats + shift[a] - shift[b] + 3) % 3;     //@ join
    } else if ((shift[b] - shift[a] + 3) % 3 !== beats) {
      lies++;                                               //@ lie
    }
  }
  return lies;                                              //@ end
}
` } }],
}
