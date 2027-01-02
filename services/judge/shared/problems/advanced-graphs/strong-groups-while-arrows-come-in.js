// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
function longRides(r, n) {
  const huts = Math.max(3, n >> 1), line = upTo(Math.min(n - 1, huts - 1)).map((k) => [huts - 2 - k, huts - 1 - k])
  return { huts, trails: [...line, ...r.list(n - line.length, () => { const b = r.int(1, Math.max(1, huts >> 3)); return [r.int(0, b - 1), b] })] }
}
function dice(seed) {
  let s = seed
  return { int: (a, b) => { s = (s * 48271 + 11) % 2147483647; return a + (s % (b - a + 1)) }, list: (k, make) => upTo(k).map(make) }
}
export default {
  level: 'very hard',
  sections: ['offline-methods', 'graph-search'],
  call: {
    name: 'pairsThereAndBack',
    takes: {
      huts: { type: 'int', label: 'Huts', min: 1, max: 50000, most: 7 },
      trails: { type: 'int[][]', label: 'Trails in the order of opening', min: 0, max: 49999, least: 1, upTo: 50000, most: 8 },
    },
    gives: 'int[]',
    valid({ huts, trails }) {
      if (trails.some((t) => t.length !== 2)) return 'Each trail needs two huts, such as [0, 3].'
      const far = trails.flat().find((x) => x >= huts)
      if (far !== undefined) return `There is no hut ${far}. The last one is ${huts - 1}.`
    },
  },
  examples: [
    { in: { huts: 6, trails: [[0, 1], [1, 2], [2, 0], [3, 4], [2, 3], [4, 3], [4, 1], [4, 5]] }, out: [0, 0, 3, 3, 3, 4, 10, 10], why: 'On day 3 a round over 0, 1 and 2 is closed, on day 6 one over 3 and 4. The trail of day 7 leads from the second round back to the first. From hut 5 nobody ever gets away.' },
    { in: { huts: 4, trails: [[1, 3], [1, 3], [2, 2], [3, 1]] }, out: [0, 0, 0, 1], why: 'A second trail from 1 to 3 does not lead back, and the one from 2 to itself joins nobody. Only the last trail closes a round.' },
    { in: { huts: 4, trails: [[0, 1], [1, 0], [2, 3], [3, 2], [1, 2], [3, 0]] }, out: [0, 1, 1, 2, 2, 6], why: 'Two pairs for some days. The last trail makes one large round out of both, and among four huts there are six pairs.' },
  ],
  time: 2000,
  hidden: [
    { name: 'A trail to its own hut', in: { huts: 1, trails: [[0, 0]] }, breaks: 'Counting a hut as a pair with itself. There is only one hut here, so there is no pair at all.' },
    { name: 'The same trail again', in: { huts: 4, trails: [[0, 2], [0, 2], [2, 0], [2, 0]] }, breaks: 'Taking two trails between the same huts for a way there and back. The first two lead in the same direction.', catches: ['Ignores the direction', 'Counts every pair twice'] },
    { name: 'A round of four', in: { huts: 4, trails: [[2, 0], [0, 3], [3, 1], [1, 2]] }, breaks: 'Looking only for a trail that leads straight back. Here the way back passes two other huts.', catches: ['Looks only for a trail straight back', 'Joins only the two ends of the new trail', 'Counts a way in one direction'] },
    { name: 'Many on one way back', in: { huts: 6, trails: [[0, 5], [5, 2], [2, 4], [4, 1], [3, 0], [1, 3]] }, breaks: 'Joining only the ends of the new trail. Four more huts lie on the way back, and all of them belong to the group.', catches: ['Joins only the two ends of the new trail'] },
    { name: 'Two rounds, one way across', in: { huts: 5, trails: [[0, 1], [1, 0], [2, 3], [3, 4], [4, 2], [1, 3]] }, breaks: 'Joining two groups because a trail leads from one to the other. Without one that leads back they stay apart.', catches: ['Ignores the direction', 'Counts a way in one direction'] },
    { name: 'A round of rounds', in: { huts: 6, trails: [[0, 1], [1, 0], [2, 3], [3, 2], [4, 5], [5, 4], [1, 2], [3, 4], [5, 0]] }, breaks: 'Forgetting earlier joins when later trails are looked at. The last round closes only because each pair counts as one point.', catches: ['Treats later days as if nothing was joined'] },
    { name: 'Backwards in time', in: { huts: 5, trails: [[3, 4], [2, 3], [1, 2], [0, 1], [4, 2], [3, 0]] }, breaks: 'Counting a pair from the day of its first trail on. All trails of the first round are there long before it closes.', catches: ['Counts a way in one direction', 'Joins only the two ends of the new trail'] },
    { name: 'Joined, then joined again', in: { huts: 5, trails: [[0, 1], [1, 0], [1, 2], [2, 3], [3, 0], [3, 4], [4, 2]] }, breaks: 'Using the old hut numbers after huts were joined. The round on day 5 goes in at one hut of the first pair and out at the other.', catches: ['Treats later days as if nothing was joined'] },
    { name: 'Largest size, one round', size: 50000, make: (r, n) => { const at = r.shuffle(upTo(n)); return { huts: n, trails: r.shuffle(at.map((x, i) => [x, at[(i + 1) % n]])) } }, want: ({ huts }) => [...Array(huts - 1).fill(0), (huts * (huts - 1)) / 2], breaks: 'Multiplying 50,000 by 49,999 in 32 bits. And searching the whole park again on each of the 50,000 days.', catches: ['all-groups-every-day'] },
    { name: 'Largest size, long rides', size: 50000, make: (r, n) => longRides(r, n), want: ({ trails }) => trails.map(() => 0), breaks: 'Searching a way back for each trail. Nobody ever comes back here, but a ride goes on over thousands of huts.', catches: ['all-groups-every-day', 'search-the-way-back'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Finding all groups anew every day, or searching a way back for each trail. Once many huts hang together, each search goes through thousands of them.', catches: ['all-groups-every-day', 'search-the-way-back'] },
    { name: 'Largest size, there and then back', size: 50000, make: (r, n) => { const m = n >> 1; return { huts: m + 1, trails: [...upTo(m).map((i) => [i, i + 1]), ...r.shuffle(upTo(m)).map((i) => [i + 1, i])] } }, breaks: 'Searching a way back for each trail. First a long line is opened in one direction, then each of its trails backwards, in any order.', catches: ['all-groups-every-day', 'search-the-way-back', 'Ignores the direction'] },
  ],
  random(r, n) {
    const huts = n ? Math.max(2, Math.floor(n * 0.6)) : r.int(1, 6), count = n ?? (huts === 1 ? 1 : r.int(1, 8))
    const trails = r.list(count, () => { const a = r.int(0, huts - 1); return [a, huts > 1 ? (a + r.int(1, huts - 1)) % huts : a] })
    if (r.chance(0.2)) { const x = r.int(0, huts - 1); trails[r.int(0, count - 1)] = [x, x] }
    // Three trails between two huts do not fit into a small picture
    const met = (k) => trails.slice(0, k).filter(([a, b]) => Math.min(a, b) === Math.min(...trails[k]) && Math.max(a, b) === Math.max(...trails[k])).length
    return { huts, trails: n ? trails : trails.filter((_, k) => met(k) < 2) }
  },
  worst: (n) => { const r = dice(n); return longRides(r, n) },
  approaches: [{ code: { js: `
function pairsThereAndBack(huts, trails) {
  const m = trails.length;
  const start = trails.map((t) => t[0]), goal = trails.map((t) => t[1]);
  const boss = Array.from({ length: huts }, (_, x) => x), size = Array(huts).fill(1);
  const first = Array(huts).fill(-1), num = Array(huts).fill(0), low = Array(huts).fill(0);
  const after = Array(m).fill(0), answer = Array(m).fill(0);
  let pairs = 0;

  function find(x) {
    while (boss[x] !== x) x = boss[x] = boss[boss[x]];
    return x;
  }

  function findGroups(early) {
    for (const i of early) {
      const a = start[i] = find(start[i]), b = goal[i] = find(goal[i]);
      num[a] = num[b] = 0;
      after[i] = first[a];
      first[a] = i;
    }
    let count = 0;
    for (const i of early) {
      if (num[start[i]] !== 0) continue;
      const way = [start[i]], still = [start[i]];
      num[start[i]] = low[start[i]] = ++count;
      while (way.length > 0) {
        const x = way[way.length - 1], k = first[x];
        if (k >= 0) {
          first[x] = after[k];
          const y = goal[k];
          if (num[y] === 0) {
            num[y] = low[y] = ++count;
            way.push(y);
            still.push(y);
          } else if (num[y] > 0 && num[y] < low[x]) {
            low[x] = num[y];
          }
          continue;
        }
        way.pop();
        if (low[x] === num[x]) {
          let y = -1;
          while (y !== x) {
            y = still.pop();
            num[y] = -1 - x;                      // one negative mark for the whole group
          }
        } else {
          const up = way[way.length - 1];
          if (low[x] < low[up]) low[up] = low[x];
        }
      }
    }
  }

  function halve(lo, hi, part) {
    if (part.length === 0 || lo === hi) {
      for (const i of lo < m ? part : []) {
        const p = find(start[i]), q = find(goal[i]);
        if (p === q) continue;
        pairs += size[p] * size[q];               //@ join
        boss[q] = p;                              //@ join
        size[p] += size[q];
      }
      for (let day = lo; day <= hi && day < m; day++) answer[day] = pairs;   //@ write
      return;
    }
    const mid = (lo + hi) >> 1, early = part.filter((i) => i <= mid);
    findGroups(early);                            //@ middle
    const left = [], right = [];
    for (const i of part) {
      const inside = i <= mid && num[start[i]] === num[goal[i]];
      (inside ? left : right).push(i);            //@ split
    }
    halve(lo, mid, left);
    halve(mid + 1, hi, right);
  }

  halve(0, m, trails.map((_, i) => i));           //@ begin
  return answer;                                  //@ end
}
` } }],
}
