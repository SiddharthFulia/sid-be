// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const FIRST = [[0, 1], [1, 4], [3, 1], [1, 4], [3, 4], [3, 2], [4, 3], [2, 0]]
const mixed = (r, n) => r.shuffle(range(0, n))
export default {
  level: 'very hard',
  sections: ['shortest-paths', 'search-trees'],
  call: {
    name: 'fewestDays',
    takes: {
      places: { type: 'int', label: 'Number of hamlets', min: 1, max: 50000, most: 6 },
      roads: { type: 'int[][]', label: 'Road of each day [from, to]', min: 0, max: 49999, least: 1, upTo: 100000, most: 10, width: 2 },
    },
    gives: 'int',
    valid: ({ places, roads }) => (roads.some(([a, b]) => a >= places || b >= places) ? `The hamlets are numbered from 0 to ${places - 1}.` : undefined),
  },
  examples: [
    { in: { places: 5, roads: FIRST }, out: 5, why: 'The days 3 to 7, counted from 0, clear 1–4, 3–4, 2–3, 3–4 again and 0–2. These join all five hamlets. No run of 4 days does.' },
    { in: { places: 4, roads: [[2, 0], [3, 1], [0, 2], [3, 3]] }, out: -1, why: 'No road ever leads from 0 or 2 to 1 or 3. The last one begins and ends at 3.' },
    { in: { places: 3, roads: [[0, 1], [1, 0], [1, 2]] }, out: 2, why: 'The last two days are enough. On the first day the same road is cleared as on the second.' },
  ],
  hidden: [
    { name: 'One hamlet', in: { places: 1, roads: [[0, 0]] }, breaks: 'Waiting for the last two groups to be joined. Here there is one group from the start, and no road has to be cleared.', catches: ['Finds no run for a single hamlet'] },
    { name: 'The same road every day', in: { places: 2, roads: [[1, 0], [0, 1], [0, 1], [1, 1]] }, breaks: 'Moving the first day behind each road that falls out. The last road leads back to where it begins and is needless at once.', catches: ['Begins right behind the day that falls out'] },
    { name: 'Two rings side by side', in: { places: 6, roads: [[4, 1], [0, 3], [1, 5], [3, 2], [2, 0], [5, 4]] }, breaks: 'Counting hamlets that have a clear road. After four days all six have one, but no road ever leads from one ring to the other.', catches: ['Takes a hamlet with a clear road as joined'] },
    { name: 'The first road comes again', in: { places: 4, roads: [[1, 3], [3, 1], [3, 0], [2, 3]] }, breaks: 'Leaving out the new road because its hamlets are joined already. Then day 0 stays in the run for ever.', catches: ['Keeps the old roads when a ring closes', 'Plans one run behind the other'] },
    { name: 'An old road far from the ring', in: { places: 5, roads: [[4, 0], [1, 2], [2, 3], [3, 1], [0, 3]] }, breaks: 'Taking the oldest road of the ring for the oldest of all. 1–2 falls out, but 0–4 is older and the only way to 4.', catches: ['Takes a hamlet with a clear road as joined', 'Begins right behind the day that falls out', 'Throws the old link away'] },
    { name: 'The next run overlaps', in: { places: 4, roads: [[0, 2], [3, 2], [2, 3], [0, 3], [1, 0], [2, 1]] }, breaks: 'Beginning the next run behind the last one. The best run shares days with the first one that is enough.', catches: ['Keeps the old roads when a ring closes', 'Plans one run behind the other', 'Throws the old link away'] },
    { name: 'A hamlet changes its boss', in: { places: 5, roads: [[1, 2], [3, 0], [4, 1], [1, 3], [3, 4]] }, breaks: 'Giving a hamlet a new link and forgetting the old one. With it, a whole group gets lost.', catches: ['Takes a hamlet with a clear road as joined', 'Throws the old link away'] },
    { name: 'Roads that lead back', in: { places: 3, roads: [[0, 0], [1, 2], [1, 1], [2, 2], [0, 2], [0, 0]] }, breaks: 'Skipping the days of roads that join nothing. They lie inside the run and have to be counted.' },
    { name: 'Every day is needed', in: { places: 6, roads: [[5, 2], [2, 0], [0, 4], [4, 1], [1, 3]] }, breaks: 'Stopping a day too early. The hamlets lie in one line, and the last one is joined on the last day.' },
    { name: 'Largest size, by chance', size: 100000, make: (r, n, places = Math.max(2, Math.floor(n / 20))) => ({ places, roads: r.list(n, () => [r.int(0, places - 1), r.int(0, places - 1)]) }), breaks: 'Beginning anew for each first day. It takes thousands of days until the last hamlet is joined, and there are 100,000 first days.', catches: ['Begins right behind the day that falls out', 'Keeps the old roads when a ring closes', 'Plans one run behind the other', 'Throws the old link away', 'each-first-day'] },
    { name: 'Largest size, round and round', size: 100000, make: (r, n, places = Math.max(2, n >> 1)) => ({ places, roads: range(0, n).map((i) => [i % places, (i + 1) % places]) }), want: ({ places }) => places - 1, breaks: 'Long ways. The plough drives in a circle from number to number. Each later road closes a ring of 50,000 hamlets, and without lots they all hang in one chain.', catches: ['Throws the old link away', 'each-first-day', 'walk-round-the-ring: python, js, cpp'], near: ['walk-round-the-ring: java'] },
    { name: 'Largest size, one hamlet stays alone', size: 100000, make: (r, n, places = Math.max(3, n >> 1), at = mixed(r, places)) => ({ places, roads: range(0, n).map((i) => [at[i % (places - 1)], at[(i + 1) % (places - 1)]]) }), want: () => -1, breaks: 'Hoping that a run ends early. No road ever leads to one of the hamlets, so each run goes on to the last day.', catches: ['each-first-day', 'walk-round-the-ring'] },
    { name: 'Largest size, first and last day needed', size: 100000, make: (r, n, places = Math.max(4, n >> 1), at = mixed(r, places)) => ({ places, roads: range(0, n).map((i) => (i === 0 ? [at[0], at[2]] : i === n - 1 ? [at[1], at[2]] : [at[2 + (i % (places - 2))], at[2 + ((i + 1) % (places - 2))]])) }), want: ({ roads }) => roads.length, breaks: 'Letting go of the first day too early. Two hamlets have only one road each, on the very first and the very last day.', catches: ['Begins right behind the day that falls out', 'Throws the old link away', 'each-first-day', 'walk-round-the-ring'] },
  ],
  random(r, n) {
    if (n) { const places = Math.max(2, n >> 3); return { places, roads: r.list(n, () => [r.int(0, places - 1), r.int(0, places - 1)]) } }
    const places = r.int(1, 6)
    return { places, roads: r.list(r.int(1, 10), () => [r.int(0, places - 1), r.int(0, places - 1)]) }
  },
  worst: (n) => { const places = Math.max(2, n >> 2); return { places, roads: range(0, n).map((i) => [(i * 7) % places, (i * 7 + 7) % places]) } },
  approaches: [{ code: { js: `
function fewestDays(places, roads) {
  if (places === 1) return 0;                    //@ alone
  const up = new Int32Array(places).map((_, x) => x);   //@ begin
  const since = new Int32Array(places).fill(-1);   //@ begin
  const lot = new Int32Array(places);
  for (let x = 0, seed = 1; x < places; x++) {   //@ begin
    seed = (seed * 16807) % 2147483647;
    lot[x] = seed;                               //@ begin
  }
  const needed = new Uint8Array(roads.length).fill(1);   //@ begin
  let groups = places, first = 0, best = roads.length + 1;   //@ begin
  for (let today = 0; today < roads.length; today++) {
    let [a, b] = roads[today], day = today;      //@ today
    while (day >= 0) {
      while (since[a] > day) a = up[a];          //@ climb
      while (since[b] > day) b = up[b];          //@ climb
      if (a === b) break;
      if (lot[a] > lot[b]) [a, b] = [b, a];
      const boss = up[a], older = since[a];
      up[a] = b;                                 //@ hang
      since[a] = day;                            //@ hang
      a = boss;                                  //@ free
      day = older;                               //@ free
    }
    if (day >= 0) needed[day] = 0;               //@ drop
    else groups--;                               //@ join
    if (groups === 1) {
      while (!needed[first]) first++;            //@ trim
      best = Math.min(best, today - first + 1);  //@ trim
    }
  }
  return best <= roads.length ? best : -1;       //@ end
}
` } }],
}
