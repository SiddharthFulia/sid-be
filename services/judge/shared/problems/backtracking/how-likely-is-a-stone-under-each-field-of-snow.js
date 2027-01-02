// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const sum = (xs) => xs.reduce((a, b) => a + b, 0)
const around = (y, x) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [y + a, x + b])).filter(([a, b]) => a !== y || b !== x)
const choose = (n, k) => (k < 0 || k > n ? 0 : k ? (choose(n, k - 1) * (n - k + 1)) / k : 1)
const laid = (rows) => ({
  board: rows.map((row, y) => [...row].map((c, x) => (c === '.' ? around(y, x).filter(([a, b]) => rows[a]?.[b] === 'o').length : '#')).join('')),
  stones: rows.join('').split('o').length - 1,
})
function fieldsOf(board) {
  const numbers = [], snow = []
  board.forEach((row, y) => [...row].forEach((c, x) => (c === '#' ? snow : numbers).push({ y, x, c })))
  for (const f of snow) f.near = upTo(numbers.length).filter((i) => Math.abs(numbers[i].y - f.y) <= 1 && Math.abs(numbers[i].x - f.x) <= 1)
  return { numbers, snow, bound: snow.filter((f) => f.near.length), free: snow.filter((f) => !f.near.length) }
}
function layersOf(board, stones) {
  const { numbers, bound, free } = fieldsOf(board), toCome = numbers.map((_, i) => bound.filter((f) => f.near.includes(i)).length)
  const layers = [new Map([[String.fromCharCode(...numbers.map((q) => +q.c), stones), 1]])]
  for (const f of bound) {
    const after = new Map()
    for (const i of f.near) toCome[i]--
    for (const [state, ways] of layers.at(-1)) for (const stone of [0, 1]) {
      const key = nextState(state, f, stone)
      if (key && f.near.every((i) => key.charCodeAt(i) <= toCome[i])) after.set(key, (after.get(key) ?? 0) + ways)
    }
    layers.push(after)
  }
  return { numbers, bound, free, layers }
}
function nextState(state, f, stone) {
  if (!stone) return state
  const need = [...state].map((c) => c.charCodeAt(0)), last = need.length - 1
  for (const i of [...f.near, last]) if (--need[i] < 0) return null
  return String.fromCharCode(...need)
}
const leftIn = (state) => state.charCodeAt(state.length - 1)
function chancesOf(board, stones) {
  const { bound, free, layers } = layersOf(board, stones), last = [...layers.at(-1)], row = upTo(stones + 1).map((k) => choose(free.length, k))
  let finish = new Map(last.map(([s]) => [s, row[leftIn(s)]]))
  const total = sum(last.map(([s, ways]) => ways * finish.get(s))), out = free.length ? [sum(last.map(([s, ways]) => ways * finish.get(s) * leftIn(s))) / free.length] : []
  for (let j = bound.length - 1; j >= 0; j--) {
    const before = new Map()
    let hits = 0
    for (const [s, ways] of layers[j]) {
      const stone = nextState(s, bound[j], 1), with1 = (stone && finish.get(stone)) ?? 0
      before.set(s, with1 + (finish.get(s) ?? 0))
      hits += ways * with1
    }
    out.push(hits)
    finish = before
  }
  return total ? [...out.map((n) => n / total), 0] : []
}
const at = (fields) => fields.map(({ y, x }) => [y, x])
const MANY = { board: ['#######3#', '##4######', '3####4#4#', '#########', '#4#4#####', '######4##', '###4#####', '#4#####4#', '#####2###'], stones: 39 }
const WIDE = { board: ['######22#', '#4#3#####', '#######3#', '#4#3##3##', '#########', '#4#333#3#', '#######3#', '2#4333###', '1######2#'], stones: 29 }
const SPARSE = laid(['#o##o#o##', 'o##o#o#o#', '#.#o##o##', 'o#o##o#o#', '##o##.#oo', 'o#o#o##o#', '#o##o#o#o', 'o##.#o##o', '#oo##o#o#'])
const LINKED = laid(['o#o#o##o#', '#.##o.o##', 'oo#o##o#o', '##o.o##.o', 'o##o#o#o#', 'o.#o#.#o#', '#o#oo##o#', 'o#o.##o.#', '##o#o#o##'])
const needCode = {
  python: `
from math import comb

def stone_chances(board, stones):
    h, w = len(board), len(board[0])
    fields = [(y, x) for y in range(h) for x in range(w)]
    numbers = [(y, x) for y, x in fields if board[y][x] != '#']
    near = {(y, x): [i for i, (a, b) in enumerate(numbers)
                     if abs(a - y) <= 1 and abs(b - x) <= 1]
            for y, x in fields if board[y][x] == '#'}
    bound = [f for f in near if near[f]]                  # those beside a number
    free = [f for f in near if not near[f]]
    to_come = [sum(i in near[f] for f in bound) for i in range(len(numbers))]

    # A state: what each number still needs, and how many stones are left
    states = {(*(int(board[y][x]) for y, x in numbers), stones): 1}   #@ begin
    layers = []
    for f in bound:
        for i in near[f]:
            to_come[i] -= 1
        after, moves = {}, []
        for state, ways in states.items():
            for stone in (0, 1):
                need = list(state)
                need[-1] -= stone
                for i in near[f]:
                    need[i] -= stone
                if need[-1] >= 0 and all(0 <= need[i] <= to_come[i] for i in near[f]):
                    need = tuple(need)
                    after[need] = after.get(need, 0) + ways
                    moves.append((state, stone, need))
        layers.append((states, moves))
        states = after                                    #@ field

    # Backwards: in how many ways can the rest be laid from a state on?
    finish = {state: comb(len(free), state[-1]) for state in states}
    total = sum(ways * finish[state] for state, ways in states.items())
    spare = sum(ways * finish[state] * state[-1] for state, ways in states.items())
    chance = [[0] * w for _ in range(h)]
    for y, x in free:
        chance[y][x] = round(10**6 * spare / (len(free) * total))   #@ loose
    for (y, x), (states, moves) in zip(reversed(bound), reversed(layers)):
        hits, before = 0, dict.fromkeys(states, 0)
        for state, stone, need in moves:
            before[state] += finish[need]
            hits += stone * states[state] * finish[need]
        chance[y][x] = round(10**6 * hits / total)        #@ chance
        finish = before
    return chance                                         #@ done
`,
  js: `
function stoneChances(board, stones) {
  const h = board.length, w = board[0].length, numbers = [], bound = [], free = [];
  const fields = board.flatMap((row, y) => [...row].map((c, x) => ({ y, x, c })));
  for (const f of fields) if (f.c !== '#') numbers.push(f);
  const toCome = numbers.map(() => 0);
  for (const f of fields) {
    if (f.c !== '#') continue;
    f.near = [...numbers.keys()].filter((i) => Math.abs(numbers[i].y - f.y) <= 1
      && Math.abs(numbers[i].x - f.x) <= 1);
    for (const i of f.near) toCome[i]++;
    (f.near.length ? bound : free).push(f);               // beside a number or not
  }

  // A state: what each number still needs, and how many stones are left.
  // Each layer knows its states by number: how often they come up, and where they lead
  let states = new Map([[String.fromCharCode(...numbers.map((f) => f.c), stones), 0]]);
  let ways = [1];                                         //@ begin
  const layers = [];
  for (const { near } of bound) {
    for (const i of near) toCome[i]--;
    const after = new Map(), sums = [], to = [[], []];
    for (const [state, k] of states) {
      const need = [...state].map((c) => c.charCodeAt(0)), last = need.length - 1;
      for (const stone of [0, 1]) {
        if (stone) for (const i of [...near, last]) need[i]--;
        to[stone][k] = -1;
        if (need[last] < 0) continue;
        if (near.some((i) => need[i] < 0 || need[i] > toCome[i])) continue;
        const key = String.fromCharCode(...need);
        if (!after.has(key)) sums[after.size] = 0, after.set(key, after.size);
        to[stone][k] = after.get(key);
        sums[after.get(key)] += ways[k];
      }
    }
    layers.push({ ways, to });
    [states, ways] = [after, sums];                       //@ field
  }

  // Backwards: in how many ways can the rest be laid from a state on?
  const choose = (n, k) => (k ? (choose(n, k - 1) * (n - k + 1)) / k : 1);
  let finish = [], total = 0, spare = 0;
  for (const [state, k] of states) {
    const left = state.charCodeAt(state.length - 1);
    finish[k] = choose(free.length, left);
    total += ways[k] * finish[k];
    spare += ways[k] * finish[k] * left;
  }
  const chance = board.map(() => Array(w).fill(0));
  const each = Math.round((1e6 * spare) / free.length / total);
  for (const { y, x } of free) chance[y][x] = each;       //@ loose
  for (let j = bound.length - 1; j >= 0; j--) {
    const { ways: some, to: [empty, stone] } = layers[j], { y, x } = bound[j];
    const from = (k) => (k < 0 ? 0 : finish[k]);
    const hits = some.reduce((sum, n, k) => sum + n * from(stone[k]), 0);
    chance[y][x] = Math.round((1e6 * hits) / total);      //@ chance
    finish = some.map((_, k) => from(empty[k]) + from(stone[k]));
  }
  return chance;                                          //@ done
}
`,
  java: `
IMPORT java.util.*;

class Solution {
  static double choose(int n, int k) {
    return k == 0 ? 1 : choose(n, k - 1) * (n - k + 1) / k;
  }

  static int[][] stoneChances(String[] board, int stones) {
    int h = board.length, w = board[0].length();
    List<int[]> numbers = new ArrayList<>(), bound = new ArrayList<>();
    List<int[]> free = new ArrayList<>();
    List<List<Integer>> near = new ArrayList<>();
    String first = "";                                    // what the numbers need
    for (int f = 0; f < h * w; f++) {
      if (board[f / w].charAt(f % w) == '#') continue;
      numbers.add(new int[] {f / w, f % w});
      first += board[f / w].charAt(f % w);
    }
    int[] toCome = new int[numbers.size()];
    for (int f = 0; f < h * w; f++) {
      if (board[f / w].charAt(f % w) != '#') continue;
      List<Integer> mine = new ArrayList<>();
      for (int i = 0; i < toCome.length; i++) {
        int[] q = numbers.get(i);
        if (Math.abs(q[0] - f / w) <= 1 && Math.abs(q[1] - f % w) <= 1) mine.add(i);
      }
      for (int i : mine) toCome[i]++;
      if (!mine.isEmpty()) near.add(mine);
      (mine.isEmpty() ? free : bound).add(new int[] {f / w, f % w});
    }

    // A state: what each number still needs, and last how many stones are left.
    // Each layer knows its states by number: how often they come up, and where they lead
    Map<String, Integer> states = Map.of(first + (char) ('0' + stones), 0);
    List<double[]> ways = new ArrayList<>(List.of(new double[] {1}));   //@ begin
    List<int[][]> to = new ArrayList<>();
    for (List<Integer> mine : near) {
      for (int i : mine) toCome[i]--;
      Map<String, Integer> after = new HashMap<>();
      int[][] lead = new int[states.size()][2];
      for (var state : states.entrySet()) {
        for (int stone = 0; stone < 2; stone++) {
          char[] need = state.getKey().toCharArray();
          need[toCome.length] -= stone;
          boolean fits = need[toCome.length] >= '0';
          for (int i : mine) {
            need[i] -= stone;
            fits &= need[i] >= '0' && need[i] <= '0' + toCome[i];
          }
          lead[state.getValue()][stone] = fits
              ? after.computeIfAbsent(new String(need), (key) -> after.size()) : -1;
        }
      }
      double[] sums = new double[after.size()], now = ways.get(to.size());
      for (int k = 0; k < now.length; k++) {
        for (int next : lead[k]) if (next >= 0) sums[next] += now[k];
      }
      to.add(lead);
      ways.add(sums);
      states = after;                                     //@ field
    }

    // Backwards: in how many ways can the rest be laid from a state on?
    double[] finish = new double[states.size()], end = ways.get(to.size());
    double total = 0, spare = 0;
    for (var state : states.entrySet()) {
      int left = state.getKey().charAt(toCome.length) - '0', k = state.getValue();
      finish[k] = choose(free.size(), left);
      total += end[k] * finish[k];
      spare += end[k] * finish[k] * left;
    }
    int[][] chance = new int[h][w];
    int each = (int) Math.round(1e6 * spare / Math.max(1, free.size()) / total);
    for (int[] f : free) chance[f[0]][f[1]] = each;       //@ loose
    for (int j = to.size() - 1; j >= 0; j--) {
      double[] now = ways.get(j), before = new double[now.length];
      double hits = 0;
      for (int k = 0; k < now.length; k++) {
        int empty = to.get(j)[k][0], stone = to.get(j)[k][1];
        double with = stone < 0 ? 0 : finish[stone];
        before[k] = with + (empty < 0 ? 0 : finish[empty]);
        hits += now[k] * with;
      }
      int y = bound.get(j)[0], x = bound.get(j)[1];
      chance[y][x] = (int) Math.round(1e6 * hits / total);   //@ chance
      finish = before;
    }
    return chance;                                        //@ done
  }
}
`,
  cpp: `
#include <string>
#include <unordered_map>
#include <vector>
using namespace std;

double choose(int n, int k) { return k == 0 ? 1 : choose(n, k - 1) * (n - k + 1) / k; }

vector<vector<int>> stoneChances(const vector<string>& board, int stones) {
  int h = board.size(), w = board[0].size();
  vector<int> numbers, bound, free, toCome;               // fields are numbered y * w + x
  vector<vector<int>> near;
  string first;                                           // what the numbers need
  for (int f = 0; f < h * w; f++) {
    if (board[f / w][f % w] == '#') continue;
    numbers.push_back(f);
    first += board[f / w][f % w];
  }
  toCome.assign(numbers.size(), 0);
  for (int f = 0; f < h * w; f++) {
    if (board[f / w][f % w] != '#') continue;
    vector<int> mine;
    for (size_t i = 0; i < numbers.size(); i++) {
      int q = numbers[i];
      if (abs(q / w - f / w) <= 1 && abs(q % w - f % w) <= 1) mine.push_back(i);
    }
    for (int i : mine) toCome[i]++;
    (mine.empty() ? free : bound).push_back(f);
    if (!mine.empty()) near.push_back(mine);
  }

  // A state: what each number still needs, and last how many stones are left.
  // Each layer knows its states by number: how often they come up, and where they lead
  unordered_map<string, int> states = {{first + char(stones), 0}};
  vector<vector<double>> ways = {{1}};                    //@ begin
  vector<vector<pair<int, int>>> to;
  for (auto& mine : near) {
    for (int i : mine) toCome[i]--;
    unordered_map<string, int> after;
    vector<pair<int, int>> lead(states.size());
    vector<double> sums;
    for (auto& [state, k] : states) for (int stone : {0, 1}) {
      string need = state;
      bool fits = need.back() >= stone;
      need.back() -= stone;
      for (int i : mine) {
        need[i] -= stone;
        fits = fits && need[i] >= '0' && need[i] <= '0' + toCome[i];
      }
      int next = -1;
      if (fits) next = after.emplace(need, after.size()).first->second;
      if (next == (int)sums.size()) sums.push_back(0);
      if (fits) sums[next] += ways.back()[k];
      (stone ? lead[k].second : lead[k].first) = next;
    }
    to.push_back(lead), ways.push_back(sums);
    states = after;                                       //@ field
  }

  // Backwards: in how many ways can the rest be laid from a state on?
  vector<double> finish(states.size());
  double total = 0, spare = 0;
  for (auto& [state, k] : states) {
    int left = state.back();
    finish[k] = choose(free.size(), left);
    total += ways.back()[k] * finish[k];
    spare += ways.back()[k] * finish[k] * left;
  }
  vector<vector<int>> chance(h, vector<int>(w));
  for (int f : free) {
    chance[f / w][f % w] = (int)(1e6 * spare / free.size() / total + 0.5);   //@ loose
  }
  for (int j = bound.size() - 1; j >= 0; j--) {
    vector<double> before;
    double hits = 0;
    for (size_t k = 0; k < ways[j].size(); k++) {
      auto [empty, stone] = to[j][k];
      double with = stone < 0 ? 0 : finish[stone];
      before.push_back(with + (empty < 0 ? 0 : finish[empty]));
      hits += ways[j][k] * with;
    }
    chance[bound[j] / w][bound[j] % w] = (int)(1e6 * hits / total + 0.5);   //@ chance
    finish = before;
  }
  return chance;                                          //@ done
}
`,
}
const written = (code) => ({ ...code, java: code.java.replaceAll('IMPORT', 'import') })
export default {
  level: 'very hard',
  sections: ['matrices', 'games'],
  call: {
    name: 'stoneChances',
    takes: {
      board: { type: 'string[]', label: 'Rows of the garden', least: 1, upTo: 9, most: 9 },
      stones: { type: 'int', label: 'Stones under the snow', min: 0, max: 81 },
    },
    gives: 'int[][]',
    valid({ board, stones }) {
      const w = board[0].length
      if (!w || w > 9 || board.some((row) => row.length !== w)) return 'All rows need the same length, from 1 to 9.'
      if (board.some((row) => /[^#0-8]/.test(row))) return 'A field is # for snow or a digit from 0 to 8.'
      const all = chancesOf(board, stones)
      if (!all.length) return 'No way to lay the stones agrees with all numbers.'
      if (all.some((c) => Math.abs(((c * 1e6) % 1) - 0.5) < 1e-6)) return 'A chance lies halfway between two millionths.'
    },
  },
  examples: [
    { in: { board: ['1##1', '1##1', '2###', '####'], stones: 4 }, out: [[0, 200000, 500000, 0], [0, 800000, 500000, 0], [0, 0, 0, 0], [600000, 600000, 400000, 400000]], why: 'A stone at row 2, column 2 needs one more at the left of row 4, and one is left for the two fields at the right of row 4: 2 · 2 · 2 = 8 ways. A stone above it instead needs both at the left, and none is left: 2 ways.' },
    { in: { board: ['#1#1#'], stones: 2 }, out: [[1000000, 0, 0, 0, 1000000]], why: 'One stone in the middle would please both numbers. But there are two stones, so they lie at the ends.' },
    { in: { board: ['#####', '#####'], stones: 3 }, out: [Array(5).fill(300000), Array(5).fill(300000)], why: 'Nothing is cleared. Three stones on ten fields, and no field differs from another: 3 of 10 for each.' },
  ],
  hidden: [
    { name: 'One field, one stone', in: { board: ['#'], stones: 1 }, breaks: 'A board without numbers and without a neighbour. The stone is there for sure.' },
    { name: 'Everything is cleared', in: { board: ['000', '000'], stones: 0 }, breaks: 'Dividing by the number of covered fields, or by zero ways. There is one way: to lay nothing.' },
    { name: 'The total alone decides', in: { board: ['#1#1#1#1#'], stones: 2 }, breaks: 'Leaving the total for the end. The numbers allow the stones 1, 3 and 5 from the left or those between them, and only two stones are there.', catches: ['Forgets the number of stones'] },
    { name: 'Two groups share the last stones', in: { board: ['01##1', '0####', '01##1'], stones: 3 }, breaks: 'Reckoning each group alone. Each can take one stone or two, but with three stones in all they cannot take the same number.', catches: ['Forgets the number of stones'] },
    { name: 'Fewer stones here, more ways there', in: { board: ['#1#1#####'], stones: 2 }, breaks: 'Counting pictures and not ways. One stone in the middle leaves another one for four far fields, two stones at the ends leave none.', catches: ['Weighs all pictures beside the numbers the same'] },
    { name: 'Only corners touch', in: laid(['o.#', '.o.', '#.#', '..o']), breaks: 'Looking only up, down, left and right. A number counts the fields at its corners as well.', catches: ['Sees only four neighbours'] },
    { name: 'A field far from every number', in: laid(['..###', 'o.#o#', '#####', '#o##o']), breaks: 'Giving the far fields the average of all fields. They share what the fields beside the numbers leave over.', catches: ['Gives far fields the average of all'] },
    { name: 'Sure beside a zero', in: laid(['##o.', '#...', 'o.o#', '##o#']), breaks: 'Dividing the need of a number by its covered fields. A zero beside it can rule out some of them.', catches: ['Divides each number by its fields'] },
    { name: 'A stone under every field', make: () => ({ board: Array(9).fill('#'.repeat(9)), stones: 81 }), breaks: 'Going too deep or counting in numbers that are too small. There is one way only, and each stone is there for sure.' },
    { name: 'Nothing cleared, 40 stones', make: () => ({ board: Array(9).fill('#'.repeat(9)), stones: 40 }), breaks: 'Laying the stones one by one, or counting in 64 bits. There are more than 2 · 10²³ ways, and the chance is 40 of 81 everywhere.', catches: ['every-arrangement', 'Counts in 64 bits'] },
    { name: 'Three numbers and 31 stones', make: () => SPARSE, breaks: 'Adding whole numbers of 64 bits. Far from the numbers lie 54 fields, and the rest of the stones fits there in very many ways.', catches: ['every-arrangement', 'Counts in 64 bits'] },
    { name: 'By chance, largest size', size: 9, make: 'random', breaks: 'Going through all covered fields at once, also through those that no number says anything about.', catches: ['every-arrangement'] },
    { name: 'Eight numbers that share corners', make: () => LINKED, breaks: 'Trying every picture of a group. Two numbers share only one field here, so the group has 2 · 10¹¹ pictures.', catches: ['every-arrangement', 'group-by-group'] },
    { name: 'The largest group of a climb', make: () => MANY, breaks: 'Hoping for small groups. All 12 numbers belong to one group of 63 fields, and it has about 3.5 · 10¹² pictures.', catches: ['every-arrangement', 'group-by-group'] },
    { name: 'The most different needs', make: () => WIDE, breaks: 'Keeping the whole past in memory. After some fields 17,231 different needs are open at once, more than in any other board of a long climb.', catches: ['every-arrangement', 'group-by-group'] },
  ],
  random: (r, n = r.int(1, 4)) => {
    const w = n > 4 ? n : r.int(1, 4), cleared = n > 4 ? 0.28 : r.pick([0.1, 0.25, 0.4]), stone = r.pick([0.2, 0.35, 0.5])
    return laid(upTo(n).map(() => upTo(w).map(() => (r.chance(cleared) ? '.' : r.chance(stone) ? 'o' : '#')).join('')))
  },
  approaches: [{ code: { js: (written(needCode)).js } }],
}
