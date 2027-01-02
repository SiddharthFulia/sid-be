// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const lit = (length, [a, b]) => (b - a + length) % length
function ringOf(r, n, length, more) {
  if (n === 1) { const x = r.int(0, length - 1); return [[x, (x + r.int(1, length - 1)) % length]] }
  const pick = () => { const s = new Set(); while (s.size < n) s.add(r.int(0, length - 1)); return [...s].sort((a, b) => a - b) }
  const a = pick(), b = pick(), end = (i) => b[i % n] + Math.floor(i / n) * length
  let shift = 0
  for (let i = 0, j = 0; i < n; i++) { while (end(j) <= a[i]) j++; shift = Math.max(shift, j - i) }
  const fits = (s) => a.every((x, i) => end(i + s) < x + length)
  let s = shift + more
  while (s > shift && !fits(s)) s = (s + shift) >> 1
  return fits(s) ? a.map((x, i) => [x, end(i + s) % length]) : a.map((x, i) => [x, a[(i + 1) % n]])
}
function shortLights(r, n) {
  const over = Array(n).fill(0)
  over[n - 1] = r.int(0, 4)
  for (let i = n - 2; i >= 0; i--) over[i] = r.int(0, Math.min(9, 4 + over[i + 1]))
  if (over[n - 1] > 4 + over[0]) over[n - 1] = 4
  return { length: 5 * n, lamps: r.shuffle(range(0, n).map((i) => [5 * i, (5 * (i + 1) + over[i]) % (5 * n)])) }
}
const STEPS = {
  python: `
def next_steps(length, lamps, order):
    n = len(order)
    start = [lamps[i][0] for i in order]
    start += [s + length for s in start]
    steps, j = [], 0
    for i in range(n):
        end = start[i] + (lamps[order[i]][1] - start[i]) % length   #@ reach
        j = max(j, i)
        while start[j + 1] <= end:                     #@ reach
            j += 1                                     #@ reach
        steps.append(j - i)                            #@ reach
    return steps
`,
  js: `
function nextSteps(length, lamps, order) {
  const n = order.length, steps = [];
  const start = (k) => (k < n ? lamps[order[k]][0] : lamps[order[k - n]][0] + length);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const [a, b] = lamps[order[i]];                    //@ reach
    const end = a + (b - a + length) % length;         //@ reach
    if (j < i) j = i;
    while (start(j + 1) <= end) j++;                   //@ reach
    steps.push(j - i);                                 //@ reach
  }
  return steps;
}
`,
  java: `
  static int[] nextSteps(int length, int[][] lamps, Integer[] order) {
    int n = order.length, j = 0;
    int[] start = new int[2 * n], steps = new int[n];
    for (int i = 0; i < n; i++) {
      start[i] = lamps[order[i]][0];
      start[i + n] = start[i] + length;
    }
    for (int i = 0; i < n; i++) {
      int end = start[i] + (lamps[order[i]][1] - start[i] + length) % length;   //@ reach
      j = Math.max(j, i);
      while (start[j + 1] <= end) j++;                 //@ reach
      steps[i] = j - i;                                //@ reach
    }
    return steps;
  }

  static Integer[] sorted(int[][] lamps) {
    Integer[] order = new Integer[lamps.length];       //@ order
    for (int i = 0; i < order.length; i++) order[i] = i;   //@ order
    Arrays.sort(order, (a, b) -> Integer.compare(lamps[a][0], lamps[b][0]));   //@ order
    return order;                                      //@ order
  }
}
`,
  cpp: `
#include <algorithm>
#include <numeric>
#include <vector>
using namespace std;

vector<int> sorted(const vector<vector<int>>& lamps) {
  vector<int> order(lamps.size());                     //@ order
  iota(order.begin(), order.end(), 0);                 //@ order
  sort(order.begin(), order.end(),                     //@ order
       [&](int a, int b) { return lamps[a][0] < lamps[b][0]; });   //@ order
  return order;                                        //@ order
}

vector<int> nextSteps(int length, const vector<vector<int>>& lamps,
                      const vector<int>& order) {
  const int n = order.size();
  vector<int> start(2 * n), steps(n);
  for (int i = 0; i < n; i++) {
    start[i] = lamps[order[i]][0];
    start[i + n] = start[i] + length;
  }
  for (int i = 0, j = 0; i < n; i++) {
    int end = start[i] + (lamps[order[i]][1] - start[i] + length) % length;   //@ reach
    j = max(j, i);
    while (start[j + 1] <= end) j++;                   //@ reach
    steps[i] = j - i;                                  //@ reach
  }
  return steps;
}
`,
}
export default {
  level: 'very hard',
  sections: ['two-pointers', 'offline-methods'],
  call: {
    name: 'fewestLamps',
    takes: {
      length: { type: 'int', label: 'Length of the path', min: 2, max: 1000000000 },
      lamps: { type: 'int[][]', label: 'Lamps, begin and end', min: 0, max: 999999999, least: 1, upTo: 150000, most: 7 },
    },
    gives: 'int[]',
    valid({ length, lamps }) {
      const odd = lamps.find((l) => l.length !== 2 || l[0] >= length || l[1] >= length || l[0] === l[1])
      if (odd) return `[${odd.join(', ')}] is no lamp for this path. Write two different metres from 0 to ${length - 1}.`
      const s = [...lamps].sort((a, b) => a[0] - b[0]), end = (j) => s[j % s.length][0] + lit(length, s[j % s.length]) + (j >= s.length ? length : 0)
      for (let i = 0; i < s.length && s.length > 1; i++) {
        const [a, b] = [s[i], s[(i + 1) % s.length]]
        if (a[0] === b[0] || end(i) >= end(i + 1)) return `The light of one of the lamps [${a.join(', ')}] and [${b.join(', ')}] lies inside that of the other one.`
      }
    },
  },
  examples: [
    { in: { length: 20, lamps: [[14, 1], [2, 11], [1, 6], [4, 15], [18, 3], [19, 5]] }, out: [3, 4, 3, 3, 4, 3], why: 'The first, the fourth and the last lamp light the whole path. So do the first, the third and the fourth. With the second lamp, 2 to 11, it takes four.' },
    { in: { length: 12, lamps: [[7, 2], [1, 6]] }, out: [-1, -1], why: 'Between metre 6 and metre 7 it stays dark, even with both lamps on.' },
    { in: { length: 9, lamps: [[3, 8], [8, 3]] }, out: [2, 2], why: 'The two lights meet at 8 and at 3, and that is enough.' },
  ],
  hidden: [
    { name: 'One lamp, one dark metre', in: { length: 2, lamps: [[0, 1]] }, breaks: 'Code that walks on from lamp to lamp and never ends. There is no second one, and a metre stays dark.' },
    { name: 'Lights that only touch', in: { length: 30, lamps: [[10, 20], [0, 10], [20, 0], [5, 15]] }, breaks: 'Asking for an overlap. Three of the lights only meet at their ends, and that is enough.', catches: ['Asks for lights that overlap'] },
    { name: 'The list begins anywhere', in: { length: 16, lamps: [[12, 4], [15, 9], [3, 11], [8, 14]] }, breaks: 'Going along the sorted list up to its last lamp before the next lap may begin. A light can reach from the third lamp over the start at once.', catches: ['Goes to the last lamp of the list first'] },
    { name: 'The first lamp needs one more', in: { length: 15, lamps: [[5, 7], [6, 10], [12, 5], [7, 14], [2, 6]] }, breaks: 'Counting for one lamp and taking its number as the smallest. The lamp at metre 2 needs four, and three others need only three.', catches: ['The fewest of all, for every lamp'] },
    { name: 'The longest is not the best', in: { length: 20, lamps: [[5, 12], [7, 19], [11, 0], [18, 6]] }, breaks: 'Choosing the longest light that touches. It begins early and ends before another one that is shorter.', catches: ['Takes the longest light that touches'] },
    { name: 'Two best sets', in: { length: 12, lamps: [[0, 4], [2, 6], [4, 8], [6, 10], [8, 0], [10, 2]] }, breaks: 'Finding one best set and giving every other lamp one more. Here two sets of three are equally good, and each lamp is in one of them.', catches: ['Gives the low number only to one best set'] },
    { name: 'Everybody lights nearly everything', in: { length: 7, lamps: range(0, 7).map((i) => [(i * 3) % 7, (i * 3 + 6) % 7]) }, breaks: 'A search for the next lamp that runs past the lamp it started from. Each light leaves out a single metre.' },
    { name: 'Far out, with large numbers', in: { length: 1000000000, lamps: [[999999999, 999999997], [999999998, 999999996], [0, 999999998], [500000000, 499999998]] }, breaks: 'Sums that do not fit. The light of the first lamp ends close to metre 2 billion when it is counted on.' },
    { name: 'A dark metre far back', in: { length: 1000000000, lamps: [[0, 400000000], [300000000, 700000000], [700000001, 0]] }, breaks: 'Comparing by rounded numbers, or only looking at whether enough metres are lit in all. Between two lights one metre is dark.' },
    { name: 'A few hundred lamps', size: 400, make: 'random', breaks: 'Whatever is right only for a few lamps. All three ways have to agree here.', catches: ['The fewest of all, for every lamp', 'Gives the low number only to one best set'] },
    { name: 'Largest size, by chance', size: 150000, make: (r, n) => ({ length: 5000 * n, lamps: r.shuffle(ringOf(r, n, 5000 * n, n >> 2)) }), breaks: 'Searching the next lamp from the beginning for every lamp. Each light reaches tens of thousands of others.' },
    { name: 'Largest size, every lamp is needed', size: 150000, make: (r, n) => ({ length: 3 * n, lamps: r.shuffle(range(0, n).map((i) => [3 * i, (3 * i + 3) % (3 * n)])) }), want: ({ lamps }) => lamps.map(() => lamps.length), breaks: 'A walk round the lake for each lamp. Every light just reaches the next one, so each walk has 150,000 steps.', catches: ['walk-round'] },
    { name: 'Largest size, more than half are needed', size: 150000, make: shortLights, breaks: 'A walk round the lake for each lamp again, and jumps that are right only when all lights are alike. Here some reach one lamp further and some two.', catches: ['walk-round'] },
    { name: 'Largest size, dark at one place', size: 150000, make: (r, n) => ({ length: 4 * n, lamps: r.shuffle(range(0, n).map((i) => [4 * i, 4 * i + (i === n >> 1 ? 3 : 4)].map((x) => x % (4 * n)))) }), want: ({ lamps }) => lamps.map(() => -1), breaks: 'Noticing the gap only on the way. Whoever comes to it stands still and never gets round.' },
    { name: 'Largest size, two are enough', size: 150000, make: (r, n) => ({ length: n, lamps: r.shuffle(range(0, n).map((i) => [i, (i + n - 1) % n])) }), want: ({ lamps }) => lamps.map(() => 2), breaks: 'Trying all lamps that touch. Each light touches all the others, which makes more than 20 billion pairs.' },
  ],
  random(r, n = r.int(1, 7)) {
    if (n > 7) return { length: 50 * n, lamps: r.shuffle(ringOf(r, n, 50 * n, r.int(1, Math.max(1, n >> 4)))) }
    const length = r.int(n + 1, 20)
    return { length, lamps: r.shuffle(ringOf(r, n, length, r.int(0, 3))) }
  },
  worst: (n) => ({ length: 3 * n, lamps: range(0, n).map((i) => [3 * ((i * 7) % n), (3 * ((i * 7) % n) + 3) % (3 * n)]).filter((l, i, all) => n % 7 || i < all.length / 7) }),
  approaches: [{ code: { js: `
function fewestLamps(length, lamps) {
  const order = lamps.map((_, i) => i).sort((a, b) => lamps[a][0] - lamps[b][0]);   //@ order
  const n = order.length, steps = nextSteps(length, lamps, order);
  const answer = Array(n).fill(-1);
  if (steps.includes(0)) return answer;                //@ dark
  let first = 0;                                       //@ first
  for (let gone = 0; gone < n; first++) gone += steps[gone % n];   //@ first
  let far = Array(n).fill(0), jump = steps;            //@ all
  for (let left = first - 1; left > 0; left >>= 1) {   //@ all
    const last = jump;                                 //@ all
    if (left & 1) far = far.map((g, i) => g + last[(i + g) % n]);   //@ all
    jump = last.map((g, i) => g + last[(i + g) % n]);   //@ all
  }
  for (let i = 0; i < n; i++) {
    const g = far[i];
    if (g >= n) {                                      //@ last
      answer[order[i]] = first - 1;
    } else {
      const closed = g + steps[(i + g) % n] >= n;      //@ last
      answer[order[i]] = closed ? first : first + 1;   //@ last
    }
  }
  return answer;                                       //@ end
}

${STEPS.js.trimStart()}` } }],
}
