// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (k, one) => (k === 1 ? `1 ${one}` : `${k} ${one}s`)
const beachOf = (cells) => cells.map((row) => row.join(''))
function rolledBeach(r, rows, cols, rocks, water) {
  const cells = range(0, rows).map(() => range(0, cols).map(() => (r.chance(rocks) ? '#' : r.chance(water) ? '~' : '.')))
  const you = r.int(0, rows * cols - 1), stairs = (you + r.int(1, rows * cols - 1)) % (rows * cols)
  cells[Math.floor(you / cols)][you % cols] = 'Y'
  cells[Math.floor(stairs / cols)][stairs % cols] = 'D'
  return beachOf(cells)
}
function lane(n) {
  const list = []
  for (let r = 0; r < n; r += 2) { for (let c = 0; c < n; c++) list.push([r, r % 4 ? n - 1 - c : c]); if (r + 2 < n) list.push([r + 1, r % 4 ? 0 : n - 1]) }
  return list
}
const SPREAD = {
  python: `
NEVER = 10 ** 9

def minutes(beach, sign):
    """The minute in which each field is reached from the fields with this sign."""
    rows, cols = len(beach), len(beach[0])
    time = [[NEVER] * cols for _ in range(rows)]
    queue = [(r, c) for r in range(rows) for c in range(cols) if beach[r][c] == sign]
    for r, c in queue:
        time[r][c] = 0
    for r, c in queue:                               # the list grows while it is read
        for i, k in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if not (0 <= i < rows and 0 <= k < cols) or beach[i][k] == "#":
                continue
            if time[i][k] == NEVER:
                time[i][k] = time[r][c] + 1
                queue.append((i, k))
    return time
`,
  js: `
const NEVER = 1e9;
const beside = (r, c) => [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]];
const inside = (beach, r, c) => r >= 0 && c >= 0 && r < beach.length && c < beach[0].length;

// The minute in which each field is reached from the fields with this sign
function minutes(beach, sign) {
  const time = beach.map((row) => new Array(row.length).fill(NEVER)), queue = [];
  beach.forEach((row, r) => [...row].forEach((x, c) => {
    if (x === sign) { time[r][c] = 0; queue.push([r, c]); }
  }));
  for (const [r, c] of queue) {                      // the list grows while it is read
    for (const [i, k] of beside(r, c)) {
      if (!inside(beach, i, k) || time[i][k] < NEVER || beach[i][k] === '#') continue;
      time[i][k] = time[r][c] + 1;
      queue.push([i, k]);
    }
  }
  return time;
}
`,
  java: `
  static final int NEVER = 1_000_000_000;
  static final int[] DOWN = {1, -1, 0, 0}, RIGHT = {0, 0, 1, -1};

  static boolean free(String[] beach, int r, int c) {
    return r >= 0 && c >= 0 && r < beach.length && c < beach[0].length()
        && beach[r].charAt(c) != '#';
  }

  // The minute in which each field is reached from the fields with this sign
  static int[][] minutes(String[] beach, char sign) {
    int rows = beach.length, cols = beach[0].length();
    int[][] time = new int[rows][cols];
    ArrayDeque<int[]> queue = new ArrayDeque<>();
    for (int r = 0; r < rows; r++) {
      for (int c = 0; c < cols; c++) {
        time[r][c] = beach[r].charAt(c) == sign ? 0 : NEVER;
        if (time[r][c] == 0) queue.add(new int[] {r, c});
      }
    }
    while (!queue.isEmpty()) {
      int[] at = queue.poll();
      for (int d = 0; d < 4; d++) {
        int i = at[0] + DOWN[d], k = at[1] + RIGHT[d];
        if (!free(beach, i, k) || time[i][k] < NEVER) continue;
        time[i][k] = time[at[0]][at[1]] + 1;
        queue.add(new int[] {i, k});
      }
    }
    return time;
  }
`,
  cpp: `
const int NEVER = 1000000000;
const int DOWN[] = {1, -1, 0, 0}, RIGHT[] = {0, 0, 1, -1};
typedef vector<vector<int>> Table;

bool isFree(const vector<string>& beach, int r, int c) {
  int rows = beach.size(), cols = beach[0].size();
  return r >= 0 && c >= 0 && r < rows && c < cols && beach[r][c] != '#';
}

// The minute in which each field is reached from the fields with this sign
Table minutes(const vector<string>& beach, char sign) {
  int rows = beach.size(), cols = beach[0].size();
  Table time(rows, vector<int>(cols, NEVER));
  queue<pair<int, int>> queue;
  for (int r = 0; r < rows; r++) {
    for (int c = 0; c < cols; c++) {
      if (beach[r][c] == sign) time[r][c] = 0, queue.emplace(r, c);
    }
  }
  while (!queue.empty()) {
    auto [r, c] = queue.front();
    queue.pop();
    for (int d = 0; d < 4; d++) {
      int i = r + DOWN[d], k = c + RIGHT[d];
      if (!isFree(beach, i, k) || time[i][k] < NEVER) continue;
      time[i][k] = time[r][c] + 1;
      queue.emplace(i, k);
    }
  }
  return time;
}
`,
}
export default {
  level: 'hard',
  sections: ['binary-search', 'graph-search'],
  call: {
    name: 'longestWait',
    takes: { beach: { type: 'string[]', label: 'Rows of the beach', least: 1, upTo: 250, most: 6 } },
    gives: 'int',
    valid({ beach }) {
      const text = beach.join('')
      if (beach.some((row) => row.length !== beach[0].length)) return 'Beach: all rows need the same number of fields.'
      if (beach[0].length > 250) return 'Beach: at most 250 fields in a row.'
      if (/[^.#~YD]/.test(text)) return 'Beach: use . for sand, # for rock, ~ for water, Y for you and D for the stairs.'
      if (text.split('Y').length !== 2 || text.split('D').length !== 2) return 'Beach: exactly one Y and one D have to be there.'
    },
  },
  examples: [
    { in: { beach: ['~#Y...', '~.###.', '#.#.D.', '..#.#.', '......'] }, out: 3, why: 'The water needs 9 minutes to the stairs, you need 6. If you set out after 3 minutes, both arrive in minute 9. You come from the right and the water from the left, so it never meets you before.' },
    { in: { beach: ['~.Y..D'] }, out: 1, why: 'The water needs 5 minutes to the stairs and you need 3. But after a wait of 2 minutes it is at your feet, and it follows you in step all the way. So one minute is the most.' },
    { in: { beach: ['~#Y.D'] }, out: 5, why: 'The rock holds the water back for ever. The beach has 5 fields, so that is the answer.' },
  ],
  hidden: [
    { name: 'The stairs beside you', in: { beach: ['YD'] }, breaks: 'Looking for water that is not there. Nothing ever gets in the way, so the answer is the number of fields, 2.', catches: ['Takes never for too late'] },
    { name: 'Rocks in the way', in: { beach: ['Y.#D', '..#.'] }, breaks: 'Returning the number of fields because no water comes. There is no way to the stairs at all.', catches: ['Forgets that there may be no way'] },
    { name: 'Too late already', in: { beach: ['Y', '.', '.', 'D', '~'] }, breaks: 'Returning the difference as it is. The water needs 1 minute and you need 3, but the answer is -1 and not -2.' },
    { name: 'At the very last moment', in: { beach: ['Y.D.~'] }, breaks: 'Treating the stairs like sand. Both arrive in minute 2, and you come from the other side.', catches: ['Wants to be at the stairs earlier'] },
    { name: 'The water joins your way', in: { beach: ['D#~', '...', 'Y#~'] }, breaks: 'Looking only at the stairs and at the place where you wait. Both are dry long enough, the field between them is not.', catches: ['Looks only at the stairs', 'Looks at the stairs and at your feet'] },
    { name: 'Two ways of the same length', in: { beach: ['..Y..', '.###.', '..D..', '####.', '.....', '~####'] }, breaks: 'Following one shortest way and giving up when it fails. The one on the right is flooded, the one on the left is free.', catches: ['Follows a single shortest way'] },
    { name: 'Water around a rock', in: { beach: ['..#.', '..D.', '...Y', '~...'] }, breaks: 'Asking only one neighbour of the stairs. From below the water follows you in step, from the right you are first.', catches: ['Follows a single shortest way'] },
    { name: 'Rocks and water', in: { beach: ['Y.#..', '..#.D', '~.#..'] }, breaks: 'Asking for the water first. It never comes to the stairs, but neither do you.', catches: ['Forgets that there may be no way'] },
    { name: 'Together before the stairs', in: { beach: ['~####', '##D##', 'Y...~'] }, breaks: 'Saying 0 because you and the water need the same time. You meet one field before the stairs, and there that is too late.', catches: ['Starts from one field with water', 'Looks only at the stairs', 'Looks at the stairs and at your feet'] },
    { name: 'Thirty rows, a reef between', size: 30, make: (r, n) => { const m = n >> 1, cells = range(0, n).map((i) => range(0, n).map(() => (i === m || r.chance(0.15) ? '#' : r.chance(0.003) ? '~' : '.'))); cells[r.int(0, m - 1)][r.int(0, n - 1)] = 'Y'; cells[r.int(m + 1, n - 1)][r.int(0, n - 1)] = 'D'; return { beach: beachOf(cells) } }, breaks: 'Taking stairs that nobody can reach for stairs that the water cannot reach. A reef without a gap divides the beach.', catches: ['Forgets that there may be no way'] },
    { name: 'Three very long rows', size: 250, make: (r, n) => ({ beach: [`Y${'.'.repeat(n - 2)}D`, range(0, n).map((k) => (k === n >> 2 ? '.' : '#')).join(''), `${'.'.repeat(n - 1)}~`] }), breaks: 'Mixing up rows and columns. Besides, the water comes through a gap onto your way, far from you and from the stairs.', catches: ['Looks only at the stairs', 'Looks at the stairs and at your feet'] },
    { name: 'Largest size, by chance', size: 250, make: 'random', breaks: 'Starting a search of its own for each field with water. All of them belong into one queue from the start.', catches: ['Starts from one field with water'] },
    { name: 'An open beach', size: 160, make: (r, n) => ({ beach: beachOf(range(0, n).map((i) => range(0, n).map((k) => (i === n >> 1 && k === 0 ? 'Y' : i === n - 1 && k === n >> 1 ? 'D' : i === 0 && k === n - 1 ? '~' : '.')))) }), breaks: 'Asking only one of the neighbours of the stairs. On open sand thousands of shortest ways end there, from two sides.', catches: ['Follows a single shortest way'] },
    { name: 'Largest size, water behind rocks', size: 250, make: 'worst', want: ({ beach }) => beach.length * beach[0].length, breaks: 'Trying one wait after the other. All of them work, so a beach with 62,500 fields takes as many searches.', catches: ['try-every-wait', 'Takes never for too late'] },
    { name: 'Largest size, one winding lane', size: 250, make: (r, n) => { const list = lane(n), at = {}; at[list[0]] = '~'; at[list[list.length >> 1]] = 'Y'; at[list.at(-1)] = 'D'; const open = new Set(list.map(String)); return { beach: beachOf(range(0, n).map((i) => range(0, n).map((k) => at[[i, k]] ?? (open.has(`${i},${k}`) ? '.' : '#')))) } }, want: ({ beach }) => (lane(beach.length).length >> 1) - 1, breaks: 'Going up minute by minute. The wait is as long as half of the lane, more than 15,000 minutes.', catches: ['try-every-wait', 'Looks only at the stairs'] },
  ],
  random(r, n) {
    if (n) return { beach: rolledBeach(r, n, n, 0.2, 0.0002) }
    const rows = r.int(1, 5), cols = r.int(rows === 1 ? 2 : 1, 6)
    return { beach: rolledBeach(r, rows, cols, 0.22, 0.08) }
  },
  worst: (n) => ({ beach: range(0, n).map((r) => (r === 0 ? `Y${'.'.repeat(n - 1)}` : r === n - 1 ? `~#${'.'.repeat(Math.max(0, n - 3))}D` : r === n - 2 ? `#${'.'.repeat(n - 1)}` : '.'.repeat(n))) }),
  approaches: [{ code: { js: `
function longestWait(beach) {
  const water = minutes(beach, '~');                 //@ water
  const you = minutes(beach, 'Y');                   //@ you
  const r = beach.findIndex((row) => row.includes('D')), c = beach[r].indexOf('D');        //@ stairs
  if (you[r][c] === NEVER) return -1;                //@ stairs none
  if (water[r][c] === NEVER) return beach.length * beach[0].length;        //@ gap always
  const wait = water[r][c] - you[r][c];              //@ gap
  if (wait < 0) return -1;                           //@ late
  for (const [i, k] of beside(r, c)) {               //@ side
    if (!inside(beach, i, k) || you[i][k] !== you[r][c] - 1) continue;     //@ side
    if (water[i][k] - you[i][k] > wait) return wait; //@ side same
  }
  return wait - 1;                                   //@ less
}
${SPREAD.js}` } }],
}
