// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const runsOf = (line) => line.split('.').filter(Boolean).map((x) => x.length)
const columnOf = (pattern, x) => pattern.map((row) => row[x]).join('')
const edge = (pattern) => ({ rows: pattern.map(runsOf), columns: upTo(pattern[0].length).map((x) => runsOf(columnOf(pattern, x))) })
const clues = (text) => text.split(',').map((t) => (t ? t.split(' ').map(Number) : []))
const DEEP = { rows: clues('1 2 1 2 1 2,3 2 1 1 2,2 3 4 1 2,1 5 1 1 1 1,1 1 2 1 2 1 1,1 1 1 2 1 3,1 3 1 1 1 1,1 1 1 2 1 3 1,1 1 1 1 3 2 3,1 1 2 6 1 1 1,5 1 1 2 2 1 1 1,1 2 1 2 1 3 1 3,3 1 2 1,1 1 5 1 1,3 1 3 4,4 1 1 1 4,1 2 3 1 1,1 1 1 1 3 2 1 1 1,1 3 2 3 1 1 2,7 1 1 2 1 1 1,5 3 2 2 1 1 1 1,1 1 3 1 1 1 1,1 2 2 4 1 1 1,2 1 7 1 1,2 1 1 4 3'), columns: clues('2 1 5 1 3 3,2 2 1,6 4 5 5,1 1 1 4 1 3,3 5 2 2,4 7 2 3,2 1 1 6,1 2 1,2 5 2 2,2 1 6 1,4 2 2 5,8 2 2,1 3 3 1 3,2 1 1 2 8,1 2 1 2 1 3,3 1 2 3,1 1 2 1 1,2 6 1 1 2,2 2 1 6,2 3 2 1,2 5 5,1 2 6,1 1 1 1 5 2 2,1 2 1 2 2,2 2 3 2 3') }
const WIDE = { rows: clues('4 1 3 3 2,1 2 1 1 4 2,1 1 3 1 1 1 1 2,2 1 6 2 1 1 3,5 1 1 1,1 1 1 1 3 1,1 1 1 2 5,3 5 2 1 1 1 1,2 1 3 1 1 1,3 1 1 1 2 2,3 1 1 3 1 1,1 2 1 1 1 1 1,1 7 1 4 3,1 2 1 4 3 2,2 3 5 1 2 1,4 2 1 1 1,2 4 3 2 4 1,1 3 1 1 2 2 1,2 1 2 1 1,1 5 4 2 2 1 1'), columns: clues('1 2 1 4,1 1 1 3 2 1,1 1 2 2 2 1,1 1 3 2 1,3 1 1 2 1 2,1 1 4 1 1,1 1 1 1 1 1 2 1,1 1 1 3 2,1 1 1 8,3 4 1 1 2,3 2 1,4 2 1 1 3,1 2 2 1 3,1 1 5 1 1,4 1 3 2 1 1,1 1 2 1 2 1,1 1 2 1 2 1,1 1 1 1 1 2 1,1 3 1 1 2 1,3 3 3 1,2 1 1 4 2,3 4 1 2 1,1 1 1 2 1,4 1 2 2,5 1 1 5 1') }
const SPOILT = { rows: clues('1 1 4 1 1,1 1 1 1 2 1,1 1 1 1 2 1 1,1 1 1 1 1 1 1,1 1 2 2,2 1 1 1 2,1 1 1 1 2 1,1 1 1 3 1,2 1 1 1 1,1 2 1 1 2 1,1 1 2,1 1 2 2 2,1 3 1 2 1 1,1 2 1 2 1 1 2 1,2 2 1 1 2 1 1,1 1 2 1 1 1 4 1,1 3 1 1 1 3,2 3 1 1,2 1 1 1,2 1 3 2,1 3 2 2 2,1 1 3 3 1'), columns: clues('1 1 2 1,1,1 2 1 1,1 1 6,1 4 2,1 2 1 1,1 2 2 2 2,3 1 4 2,1 5 2,3 1 1,1 1 2 1,1 5 1 2,1 1 3,6 1 4 2,1 3 1,3 1 1 1 1,4 2 2 2,6 1,3 2 2,1 1 1 2,4 1,1 1 8 1,2 2 1 2 1,1 1,1 8 3') }
const SPOILT_TOO = { rows: clues('3 2 2 2 1 2,2 1 1 1 1 1,1 1 2 2 1 3 1 1,4 4 1 1 1 1 1,1 2 1 1 1 2 1,1 1 2 1 1 1 1,1 2 1 1 2 1 2,1 1 1 1 1 2,4 1 2 1 1 1 1,1 1 1 5 1,2 1 1 1 2 1 1,1 1 2 3 2 1 1 1,2 1 2 1 1 3,1 5 5 2 1,1 2 1 1 1 1,1 1 3 1 2 1 1,2 1 1 2 5,1 1 3 1 1 2 1,1 1 1 3 4,5 1 2 3 1,1 1 2 4 3 2,1 1 3 1 3 1 1,4 1 2 1 1 1,3 3 3 2 1 2,2 1 1 1 1 2 1 1'), columns: clues('1 1 1 3 2 1 2,1 1 1 1 1 1 2 2 4,4 3 2 1 2,1 4 1 1 1 5 2,1 2 5 2 1 1 1,1 2 1 1 4 3 1,1 1 3 1 2,1 1 2 1 1 3 2,1 3 1 2 1 2,1 1 2 1 4 2 1 1,3 1 3 4 1,1 1 3 3 1 3 1 1,2 1 1 2 10 2,1 3 1 2 2 1,1 1 1 3 2,1 1 3 1 1 1 1 4 1,1 1 1 3 8,2 2 1 5 1,2 1 1 1 2,6 1 1,1 1 1 6,1 1 2 1 1 1,4 1 1 1 2') }
const lineCode = {
  python: (both) => `
def knit_pattern(rows, columns):
    h, w = len(rows), len(columns) + 1
    lines = [(y * w, 1, w, runs) for y, runs in enumerate(rows)]
    lines += [(x, w, h + 1, runs) for x, runs in enumerate(columns)]
    pattern = ([0] * (w - 1) + [2]) * h + [2] * w         # 0 open, 1 dark, 2 light   #@ begin
    trail = []

    # For each stitch of a line: 1 if it is dark in every way to lay the runs,
    # 2 if it is light in every way, 3 if both come up. False without a way
    def look(line, runs):
        n, seen, known = len(line), [0] * len(line), {}

        def fits(i, j):                                   # runs from j, stitches from i
            if i == n:
                return j == len(runs)
            if (i, j) in known:
                return known[i, j]
            ok = line[i] != 1 and fits(i + 1, j)
            if ok:
                seen[i] |= 2
            end = i + runs[j] if j < len(runs) else n
            if end < n and line[end] != 1 and 2 not in line[i:end] and fits(end + 1, j + 1):
                for k in range(i, end):
                    seen[k] |= 1
                seen[end] |= 2
                ok = True
            known[i, j] = ok
            return ok

        return fits(0, 0) and seen

    # Looks at these lines, and at all that change by it. False if one has no way left
    def settle(*first):
        waiting = list(first)
        for at in waiting:                                # grows while we walk along it
            start, step, n, runs = lines[at]
            seen = look(pattern[start:start + step * n:step], runs)   #@ line
            if not seen:
                return False                              #@ dead
            for k, colour in enumerate(seen):
                s = start + k * step
                if pattern[s] == 0 and colour != 3:
                    pattern[s] = colour                   #@ new
                    trail.append(s)
                    waiting.append(h + s % w if at < h else s // w)
        return True

    def put(s, colour):
        pattern[s] = colour${both ? '                               #@ try' : '                               #@ guess other'}
        trail.append(s)
        return settle(s // w, h + s % w)

    def undo(mark):
        while len(trail) > mark:
            pattern[trail.pop()] = 0                      #@ back

${both ? `    def search():
        begin, ok = len(trail), True
        while ok and 0 in pattern:
            ok = put(pattern.index(0), 1)                 #@ dive
        if ok:
            return True
        undo(begin)
        fine, news, best, most = set(), False, 0, 0
        for t in range(3 * h * w):
            s, colour = divmod(t, 3)
            if colour == 0 or pattern[s] or t in fine:
                continue
            mark = len(trail)
            ok = put(s, colour)
            if ok:
                fine.update(3 * a + pattern[a] for a in trail[mark:])   #@ fine
                if len(trail) - mark > most:
                    best, most = t, len(trail) - mark
            undo(mark)
            if not ok:
                if not put(s, 3 - colour):                #@ other
                    return False
                news = True
        if news:
            return search()
        if put(best // 3, best % 3) and search():         #@ guess
            return True
        undo(begin)
        return put(best // 3, 3 - best % 3) and search()
` : `    def search():
        if 0 not in pattern:
            return True
        s, mark = pattern.index(0), len(trail)
        for colour in (1, 2):
            if put(s, colour) and search():
                return True
            undo(mark)
        return False                                      #@ none
`}
    if not settle(*range(len(lines))) or not search():
        return []                                         #@ nothing
    text = ''.join(' #.'[colour] for colour in pattern)
    return [text[y * w:y * w + w - 1] for y in range(h)]  #@ done
`,
  js: (both) => `
function knitPattern(rows, columns) {
  const h = rows.length, w = columns.length + 1, runs = [...rows, ...columns];
  const pattern = Array.from({ length: (h + 1) * w },     // 0 open, 1 dark, 2 light
    (_, s) => (s < h * w && s % w < w - 1 ? 0 : 2));      //@ begin
  const trail = [];
  let start, step, n, lengths, seen, known;               // the line in hand

  // Can the runs from j on fill the stitches from i on? Notes each colour in seen
  function fits(i, j) {
    if (i === n) return j === lengths.length;
    if (known[i][j] !== undefined) return known[i][j];
    let ok = pattern[start + i * step] !== 1 && fits(i + 1, j);
    if (ok) seen[i] |= 2;
    const end = j < lengths.length ? i + lengths[j] : n;
    let free = end < n && pattern[start + end * step] !== 1;
    for (let k = i; free && k < end; k++) free = pattern[start + k * step] !== 2;
    if (free && fits(end + 1, j + 1)) {
      for (let k = i; k < end; k++) seen[k] |= 1;
      seen[end] |= 2;
      ok = true;
    }
    return (known[i][j] = ok);
  }

  // Looks at these lines, and at all that change by it. False if one has no way left
  function settle(...waiting) {
    for (const at of waiting) {                           // grows while we walk along it
      [start, step, n] = at < h ? [at * w, 1, w] : [at - h, w, h + 1];
      lengths = runs[at];
      seen = Array(n).fill(0);
      known = Array.from({ length: n }, () => []);
      if (!fits(0, 0)) return false;                      //@ line dead
      for (let k = 0; k < n; k++) {
        const s = start + k * step;
        if (pattern[s] || seen[k] === 3) continue;
        pattern[s] = seen[k];                             //@ new
        trail.push(s);
        waiting.push(at < h ? h + (s % w) : Math.floor(s / w));
      }
    }
    return true;
  }

  function put(s, colour) {
    pattern[s] = colour;                                  //@ ${both ? 'try' : 'guess other'}
    trail.push(s);
    return settle(Math.floor(s / w), h + (s % w));
  }

  function undo(mark) {
    while (trail.length > mark) pattern[trail.pop()] = 0;   //@ back
  }

${both ? `  function search() {
    const begin = trail.length, fine = new Set();
    let s = pattern.indexOf(0);
    while (s >= 0 && put(s, 1)) s = pattern.indexOf(0);   //@ dive
    if (s < 0) return true;
    undo(begin);
    let news = false, best = 0, most = 0;
    for (let t = 0; t < 3 * h * w; t++) {
      const colour = t % 3;
      s = Math.floor(t / 3);
      if (!colour || pattern[s] || fine.has(t)) continue;
      const mark = trail.length, ok = put(s, colour), came = trail.slice(mark);
      if (ok) for (const a of came) fine.add(3 * a + pattern[a]);   //@ fine
      if (ok && came.length > most) [best, most] = [t, came.length];
      undo(mark);
      if (ok) continue;
      if (!put(s, 3 - colour)) return false;              //@ other
      news = true;
    }
    if (news) return search();
    if (put(Math.floor(best / 3), best % 3) && search()) return true;   //@ guess
    undo(begin);
    return put(Math.floor(best / 3), 3 - (best % 3)) && search();
  }
` : `  function search() {
    const s = pattern.indexOf(0), mark = trail.length;
    if (s < 0) return true;
    for (const colour of [1, 2]) {
      if (put(s, colour) && search()) return true;
      undo(mark);
    }
    return false;                                         //@ none
  }
`}
  if (!settle(...runs.keys()) || !search()) return [];    //@ nothing
  const text = pattern.map((colour) => ' #.'[colour]).join('');
  return rows.map((_, y) => text.slice(y * w, y * w + w - 1));   //@ done
}
`,
  java: (both) => `
IMPORT java.util.*;
IMPORT java.util.stream.*;

class Solution {
  static int[][] runs;                                    // the columns behind the rows
  static int[] pattern, trail, seen;                      // 0 open, 1 dark, 2 light
  static int h, w, size, at, front, step, n;              // at to n: the line in hand
  static Boolean[][] known;

  static boolean fits(int i, int j) {                     // runs from j, stitches from i
    if (i == n) return j == runs[at].length;
    if (known[i][j] != null) return known[i][j];
    boolean ok = pattern[front + i * step] != 1 && fits(i + 1, j);
    if (ok) seen[i] |= 2;
    int end = j < runs[at].length ? i + runs[at][j] : n;
    boolean free = end < n && pattern[front + end * step] != 1;
    for (int k = i; free && k < end; k++) free = pattern[front + k * step] != 2;
    if (free && fits(end + 1, j + 1)) {
      for (int k = i; k < end; k++) seen[k] |= 1;
      seen[end] |= 2;
      ok = true;
    }
    return known[i][j] = ok;
  }

  static boolean settle(Integer... first) {               // false if a line has no way left
    ArrayDeque<Integer> waiting = new ArrayDeque<>(List.of(first));
    while (!waiting.isEmpty()) {
      at = waiting.poll();
      front = at < h ? at * w : at - h;
      step = at < h ? 1 : w;
      n = at < h ? w : h + 1;
      seen = new int[n];
      known = new Boolean[n][runs[at].length + 1];
      if (!fits(0, 0)) return false;                      //@ line dead
      for (int s = front, k = 0; k < n; s += step, k++) {
        if (pattern[s] != 0 || seen[k] == 3) continue;    // 3: both colours came up
        pattern[s] = seen[k];                             //@ new
        trail[size++] = s;
        waiting.add(at < h ? h + s % w : s / w);
      }
    }
    return true;
  }

  static boolean put(int s, int colour) {
    pattern[s] = colour;                                  //@ ${both ? 'try' : 'guess other'}
    trail[size++] = s;
    return settle(s / w, h + s % w);
  }
  static void undo(int mark) { while (size > mark) pattern[trail[--size]] = 0; }   //@ back

${both ? `  static boolean search() {
    boolean[] fine = new boolean[3 * pattern.length];     // 3 * stitch + colour
    int best = 0, most = 0, news = 0, mark = size, s = 0;
    while (s < pattern.length && (pattern[s] != 0 || put(s, 1))) s++;   //@ dive
    if (s == pattern.length) return true;
    undo(mark);
    for (int t = 0; t < fine.length; t++) {
      if (t % 3 == 0 || pattern[t / 3] != 0 || fine[t]) continue;
      int from = size;
      boolean ok = put(t / 3, t % 3);
      for (int k = from; ok && k < size; k++) fine[3 * trail[k] + pattern[trail[k]]] = true;   //@ fine
      if (ok && size - from > most) best = t;
      if (ok) most = Math.max(most, size - from);
      undo(from);
      if (!ok && !put(t / 3, 3 - t % 3)) return false;    //@ other
      if (!ok) news++;
    }
    if (news > 0) return search();
    if (put(best / 3, best % 3) && search()) return true;   //@ guess
    undo(mark);
    return put(best / 3, 3 - best % 3) && search();
  }
` : `  static boolean search() {
    int s = 0, mark = size;
    while (s < pattern.length && pattern[s] != 0) s++;
    if (s == pattern.length) return true;
    for (int colour = 1; colour <= 2; colour++) {
      if (put(s, colour) && search()) return true;
      undo(mark);
    }
    return false;                                         //@ none
  }
`}
  static String[] knitPattern(int[][] rows, int[][] columns) {
    h = rows.length;
    w = columns.length + 1;                               // a light column and row more
    runs = Stream.of(rows, columns).flatMap(Arrays::stream).toArray(int[][]::new);
    pattern = new int[(h + 1) * w];
    for (int s = 0; s < (h + 1) * w; s++) pattern[s] = s < h * w && s % w < w - 1 ? 0 : 2;   //@ begin
    trail = new int[h * w];
    size = 0;
    for (int k = 0; k < runs.length; k++) if (!settle(k)) return new String[0];
    if (!search()) return new String[0];                  //@ nothing
    return IntStream.range(0, h).mapToObj(y -> IntStream.range(y * w, y * w + w - 1)
        .mapToObj(s -> pattern[s] == 1 ? "#" : ".").collect(Collectors.joining()))
        .toArray(String[]::new);                          //@ done
  }
}
`,
  cpp: (both) => `
#include <cstring>
#include <string>
#include <vector>
using namespace std;

vector<vector<int>> runs;                                 // the columns behind the rows
vector<int> pattern, trail;                               // 0 open, 1 dark, 2 light
int h, w, at, front, step, n, seen[26];                   // at to seen: the line in hand
signed char known[26][27];                                // -1 as long as nobody has asked

bool fits(int i, int j) {                                 // runs from j, stitches from i
  if (i == n) return j == (int)runs[at].size();
  if (known[i][j] >= 0) return known[i][j];
  bool ok = pattern[front + i * step] != 1 && fits(i + 1, j);
  if (ok) seen[i] |= 2;
  int end = j < (int)runs[at].size() ? i + runs[at][j] : n;
  bool free = end < n && pattern[front + end * step] != 1;
  for (int k = i; free && k < end; k++) free = pattern[front + k * step] != 2;
  if (free && fits(end + 1, j + 1)) {
    for (int k = i; k < end; k++) seen[k] |= 1;
    seen[end] |= 2;
    ok = true;
  }
  return known[i][j] = ok;
}

bool settle(vector<int> waiting) {                        // false if a line has no way left
  for (size_t q = 0; q < waiting.size(); q++) {           // grows while we walk along it
    at = waiting[q];
    front = at < h ? at * w : at - h;
    step = at < h ? 1 : w;
    n = at < h ? w : h + 1;
    memset(seen, 0, sizeof seen);
    memset(known, -1, sizeof known);
    if (!fits(0, 0)) return false;                        //@ line dead
    for (int s = front, k = 0; k < n; s += step, k++) {
      if (pattern[s] || seen[k] == 3) continue;           // 3: both colours came up
      pattern[s] = seen[k];                               //@ new
      trail.push_back(s);
      waiting.push_back(at < h ? h + s % w : s / w);
    }
  }
  return true;
}

bool put(int s, int colour) {
  pattern[s] = colour;                                    //@ ${both ? 'try' : 'guess other'}
  trail.push_back(s);
  return settle({s / w, h + s % w});
}
void undo(int mark) {
  for (; (int)trail.size() > mark; trail.pop_back()) pattern[trail.back()] = 0;   //@ back
}

${both ? `bool search() {
  vector<bool> fine(3 * h * w);                           // 3 * stitch + colour
  int best = 0, most = 0, news = 0, mark = trail.size(), s = 0;
  while (s < h * w && (pattern[s] || put(s, 1))) s++;     //@ dive
  if (s == h * w) return true;
  undo(mark);
  for (int t = 0; t < 3 * h * w; t++) {
    if (t % 3 == 0 || pattern[t / 3] || fine[t]) continue;
    int from = trail.size();
    bool ok = put(t / 3, t % 3);
    int came = trail.size() - from;
    for (int k = came; ok && k--;) fine[3 * trail[from + k] + pattern[trail[from + k]]] = 1;   //@ fine
    if (ok && came > most) best = t, most = came;
    undo(from);
    if (!ok && !put(t / 3, 3 - t % 3)) return false;      //@ other
    if (!ok) news++;
  }
  if (news) return search();
  if (put(best / 3, best % 3) && search()) return true;   //@ guess
  undo(mark);
  return put(best / 3, 3 - best % 3) && search();
}
` : `bool search() {
  int s = 0, mark = trail.size();
  while (s < h * w && pattern[s]) s++;
  if (s == h * w) return true;
  for (int colour : {1, 2}) {
    if (put(s, colour) && search()) return true;
    undo(mark);
  }
  return false;                                           //@ none
}
`}
vector<string> knitPattern(vector<vector<int>> rows, const vector<vector<int>>& columns) {
  h = rows.size(), w = columns.size() + 1;                // a light column and row more
  runs = rows;
  runs.insert(runs.end(), columns.begin(), columns.end());
  pattern.assign((h + 1) * w, 2);
  trail.clear();
  for (int s = 0; s < h * w; s++) if (s % w < w - 1) pattern[s] = 0;   //@ begin
  for (int k = 0; k < h + w - 1; k++) if (!settle({k})) return {};
  if (!search()) return {};                               //@ nothing
  vector<string> answer(h);
  for (int s = 0; s < h * w; s++) if (s % w < w - 1) answer[s / w] += " #."[pattern[s]];
  return answer;                                          //@ done
}
`,
}
const codeOf = (both) => Object.fromEntries(Object.entries(lineCode).map(([language, write]) => [language, write(both).replaceAll('IMPORT', 'import')]))
export default {
  level: 'very hard',
  sections: ['matrices', 'dp-grids'],
  call: {
    name: 'knitPattern',
    takes: {
      rows: { type: 'int[][]', label: 'Dark runs of each row', min: 1, max: 25, least: 1, upTo: 25, most: 8 },
      columns: { type: 'int[][]', label: 'Dark runs of each column', min: 1, max: 25, least: 1, upTo: 25, most: 8 },
    },
    gives: 'string[]',
    valid({ rows, columns }) {
      if ([...rows, ...columns].some((runs) => runs.length > 13)) return 'A line of 25 stitches has room for 13 runs at most.'
    },
  },
  same: (got, want, { rows, columns }) => {
    if (!Array.isArray(got)) return false
    if (!want.length) return !got.length
    if (got.length !== rows.length || got.some((row) => typeof row !== 'string' || row.length !== columns.length || /[^#.]/.test(row))) return false
    const mine = edge(got)
    return String(mine.rows.map(String).join('|')) === rows.map(String).join('|') && mine.columns.map(String).join('|') === columns.map(String).join('|')
  },
  examples: [
    { in: { rows: [[1], [2, 1], [2, 2], [3]], columns: [[2], [3], [1, 1], [2], [2]] }, out: ['..#..', '##..#', '##.##', '.###.'], why: 'Row 3 has dark runs of 2 and 2, row 4 one of 3. The third column has two runs of 1, in rows 1 and 4. No other pattern has these numbers.' },
    { in: { rows: [[1], [2], [1, 1], [1, 1]], columns: [[1, 1], [1, 1], [1], [1, 1]] }, out: [], why: 'Both sides ask for 7 dark stitches. Columns 1, 2 and 4 each have one in rows 1 and 2, so the run of 2 in row 2 lies in columns 1 and 2. Both then need their second one in row 4, where the two would touch.' },
    { in: { rows: [[1], [1], [1], [1], [1]], columns: [[1], [2], [], [1, 1]] }, out: ['#...', '...#', '.#..', '.#..', '...#'], why: 'Column 2 takes two rows that touch, column 4 two that do not, and column 1 the one that is left. Column 3 stays light. There are other ways to do this, for example the same pattern upside down, and each is right.' },
  ],
  hidden: [
    { name: 'One light stitch', in: { rows: [[]], columns: [[]] }, breaks: 'Expecting a run in every line. The right answer is one row with one light stitch, and not an empty list.', catches: ['Takes an empty list for an unknown line'] },
    { name: 'A single row', in: { rows: [[2, 1]], columns: [[], [1], [1], [], [1], []] }, breaks: 'Looking at the rows only. Three ways would fit the row, and the columns leave one.' },
    { name: 'A single column', in: { rows: [[1], [1], [], [1], [1]], columns: [[2, 2]] }, breaks: 'Mixing up rows and columns where the pattern is not a square.' },
    { name: 'A run that is too long', in: { rows: [[3], []], columns: [[1], [2]] }, breaks: 'Running past the end of a line. Both sums are 3, but a row of two stitches has no room for a run of three.' },
    { name: 'No guess needed', in: edge(['..##', '.###', '###.']), breaks: 'Keeping the first way that suits a row. Here the lines settle everything alone, while the way that lies furthest to the left is wrong.', catches: ['Takes the first way that fits for each row'] },
    { name: 'No line gives a first stitch', in: edge(['.#.##.', '....##', '#.##..', '#.#...', '..#.#.', '.#.#.#']), breaks: 'Giving up when no line alone is sure of anything. Here that is so from the very beginning, and there is still one pattern only.', catches: ['Stops when no line helps', 'Checks only how many are dark'] },
    { name: 'Again nothing to begin with', in: edge(['#....#.#', '.##.#..#', '#...#.#.', '..##.#.#', '#..#....', '.##..##.', '.##..#..', '##.#....']), breaks: 'Undoing too little after a dead end. Several trials fail before the first stitch is sure.', catches: ['Undoes only the guess', 'Lets two runs touch'] },
    { name: 'One dark stitch in every line', make: () => ({ rows: Array(25).fill([1]), columns: Array(25).fill([1]) }), breaks: 'Trying everything twice where nothing can be learned. There are 25 · 24 · 23 and so on patterns, each one is right, and no trial ever fails.' },
    { name: 'A chessboard', make: () => edge(upTo(25).map((y) => upTo(25).map((x) => ((x + y) % 2 ? '.' : '#')).join(''))), want: () => upTo(25).map((y) => upTo(25).map((x) => ((x + y) % 2 ? '.' : '#')).join('')), breaks: 'Leaving too little room for the runs of a line. Every second line has 13 runs of one stitch, the most there can be.' },
    { name: 'All light', make: () => ({ rows: Array(25).fill([]), columns: Array(25).fill([]) }), want: () => Array(25).fill('.'.repeat(25)), breaks: 'Treating a line without numbers as one you know nothing about.', catches: ['Takes an empty list for an unknown line'] },
    { name: 'By chance, largest size', size: 25, make: 'random', breaks: 'Stopping too early. Even where most stitches are dark, a few stay open after all lines have spoken, and one wrong way early on spoils the rest.', },
    { name: 'A guess that fails late, 25 by 25', make: () => DEEP, breaks: 'Guessing the first open stitch. What follows from a wrong one shows only many guesses later, and until then the work is done for nothing.', catches: ['row-by-row', 'sure-stitches'] },
    { name: 'A guess that fails late, 20 by 25', make: () => WIDE, breaks: 'Trusting a good start. More than half of the stitches come out without a guess, and the rest holds on for a long time.', catches: ['row-by-row', 'sure-stitches'] },
    { name: 'A misread number, 22 by 25', make: () => SPOILT, want: () => [], breaks: 'Hoping for a lucky guess. No pattern has these numbers, although all sums agree, so every branch has to fail.', catches: ['row-by-row', 'sure-stitches'] },
    { name: 'A misread number, 25 by 23', make: () => SPOILT_TOO, want: () => [], breaks: 'Looking for the contradiction in one place only. It shows after thousands of trials, and no single stitch is to blame.', catches: ['row-by-row', 'sure-stitches'] },
  ],
  random: (r, n = r.int(1, 5)) => {
    const w = n > 5 ? n : r.int(1, 5), dark = n > 5 ? 0.6 : r.pick([0.3, 0.5, 0.7])
    const input = edge(upTo(n).map(() => upTo(w).map(() => (r.chance(dark) ? '#' : '.')).join('')))
    if (n <= 5 && r.chance(0.25)) { const runs = r.pick([...input.rows, ...input.columns]); if (runs.length) runs[r.int(0, runs.length - 1)]++; else runs.push(1) }
    return input
  },
  approaches: [{ code: { js: (codeOf(true)).js } }],
}
