// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const min = (x) => (x === 1 ? '1 minute' : `${x} minutes`)
const countAt = (n, streets) => { const at = Array(n).fill(0); for (const [a, b] of streets) { at[a]++; at[b]++ } return at }
const oddOnes = (n, streets) => countAt(n, streets).flatMap((x, i) => (x % 2 ? [i] : []))
const connected = (n, streets) => { const seen = new Set([0]); for (const x of seen) for (const [a, b] of streets) { if (a === x) seen.add(b); if (b === x) seen.add(a) } return seen.size === n }
function townOf(n, int, singles) {
  const used = new Set(), streets = [], key = (a, b) => Math.min(a, b) * n + Math.max(a, b)
  const free = (a, b) => a !== b && !used.has(key(a, b)), put = (a, b) => { used.add(key(a, b)); streets.push([a, b, int(1, 60)]) }
  for (const i of upTo(n)) if (free(i, (i + 1) % n)) put(i, (i + 1) % n)
  for (let tries = 0; tries < 20 * n && streets.length + 3 <= 2.5 * n - singles; tries++) {
    const [a, b, c] = [int(0, n - 1), int(0, n - 1), int(0, n - 1)]
    if (a !== c && free(a, b) && free(b, c) && free(c, a)) { put(a, b); put(b, c); put(c, a) }
  }
  const even = upTo(n)
  for (let left = singles, tries = 0; left > 0 && tries < 999; tries++) {
    const a = even[int(0, even.length - 1)], b = even[int(0, even.length - 1)]
    if (!free(a, b)) continue
    put(a, b); left--
    even.splice(even.indexOf(a), 1); even.splice(even.indexOf(b), 1)
  }
  return { n, streets }
}
export default {
  level: 'very hard',
  sections: ['shortest-paths'],
  call: {
    name: 'sweepingMinutes',
    takes: {
      n: { type: 'int', label: 'Crossings', min: 2, max: 100, most: 7 },
      streets: { type: 'int[][]', label: 'Streets (a, b, minutes)', min: 0, max: 99, least: 1, upTo: 250, most: 9 },
    },
    gives: 'int',
    valid({ n, streets }) {
      if (streets.some((s) => s.length !== 3)) return 'Each street needs two crossings and its minutes, such as [0, 3, 4].'
      if (streets.some(([a, b]) => a === b)) return 'A street has to join two different crossings.'
      const far = streets.flatMap(([a, b]) => [a, b]).find((x) => x >= n)
      if (far !== undefined) return `There is no crossing ${far}. With ${n} crossings the last one is ${n - 1}.`
      if (streets.some((s) => s[2] < 1 || s[2] > 60)) return 'A drive along a street takes 1 to 60 minutes.'
      if (new Set(streets.map(([a, b]) => Math.min(a, b) * n + Math.max(a, b))).size < streets.length) return 'Between two crossings there may be only one street.'
      if (!connected(n, streets)) return 'From every crossing there has to be a way to every other one.'
      if (oddOnes(n, streets).length > 18) return 'At most 18 crossings may have an odd number of streets.'
    },
  },
  examples: [
    { in: { n: 6, streets: [[0, 1, 9], [0, 3, 4], [0, 4, 5], [1, 2, 2], [1, 5, 9], [2, 5, 2], [3, 4, 4], [4, 5, 2]] }, out: 46, why: 'All streets once are 37 minutes. In the round A, D, E, A, E, F, C, B, C, F, B, A the streets A–E, B–C and C–F are driven twice: 5 + 2 + 2 = 9 minutes more.' },
    { in: { n: 5, streets: [[0, 1, 3], [1, 2, 4], [2, 0, 6], [2, 3, 1], [3, 4, 5], [4, 2, 7]] }, out: 26, why: 'Two loops that touch at crossing C. The round A, B, C, D, E, C, A drives every street once, so nothing is added to the 26 minutes.' },
    { in: { n: 4, streets: [[3, 0, 6], [3, 1, 2], [3, 2, 11]] }, out: 38, why: 'Three dead ends. Who drives into one has to come out again, so each street counts twice: 2 · (6 + 2 + 11) = 38 minutes.' },
  ],
  hidden: [
    { name: 'A single street', in: { n: 2, streets: [[1, 0, 60]] }, breaks: 'Code that adds up all streets and overlooks the odd crossings.', catches: ['Adds up all streets and overlooks the odd crossings'] },
    { name: 'A ring', in: { n: 4, streets: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 0, 1]] }, breaks: 'Code that drives back along a street although it need not: here every crossing has two streets, so each is driven once.' },
    { name: 'Everybody with everybody', in: { n: 4, streets: [[0, 1, 5], [0, 2, 9], [0, 3, 4], [1, 2, 3], [1, 3, 8], [2, 3, 7]] }, breaks: 'Code that adds up all streets and overlooks the odd crossings.', catches: ['Adds up all streets and overlooks the odd crossings'] },
    { name: 'A row', in: { n: 4, streets: [[0, 1, 5], [1, 2, 4], [2, 3, 5]] }, breaks: 'Code that repeats the cheapest street at every odd crossing.', catches: ['Adds up all streets and overlooks the odd crossings', 'Repeats the cheapest street at every odd crossing'] },
    { name: 'The nearest two in the middle of a row', in: { n: 5, streets: [[0, 1, 5], [1, 2, 4], [2, 3, 5], [1, 4, 6], [4, 2, 6]] }, breaks: 'Code that always pairs the two odd crossings that are nearest to each other.', catches: ['Adds up all streets and overlooks the odd crossings', 'Always pairs the two odd crossings that are nearest to each other', 'Repeats the cheapest street at every odd crossing'] },
    { name: 'The nearest two on a ring', in: { n: 6, streets: [[0, 1, 2], [1, 2, 3], [2, 3, 2], [3, 0, 20], [0, 4, 9], [4, 2, 8], [1, 5, 7], [5, 3, 9]] }, breaks: 'Code that adds up all streets and overlooks the odd crossings.', catches: ['Adds up all streets and overlooks the odd crossings'] },
    { name: 'The detour is shorter than the street', in: { n: 4, streets: [[0, 1, 30], [0, 2, 2], [2, 1, 2], [0, 3, 3], [3, 1, 3]] }, breaks: 'Code that repairs a pair only along the one street that joins the two.', catches: ['Adds up all streets and overlooks the odd crossings', 'Repairs a pair only along the one street that joins the two'] },
    { name: 'Six odd crossings', in: { n: 6, streets: [[0, 1, 4], [1, 2, 9], [2, 3, 3], [3, 4, 8], [4, 5, 5], [5, 0, 7], [0, 3, 12], [1, 4, 6], [2, 5, 10]] }, breaks: 'Code that adds up all streets and overlooks the odd crossings.', catches: ['Adds up all streets and overlooks the odd crossings'] },
    { name: 'Five dead ends at one crossing', in: { n: 6, streets: [[5, 0, 1], [5, 1, 2], [2, 5, 3], [5, 3, 4], [4, 5, 5]] }, breaks: 'Code that adds up all streets and overlooks the odd crossings.', catches: ['Adds up all streets and overlooks the odd crossings'] },
    { name: 'A ladder', in: { n: 8, streets: [[0, 1, 2], [1, 2, 7], [2, 3, 2], [4, 5, 2], [5, 6, 7], [6, 7, 2], [0, 4, 4], [1, 5, 3], [2, 6, 3], [3, 7, 4]] }, breaks: 'Code that repeats the cheapest street at every odd crossing, or that adds up all streets and overlooks the odd crossings.', catches: ['Adds up all streets and overlooks the odd crossings', 'Repeats the cheapest street at every odd crossing'] },
    { name: 'A triangle with an arm of two streets', in: { n: 5, streets: [[1, 0, 5], [2, 0, 5], [3, 2, 9], [4, 3, 4], [2, 4, 5]] }, breaks: 'Code that repairs a pair only along the one street that joins the two, or that adds up all streets and overlooks the odd crossings.', catches: ['Adds up all streets and overlooks the odd crossings', 'Repairs a pair only along the one street that joins the two'] },
    { name: 'Random, size 100', size: 100, make: 'random', breaks: 'Ways that are right but too slow. “Try which streets to drive twice” and “Repair the odd crossings in pairs” run out of time here.', catches: ['try-second-drives', 'form-pairs', 'Adds up all streets and overlooks the odd crossings', 'Always pairs the two odd crossings that are nearest to each other', 'Repeats the cheapest street at every odd crossing'] },
    { name: 'Hardest, size 100', size: 100, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try which streets to drive twice” and “Repair the odd crossings in pairs” run out of time here.', catches: ['try-second-drives', 'form-pairs', 'Adds up all streets and overlooks the odd crossings', 'Always pairs the two odd crossings that are nearest to each other', 'Repeats the cheapest street at every odd crossing'] },
  ],
  random(r, n) {
    if (n === undefined) {
      // A tree and a few more streets
      const size = r.int(2, 6), used = new Set(), streets = [], put = (a, b) => { const k = Math.min(a, b) * 9 + Math.max(a, b); if (a !== b && !used.has(k)) { used.add(k); streets.push([a, b, r.chance(0.3) ? r.int(10, 40) : r.int(1, 9)]) } }
      for (let i = 1; i < size; i++) put(i, r.int(0, i - 1))
      for (let more = r.int(0, 4); more > 0 && streets.length < 9; more--) put(r.int(0, size - 1), r.int(0, size - 1))
      return { n: size, streets: r.shuffle(streets) }
    }
    return townOf(n, (a, b) => r.int(a, b), Math.min(9, Math.floor(n / 4)))
  },
  worst(n) {
    let seed = 7
    const int = (a, b) => { seed = (seed * 1103515245 + 12345) % 2147483648; return a + (Math.floor(seed / 65536) % (b - a + 1)) }
    return townOf(Math.max(4, n), int, Math.min(9, Math.floor(n / 4)))
  },
  approaches: [{ code: { js: `
function sweepingMinutes(n, streets) {
  const dist = Array.from({ length: n }, () => Array(n).fill(Infinity));
  const count = Array(n).fill(0);
  let sum = 0;
  for (const [a, b, minutes] of streets) {
    dist[a][b] = dist[b][a] = minutes;
    count[a]++;
    count[b]++;
    sum += minutes;
  }
  const odd = [...count.keys()].filter((i) => count[i] % 2 === 1);   //@ odd

  for (let mid = 0; mid < n; mid++) {
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        dist[a][b] = Math.min(dist[a][b], dist[a][mid] + dist[mid][b]);
      }
    }
  }

  const k = odd.length;
  const best = Array(1 << k).fill(Infinity);
  best[0] = 0;                                 //@ none
  for (let done = 0; done < 1 << k; done++) {
    let first = 0;
    while (done >> first & 1) first++;
    for (let other = first + 1; other < k; other++) {
      if (done >> other & 1) continue;         //@ partner
      const now = done | 1 << first | 1 << other;
      const cost = best[done] + dist[odd[first]][odd[other]];
      best[now] = Math.min(best[now], cost);   //@ better
    }
  }
  return sum + best[best.length - 1];          //@ end
}
` } }],
}
