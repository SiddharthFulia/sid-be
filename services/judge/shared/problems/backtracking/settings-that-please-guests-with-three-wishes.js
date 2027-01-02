// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const numberOf = Math.abs
const comesTrue = (setting, wish) => setting[numberOf(wish) - 1] === (wish > 0 ? 1 : 0)
const content = (setting, wishes) => wishes.some((w) => comesTrue(setting, w))
const loose = (from, many) => upTo(many).map((i) => [from + 3 * i, from + 3 * i + 1, from + 3 * i + 2])
const CUBE = [[0, 1, 2], [0, 3, 4], [1, 5, 6], [3, 5, 7], [2, 8, 9], [4, 8, 10], [6, 9, 11], [7, 10, 11]]
const knot = (from) => CUBE.flatMap((corner, c) => upTo(8).filter((m) => ((m & 1) + ((m >> 1) & 1) + (m >> 2)) % 2 === (c === 5 ? 0 : 1)).map((m) => corner.map((e, i) => ((m >> i) & 1 ? -1 : 1) * (from + e))))
const chain = (n) => [[1, 1, 1], ...upTo(n - 1).map((i) => [-(i + 1), i + 2, -(i + 1)])]
const CLIMBED = '12 -15 -18 -43 34 -23 -48 13 10 -30 -34 17 -32 16 49 -17 -31 33 -50 -22 -16 -32 38 30 3 46 45 49 -22 -1 -11 48 38 24 -1 32 20 -12 26 27 -50 1 -13 -11 35 11 -8 -46 12 -35 -30 -16 -47 -10 -43 -10 -18 8 -19 -30 44 -41 -36 -36 11 29 -41 -4 -13 17 -30 -24 -45 25 6 41 45 -22 -22 -24 14 -48 -19 -7 -29 10 22 16 -35 3 -5 21 -42 17 10 -28 49 41 -42 -36 24 -32 42 28 -21 29 -23 36 11 -46 8 22 44 23 16 -44 21 -35 17 -46 3 -47 -42 14 -24 18 -3 27 2 -19 49 31 -25 -7 19 -10 -18 -24 -6 2 -8 1 -37 34 5 -28 -2 -29 -4 -50 -21 40 39 26 -12 -45 49 10 -8 -48 -44 -32 -24 19 -6 9 36 -45 -45 -42 -50 -18 -4 42 23 -19 -34 -1 -3 24 13 -12 -30 42 18 21 -42 -3 -14 -5 35 -25 4 -24 -40 -14 -29 20 7 -40 -30 5 32 27 34 -40 37 43 26 28 40 -24 -11 -38 -50 3 40 -4 38 -45 -27 -30 11 -37 -28 1 -34 35 10 47 50 33 17 -49 -34 24 -11 24 31 -44 -36 47 -40 41 25 5 -32 34 3 -5 -21 6 -50 -9 31 -38 -27 2 -27 15 36 28 -7 -6 -47 -46 8 -37 35 4 -25 24 -23 -1 2 8 34 -9 4 -9 31 20 -17 26 -8 -44 -49 -25 18 -41 -39 -9 18 -8 -35 38 1 -45 -46 -36 37 34 21 -36 9 -19 8 39 -45 30 44 19 -35 14 49 7 15 -45 50 47 -8 -9 -5 -6 -8 46 33 -9 45 -18 26 -38 -25 -29 11 31 -42 34 -18 6 -16 -45 -47 -26 27 47 40 19 9 -31 -25 -16 -10 -47 35 -6 43 -29 -50 43 25 31 29 -31 23 -19 33 -19 42 -17 -29 -22 7 -50 43 -34 28 -33 42 45 9 -50 -22 13 -42 35 -24 9 -46 27 -9 -16 5 -4 -46 -15 37 24 9 2 46 -6 44 -19 -47 33 -45 25 -47 33 -2 38 -3 10 -22 -20 -42 31 25 24 -24 43 -1 -5 -7 -6 38 21 -6 2 5 -14 -7 -14 -24'.split(' ').map(Number)
const threes = (xs) => upTo(xs.length / 3).map((i) => xs.slice(3 * i, 3 * i + 3))
const anyGuest = (r, from, to) => { const s = new Set(); while (s.size < Math.min(3, to - from + 1)) s.add(r.int(from, to)); const xs = [...s]; while (xs.length < 3) xs.push(r.pick(xs)); return xs.map((x) => (r.chance(0.5) ? x : -x)) }
const guessCode = {
  python: (jump) => `
def set_switches(switches, guests):
    wants = [list(dict.fromkeys(wishes)) for wishes in guests]   # none twice
    losers = {w: [] for w in range(-switches, switches + 1)}
    for guest, wishes in enumerate(wants):
        for w in wishes:
            losers[-w].append(guest)                      # switch set to -w: this wish is gone
    setting = [None] * (switches + 1)                     #@ begin
${jump ? `    why = [-1] * (switches + 1)
` : ''}    trail = []

    def turn(wish${jump ? ', reason' : ''}):
        setting[abs(wish)] = wish > 0
${jump ? `        why[abs(wish)] = reason
` : ''}        trail.append(wish)

    def still_open(guest):
        found = []
        for w in wants[guest]:
            value = setting[abs(w)]
            if value is None:
                found.append(w)
            elif value == (w > 0):
                return None                               # content
        return found

    # Returns a guest who has nothing left, or -1
    def follow(i):
        while i < len(trail):
            for guest in losers[trail[i]]:
                found = still_open(guest)
                if found == []:
                    return guest                          #@ dead
                if found and len(found) == 1:
                    turn(found[0]${jump ? ', guest' : ''})${jump ? '       ' : '              '}                   #@ force
            i += 1
        return -1
${jump ? `
    def to_blame(guest):
        guesses, seen = set(), set()
        rest = [abs(w) for w in wants[guest]]
        while rest:
            s = rest.pop()
            if s in seen:
                continue
            seen.add(s)
            if why[s] < 0:
                guesses.add(s)
            else:
                rest += [abs(w) for w in wants[why[s]]]
        return guesses                                    #@ blame

    # None if all are content, else the guesses that made it fail
    def search():` : `
    def search():`}
        best = None
        for guest in range(len(wants)):
            found = still_open(guest)
            if found and (best is None or len(found) < len(best)):
                best = found
        if best is None:
            return ${jump ? 'None' : 'True'}
        mark = len(trail)
${jump ? `        blamed = set()
` : ''}        for guess in (best[0], -best[0]):
            turn(guess${jump ? ', -1' : ''})${jump ? '    ' : '        '}                              #@ guess
${jump ? `            dead = follow(mark)
            reasons = to_blame(dead) if dead >= 0 else search()
            if reasons is None:
                return None
            while len(trail) > mark:
                setting[abs(trail.pop())] = None
            if abs(guess) not in reasons:
                return reasons                            #@ skip
            blamed |= reasons
        return blamed - {abs(best[0])}                    #@ back

    if search() is not None:
        return []                                         #@ none` : `            if follow(mark) < 0 and search():
                return True
            while len(trail) > mark:
                setting[abs(trail.pop())] = None
        return False                                      #@ back

    if not search():
        return []                                         #@ none`}
    return [1 if value else 0 for value in setting[1:]]   #@ done
`,
  js: (jump) => `
function setSwitches(switches, guests) {
  const wants = guests.map((wishes) => [...new Set(wishes)]);   // none twice
  // losers[switches + w]: who loses a wish when the switch is set to w
  const losers = Array.from({ length: 2 * switches + 1 }, () => []);
  wants.forEach((wishes, guest) => {
    for (const w of wishes) losers[switches - w].push(guest);
  });
  const setting = Array(switches + 1).fill(null);         //@ begin
${jump ? `  const why = Array(switches + 1).fill(-1);
` : ''}  const trail = [];

  function turn(wish${jump ? ', reason' : ''}) {
    setting[Math.abs(wish)] = wish > 0;
${jump ? `    why[Math.abs(wish)] = reason;
` : ''}    trail.push(wish);
  }

  function stillOpen(guest) {
    const found = [];
    for (const w of wants[guest]) {
      const value = setting[Math.abs(w)];
      if (value === null) found.push(w);
      else if (value === (w > 0)) return null;            // content
    }
    return found;
  }

  // Returns a guest who has nothing left, or -1
  function follow(i) {
    for (; i < trail.length; i++) {
      for (const guest of losers[switches + trail[i]]) {
        const found = stillOpen(guest);
        if (!found) continue;
        if (found.length === 0) return guest;             //@ dead
        if (found.length === 1) turn(found[0]${jump ? ', guest' : ''});${jump ? '' : '       '}    //@ force
      }
    }
    return -1;
  }
${jump ? `
  function toBlame(guest) {
    const guesses = new Set(), seen = new Set();
    const rest = [...wants[guest]];
    while (rest.length) {
      const s = Math.abs(rest.pop());
      if (seen.has(s)) continue;
      seen.add(s);
      if (why[s] < 0) guesses.add(s);
      else rest.push(...wants[why[s]]);
    }
    return guesses;                                       //@ blame
  }

  // null if all are content, else the guesses that made it fail
  function search() {` : `
  function search() {`}
    let best = null;
    for (let guest = 0; guest < wants.length; guest++) {
      const found = stillOpen(guest);
      if (found && (!best || found.length < best.length)) best = found;
    }
    if (!best) return ${jump ? 'null' : 'true'};
    const mark = trail.length;
${jump ? `    const blamed = new Set(), s = Math.abs(best[0]);
` : ''}    for (const guess of [best[0], -best[0]]) {
      turn(guess${jump ? ', -1' : ''});${jump ? '   ' : '       '}                                 //@ guess
${jump ? `      const dead = follow(mark);
      const reasons = dead >= 0 ? toBlame(dead) : search();
      if (!reasons) return null;
      while (trail.length > mark) setting[Math.abs(trail.pop())] = null;
      if (!reasons.has(s)) return reasons;                //@ skip
      for (const t of reasons) blamed.add(t);
    }
    blamed.delete(s);                                     //@ back
    return blamed;
  }

  if (search()) return [];                                //@ none` : `      if (follow(mark) < 0 && search()) return true;
      while (trail.length > mark) setting[Math.abs(trail.pop())] = null;
    }
    return false;                                         //@ back
  }

  if (!search()) return [];                               //@ none`}
  return setting.slice(1).map((value) => (value ? 1 : 0));   //@ done
}
`,
  java: (jump) => `
\${IMPORT} java.util.*;

class Solution {
  static int[][] wants;
  static List<Integer>[] losers;                          // [switches + w]: who loses a wish by w
  static int[] setting${jump ? ', why' : ''}, trail;
  static int switches, length, open;
${jump ? '  static final long DONE = -1;\n  static long seen;                                       // bit s stands for switch s\n' : ''}
  static void turn(int wish${jump ? ', int reason' : ''}) {
    setting[Math.abs(wish)] = wish;
${jump ? `    why[Math.abs(wish)] = reason;
` : ''}    trail[length++] = wish;
  }

  // How many wishes can still come true, or 9 if one has. The first goes into open
  static int stillOpen(int guest) {
    int found = 0;
    for (int w : wants[guest]) {
      if (setting[Math.abs(w)] == w) return 9;
      if (setting[Math.abs(w)] == 0 && found++ == 0) open = w;
    }
    return found;
  }

  // Returns a guest who has nothing left, or -1
  static int follow(int i) {
    for (; i < length; i++) {
      for (int guest : losers[switches + trail[i]]) {
        int found = stillOpen(guest);
        if (found == 0) return guest;                     //@ dead
        if (found == 1) turn(open${jump ? ', guest' : ''});${jump ? '' : '       '}                //@ force
      }
    }
    return -1;
  }
${jump ? `
  static long toBlame(int guest) {
    long guesses = 0;
    for (int w : wants[guest]) {
      int s = Math.abs(w);
      if ((seen >> s & 1) == 1) continue;
      seen |= 1L << s;
      guesses |= why[s] < 0 ? 1L << s : toBlame(why[s]);
    }
    return guesses;                                       //@ blame
  }

  // DONE if all are content, else the guesses that made it fail
  static long search() {` : `
  static boolean search() {`}
    int wish = 0, fewest = 9, mark = length;
    for (int guest = 0; guest < wants.length; guest++) {
      int found = stillOpen(guest);
      if (found >= fewest) continue;
      fewest = found;
      wish = open;
    }
    if (fewest == 9) return ${jump ? 'DONE' : 'true'};
${jump ? `    long bit = 1L << Math.abs(wish), blamed = 0;
` : ''}    for (int guess : new int[]{wish, -wish}) {
      turn(guess${jump ? ', -1' : ''});${jump ? '   ' : '       '}                                 //@ guess
${jump ? `      int dead = follow(mark);
      seen = 0;
      long reasons = dead >= 0 ? toBlame(dead) : search();
      if (reasons == DONE) return DONE;
      while (length > mark) setting[Math.abs(trail[--length])] = 0;
      if ((reasons & bit) == 0) return reasons;           //@ skip
      blamed |= reasons;
    }
    return blamed & ~bit;                                 //@ back` : `      if (follow(mark) < 0 && search()) return true;
      while (length > mark) setting[Math.abs(trail[--length])] = 0;
    }
    return false;                                         //@ back`}
  }

  static int[] setSwitches(int n, int[][] guests) {
    switches = n;
    wants = new int[guests.length][];
    losers = new List[2 * n + 1];
    for (int i = 0; i <= 2 * n; i++) losers[i] = new ArrayList<>();
    for (int guest = 0; guest < wants.length; guest++) {
      wants[guest] = Arrays.stream(guests[guest]).distinct().toArray();
      for (int w : wants[guest]) losers[n - w].add(guest);
    }
    setting = new int[n + 1];                             //@ begin
${jump ? `    why = new int[n + 1];
` : ''}    trail = new int[n];
    length = 0;
    if (${jump ? 'search() != DONE' : '!search()'}) return new int[0];${jump ? '' : '       '}              //@ none
    return Arrays.stream(setting, 1, n + 1).map(w -> w > 0 ? 1 : 0).toArray();   //@ done
  }
}
`,
  cpp: (jump) => `
#include <cstdlib>
#include <set>
#include <vector>
using namespace std;

vector<vector<int>> wants, losers;                        // losers[switches_ + w]: who loses by w
vector<int> setting${jump ? ', why' : ''}, trail;
int switches_, open_;
${jump ? 'const long long DONE = -1;\nlong long seen;                                           // bit s stands for switch s\n' : ''}
void turn(int wish${jump ? ', int reason' : ''}) {
  setting[abs(wish)] = wish;
${jump ? `  why[abs(wish)] = reason;
` : ''}  trail.push_back(wish);
}

// How many wishes can still come true, or 9 if one has. The first goes into open_
int stillOpen(int guest) {
  int found = 0;
  for (int w : wants[guest]) {
    if (setting[abs(w)] == w) return 9;
    if (setting[abs(w)] == 0 && found++ == 0) open_ = w;
  }
  return found;
}

// Returns a guest who has nothing left, or -1
int follow(size_t i) {
  for (; i < trail.size(); i++) {
    for (int guest : losers[switches_ + trail[i]]) {
      int found = stillOpen(guest);
      if (found == 0) return guest;                       //@ dead
      if (found == 1) turn(open_${jump ? ', guest' : ''});${jump ? '' : '       '}                 //@ force
    }
  }
  return -1;
}
${jump ? `
long long toBlame(int guest) {
  long long guesses = 0;
  for (int w : wants[guest]) {
    int s = abs(w);
    if (seen >> s & 1) continue;
    seen |= 1LL << s;
    guesses |= why[s] < 0 ? 1LL << s : toBlame(why[s]);
  }
  return guesses;                                         //@ blame
}

// DONE if all are content, else the guesses that made it fail
long long search() {` : `
bool search() {`}
  int wish = 0, fewest = 9, mark = trail.size();
  for (int guest = 0; guest < (int)wants.size(); guest++) {
    int found = stillOpen(guest);
    if (found >= fewest) continue;
    fewest = found;
    wish = open_;
  }
  if (fewest == 9) return ${jump ? 'DONE' : 'true'};
${jump ? `  long long bit = 1LL << abs(wish), blamed = 0;
` : ''}  for (int guess : {wish, -wish}) {
    turn(guess${jump ? ', -1' : ''});${jump ? '   ' : '       '}                                   //@ guess
${jump ? `    int dead = follow(mark);
    seen = 0;
    long long reasons = dead >= 0 ? toBlame(dead) : search();
    if (reasons == DONE) return DONE;
` : `    if (follow(mark) < 0 && search()) return true;
`}    for (; (int)trail.size() > mark; trail.pop_back()) setting[abs(trail.back())] = 0;
${jump ? `    if (!(reasons & bit)) return reasons;                 //@ skip
    blamed |= reasons;
  }
  return blamed & ~bit;                                   //@ back` : `  }
  return false;                                           //@ back`}
}

vector<int> setSwitches(int switches, const vector<vector<int>>& guests) {
  switches_ = switches;
  wants.clear(), trail.clear();
  losers.assign(2 * switches + 1, {});
  for (auto& wishes : guests) {
    set<int> own(wishes.begin(), wishes.end());           // no wish twice
    for (int w : own) losers[switches - w].push_back(wants.size());
    wants.push_back({own.begin(), own.end()});
  }
  setting.assign(switches + 1, 0);                        //@ begin
${jump ? `  why.assign(switches + 1, -1);
` : ''}  if (${jump ? 'search() != DONE' : '!search()'}) return {};${jump ? '' : '       '}                        //@ none
  vector<int> answer;
  for (int s = 1; s <= switches; s++) answer.push_back(setting[s] > 0);
  return answer;                                          //@ done
}
`,
}
const codeOf = (jump) => Object.fromEntries(Object.entries(guessCode).map(([language, write]) => [language, write(jump).replace('${IMPORT}', 'import')]))
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'graph-search'],
  call: {
    name: 'setSwitches',
    takes: {
      switches: { type: 'int', label: 'Number of switches', min: 1, max: 50, most: 8 },
      guests: { type: 'int[][]', label: 'Guests, three wishes each', min: -50, max: 50, least: 0, upTo: 220, most: 12 },
    },
    gives: 'int[]',
    valid({ switches, guests }) {
      if (guests.some((w) => w.length !== 3)) return 'Each guest names three wishes, such as [2, -1, 3].'
      if (guests.some((w) => w.includes(0))) return 'Switches are counted from 1. A wish is 1 or more for on, -1 or less for off.'
      const far = guests.flat().find((w) => numberOf(w) > switches)
      if (far !== undefined) return `There is no switch ${numberOf(far)}. The last one is ${switches}.`
    },
  },
  same: (got, want, { switches, guests }) => Array.isArray(got) && (want.length ? got.length === switches && got.every((x) => x === 0 || x === 1) && guests.every((w) => content(got, w)) : got.length === 0),
  examples: [
    { in: { switches: 6, guests: [[3, -6, 1], [1, -2, -3], [5, 2, -3], [4, 1, -6], [-3, 2, 4], [-3, 4, -5], [-3, -2, 5], [-5, -3, -4], [5, 6, -4]] }, out: [0, 0, 0, 0, 1, 0], why: 'Only switch 5 is on. Guests 1 and 4 are glad that 6 is off, guests 3 and 9 that 5 is on, and the others that 3 is off. There are more settings that please all nine.' },
    { in: { switches: 3, guests: [[1, 2, 3], [-1, 2, 3], [1, -2, 3], [-1, -2, 3], [1, 2, -3], [-1, 2, -3], [1, -2, -3], [-1, -2, -3]] }, out: [], why: 'Three switches can be set in eight ways, and for each of them there is a guest who wants all three the other way.' },
    { in: { switches: 4, guests: [[2, 2, 2], [-2, 4, 4], [3, -3, -4], [-2, -4, 1]] }, out: [1, 1, 0, 1], why: 'The first guest names switch 2 three times, so it is on. Then the second one needs 4 on, and the fourth one 1 on. The third one is content anyway, so switch 3 does not matter.' },
  ],
  hidden: [
    { name: 'No guests', in: { switches: 3, guests: [] }, breaks: 'Taking an empty answer for “nothing to do”. An empty list means that there is no setting, but here every setting is right.', catches: ['Leaves free switches without a position'] },
    { name: 'The same wish three times', in: { switches: 2, guests: [[1, 1, 1], [-1, -1, -2], [2, 2, -1], [2, -2, 1]] }, breaks: 'Counting three open wishes where there is only one. Switch 1 has to be on, then 2 has to be off, and the third guest gets nothing.' },
    { name: 'On and off of one switch', in: { switches: 1, guests: [[1, -1, 1], [1, 1, -1], [-1, -1, -1], [1, -1, 1], [-1, 1, 1]] }, breaks: 'Stumbling over guests who are content with every setting. Four of the five are, and the switch has to be off.', catches: ['Lets the majority decide'] },
    { name: 'Only one setting', in: { switches: 6, guests: [[-1, 3, 2], [5, 1, 2], [-3, -4, 5], [4, 6, -5], [6, -4, -2], [3, -4, -2], [-6, 3, -2], [4, -2, 6], [-4, 2, -5], [-3, -4, -2], [-6, 3, -5], [5, -6, -3], [2, -4, 3], [-5, -3, -6]] }, breaks: 'Passing over the one setting of 64 that is right. Blaming too few guesses for a dead end is enough for that.', catches: ['Blames only the three switches', 'Lets the majority decide'] },
    { name: 'The blame of both halves', in: { switches: 6, guests: [[2, 4, 5], [-3, 2, 6], [-3, 2, 1], [-1, -5, -4], [-4, -1, 3], [1, 5, -4], [-5, -6, -1], [-1, -6, 2], [-4, -2, 1], [-3, 1, 4], [-4, -5, 1], [-1, 5, -2], [2, 6, 3], [1, 4, 5], [3, -4, 6], [-2, -5, 4]] }, breaks: 'Jumping back too far. Both positions of a switch have failed, each for a reason of its own, and only one of the two is handed on.', catches: ['Hands on only the second set', 'Leaves forced switches standing'] },
    { name: 'Two settings for 14 guests', in: { switches: 6, guests: [[5, -2, -1], [-5, -2, 3], [-5, -6, -4], [1, 5, 4], [5, 2, -3], [-4, -3, 2], [-5, 3, 4], [-6, 3, 5], [5, -6, -3], [2, 6, 1], [-3, -6, 1], [-5, -3, 4], [3, 2, 6], [5, -4, -2]] }, breaks: 'Any slip in the list of guesses that are to blame.', catches: ['Blames only the three switches', 'Hands on only the second set', 'Mends one guest after the other'] },
    { name: 'Five settings of 128', in: { switches: 7, guests: [[5, 4, -2], [6, 5, 2], [2, -7, 1], [-7, 4, -5], [-3, -5, 7], [-7, -3, 5], [-2, -5, 3], [-4, -6, 3], [-3, 7, -4], [-2, 6, 5], [-7, -6, -3], [-7, 2, -3], [-5, 4, -2], [7, -6, -4], [-3, -5, -7], [2, -5, 7], [3, -1, -4]] }, breaks: 'Leaving out a half although only the other half was to blame for what failed last.', catches: ['Hands on only the second set'] },
    { name: 'Fifty dominoes', make: () => ({ switches: 50, guests: [...chain(50)].reverse() }), want: () => Array(50).fill(1), breaks: 'Hoping for luck, or going over the guests only once. All 50 switches are forced, but the guests stand in the wrong order, and most changes by chance go the wrong way.', catches: ['Changes switches by chance'] },
    { name: 'The last domino falls the wrong way', make: () => ({ switches: 50, guests: [...chain(50), [-50, -50, -1]] }), want: () => [], breaks: 'Giving up too late or too early. All 50 switches are forced, and the last guest wants the opposite.' },
    { name: 'Loose guests first, a knot behind', make: () => ({ switches: 50, guests: [...loose(1, 12), ...knot(37)] }), want: () => [], breaks: 'Refuting the same thing again and again. Guests 13 to 44 can never all be content. Who begins with the first twelve finds that out 531,441 times.', catches: ['switch-by-switch', 'forced-switches'] },
    { name: 'A knot in front, loose guests behind', make: () => ({ switches: 50, guests: [...knot(37), ...loose(1, 12)] }), want: () => [], breaks: 'Setting the switches in the order of their numbers. The first 36 can be set in almost 14 billion ways without a complaint.', catches: ['switch-by-switch'] },
    { name: 'Most wishes about the last switches', make: (r) => ({ switches: 50, guests: [...upTo(40).map(() => anyGuest(r, 1, 50)), ...upTo(170).map(() => anyGuest(r, 16, 50))] }), breaks: 'Looking at the wishes too late. Most guests name three of the last 35 switches, so the first 15 say very little.', catches: ['switch-by-switch'] },
    { name: 'Found by a climb, no setting', make: () => ({ switches: 50, guests: threes(CLIMBED) }), want: () => [], breaks: 'Following the forced switches too slowly. These 145 guests were chosen so that as many guesses as possible are needed, whatever comes first.', catches: ['switch-by-switch'] },
    { name: 'Right at the border', size: 50, make: 'random', breaks: 'Trying changes until everybody is content. With so many guests there is hardly a setting, or none at all.', near: ['switch-by-switch'] },
    { name: 'All guests, one setting hidden', make: (r) => { const plan = upTo(50).map(() => r.int(0, 1)), guests = []; while (guests.length < 220) { const g = anyGuest(r, 1, 50); if (content(plan, g)) guests.push(g) } return { switches: 50, guests } }, breaks: 'Saying too soon that nothing works. The largest input, and there is a setting for it.', catches: ['Never goes back', 'Lets the majority decide'], near: ['switch-by-switch: python'] },
  ],
  random: (r, n = r.int(1, 7)) => ({ switches: n, guests: upTo(n > 7 ? Math.round(4.25 * n) : r.int(0, Math.min(12, 2 + 3 * n))).map(() => (n <= 7 && r.chance(0.15) ? upTo(3).map(() => r.int(1, n) * (r.chance(0.5) ? 1 : -1)) : anyGuest(r, 1, n))) }),
  approaches: [{ code: { js: (codeOf(true)).js } }],
}
