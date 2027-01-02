// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const rising = (a, b) => a - b
const notesOf = (rope) => rope.flatMap((a, i) => rope.slice(0, i).map((b) => Math.abs(a - b)))
const inARow = (n) => Array.from({ length: n }, (_, i) => i)
const mixed = (r, rope, worn) => {
  const notes = notesOf(rope).sort(rising)
  if (worn !== undefined) notes[notes.indexOf(worn)]++
  return { knots: rope.length, distances: r.shuffle(notes) }
}
const LONG = 10000000
const bothSides = (places) => places.flatMap((x) => [x, LONG - x])
const lateFault = (pairs) => [0, 1000, LONG - 900000, LONG, ...bothSides(inARow(pairs).map((i) => 900001 + i * 37 + ((i * i * 7) % 19))), ...bothSides([(LONG - 899000) / 2])].sort(rising)
const evenPairs = (pairs) => inARow(pairs).map((i) => 160000 * (i + 1) + ((i * i * 7919) % 100003))
const TANGLED = [0, 4, 12, 15, 16, 18, 19, 19, 20, 22, 25, 25, 27, 31, 31, 32, 39, 75, 76, 77, 78, 84, 86, 87, 89, 91, 93, 94, 95, 100]
const searchCode = {
  python: (rule) => `
from collections import Counter


def places_of_knots(knots, distances):
    if knots == 1:
        return [0]                                        #@ single
    bag = Counter(distances)
    values = sorted(bag)
    rope = [0]

    def put(place):
        for i, other in enumerate(rope):
            gap = abs(place - other)
            if bag[gap] == 0:
                for before in rope[:i]:
                    bag[abs(place - before)] += 1
                return False                              #@ missing
            bag[gap] -= 1
        rope.append(place)                                #@ put ends
        return True

    def take_off():
        place = rope.pop()                                #@ back
        for other in rope:
            bag[abs(place - other)] += 1                  #@ back
${rule ? `
    # tried: the distance whose left place was looked at before, or -1
    def search(top, tried):` : `
    def search(top):`}
        if len(rope) == knots:
            return True
        while bag[values[top]] == 0:
            top -= 1
        far = values[top]                                 #@ far
        left = length - far
${rule ? `        if far != tried and put(left):
            if search(top, -1):
                return True
            take_off()
        if far != left and put(far):
            if search(top, far):
                return True
            take_off()` : `        if put(left):
            if search(top):
                return True
            take_off()
        if far != left and put(far):
            if search(top):
                return True
            take_off()`}
        return False

    length = values[-1]
    put(length)
    if search(len(values) - 1${rule ? ', -1' : ''}):
        return sorted(rope)                               #@ end
    return []                                             #@ none
`,
  js: (rule) => `
function placesOfKnots(knots, distances) {
  if (knots === 1) return [0];                            //@ single
  const bag = new Map();
  for (const d of distances) bag.set(d, (bag.get(d) || 0) + 1);
  const values = [...bag.keys()].sort((a, b) => a - b);
  const length = values[values.length - 1];
  const rope = [0];
  const change = (gap, by) => bag.set(gap, bag.get(gap) + by);

  function put(place) {
    for (let i = 0; i < rope.length; i++) {
      const gap = Math.abs(place - rope[i]);
      if (!bag.get(gap)) {
        while (i-- > 0) change(Math.abs(place - rope[i]), 1);
        return false;                                     //@ missing
      }
      change(gap, -1);
    }
    rope.push(place);                                     //@ put ends
    return true;
  }

  function takeOff() {
    const place = rope.pop();                             //@ back
    for (const other of rope) change(Math.abs(place - other), 1);   //@ back
  }
${rule ? `
  // tried: the distance whose left place was looked at before, or -1
  function search(top, tried) {` : `
  function search(top) {`}
    if (rope.length === knots) return true;
    while (bag.get(values[top]) === 0) top--;
    const far = values[top], left = length - far;         //@ far
${rule ? `    if (far !== tried && put(left)) {
      if (search(top, -1)) return true;
      takeOff();
    }
    if (far !== left && put(far)) {
      if (search(top, far)) return true;
      takeOff();
    }` : `    if (put(left)) {
      if (search(top)) return true;
      takeOff();
    }
    if (far !== left && put(far)) {
      if (search(top)) return true;
      takeOff();
    }`}
    return false;
  }

  put(length);
  if (!search(values.length - 1${rule ? ', -1' : ''})) return [];${rule ? '    ' : '        '}                 //@ none
  return rope.sort((a, b) => a - b);                      //@ end
}
`,
  java: (rule) => `
${'import'} java.util.*;

class Solution {
  static Map<Integer, Integer> bag;
  static int[] values, rope;
  static int size, length;

  static boolean put(int place) {
    for (int i = 0; i < size; i++) {
      int gap = Math.abs(place - rope[i]);
      if (bag.getOrDefault(gap, 0) == 0) {
        while (i-- > 0) bag.merge(Math.abs(place - rope[i]), 1, Integer::sum);
        return false;                                     //@ missing
      }
      bag.merge(gap, -1, Integer::sum);
    }
    rope[size++] = place;                                 //@ put ends
    return true;
  }

  static void takeOff() {
    int place = rope[--size];                             //@ back
    for (int i = 0; i < size; i++) {
      bag.merge(Math.abs(place - rope[i]), 1, Integer::sum);   //@ back
    }
  }
${rule ? `
  // tried: the distance whose left place was looked at before, or -1
  static boolean search(int top, int tried) {` : `
  static boolean search(int top) {`}
    if (size == rope.length) return true;
    while (bag.get(values[top]) == 0) top--;
    int far = values[top], left = length - far;           //@ far
${rule ? `    if (far != tried && put(left)) {
      if (search(top, -1)) return true;
      takeOff();
    }
    if (far != left && put(far)) {
      if (search(top, far)) return true;
      takeOff();
    }` : `    if (put(left)) {
      if (search(top)) return true;
      takeOff();
    }
    if (far != left && put(far)) {
      if (search(top)) return true;
      takeOff();
    }`}
    return false;
  }

  static int[] placesOfKnots(int knots, int[] distances) {
    if (knots == 1) return new int[]{0};                  //@ single
    bag = new HashMap<>();
    for (int d : distances) bag.merge(d, 1, Integer::sum);
    values = bag.keySet().stream().sorted().mapToInt(d -> d).toArray();
    length = values[values.length - 1];
    rope = new int[knots];
    size = 1;
    put(length);
    if (!search(values.length - 1${rule ? ', -1' : ''})) return new int[0];${rule ? '' : '    '}       //@ none
    Arrays.sort(rope);
    return rope;                                          //@ end
  }
}
`,
  cpp: (rule) => `
#include <algorithm>
#include <cstdlib>
#include <map>
#include <unordered_map>
#include <vector>
using namespace std;

unordered_map<int, int> bag;
vector<int> values, rope;
int knots_, length_;

bool put(int place) {
  for (int i = 0; i < (int)rope.size(); i++) {
    auto note = bag.find(abs(place - rope[i]));
    if (note == bag.end() || note->second == 0) {
      while (i-- > 0) bag[abs(place - rope[i])]++;
      return false;                                       //@ missing
    }
    note->second--;
  }
  rope.push_back(place);                                  //@ put ends
  return true;
}

void takeOff() {
  int place = rope.back();                                //@ back
  rope.pop_back();
  for (int other : rope) bag[abs(place - other)]++;       //@ back
}
${rule ? `
// tried: the distance whose left place was looked at before, or -1
bool search(int top, int tried) {` : `
bool search(int top) {`}
  if ((int)rope.size() == knots_) return true;
  while (bag[values[top]] == 0) top--;
  int far = values[top], left = length_ - far;            //@ far
${rule ? `  if (far != tried && put(left)) {
    if (search(top, -1)) return true;
    takeOff();
  }
  if (far != left && put(far)) {
    if (search(top, far)) return true;
    takeOff();
  }` : `  if (put(left)) {
    if (search(top)) return true;
    takeOff();
  }
  if (far != left && put(far)) {
    if (search(top)) return true;
    takeOff();
  }`}
  return false;
}

vector<int> placesOfKnots(int knots, const vector<int>& distances) {
  if (knots == 1) return {0};                             //@ single
  map<int, int> sorted;
  for (int d : distances) sorted[d]++;
  bag = unordered_map<int, int>(sorted.begin(), sorted.end());
  values.clear();
  for (auto& [d, many] : sorted) values.push_back(d);
  knots_ = knots;
  length_ = values.back();
  rope = {0};
  put(length_);
  if (!search(values.size() - 1${rule ? ', -1' : ''})) return {};${rule ? '' : '    '}              //@ none
  sort(rope.begin(), rope.end());
  return rope;                                            //@ end
}
`,
}
const codeOf = (rule) => Object.fromEntries(Object.entries(searchCode).map(([language, write]) => [language, write(rule)]))
export default {
  level: 'very hard',
  sections: ['two-pointers', 'sorting'],
  call: {
    name: 'placesOfKnots',
    takes: {
      knots: { type: 'int', label: 'Number of knots', min: 1, max: 60, most: 6 },
      distances: { type: 'int[]', label: 'Distances, mixed up', min: 0, max: 10000000, least: 0, upTo: 1770, most: 15 },
    },
    gives: 'int[]',
    valid: ({ knots, distances }) => (distances.length === (knots * (knots - 1)) / 2 ? undefined : `${knots} ${knots === 1 ? 'knot has' : 'knots have'} ${(knots * (knots - 1)) / 2} distances, and there are ${distances.length} notes.`),
  },
  examples: [
    { in: { knots: 5, distances: [7, 3, 14, 5, 9, 2, 11, 7, 4, 6] }, out: [0, 3, 7, 9, 14], why: 'From 0 to the others: 3, 7, 9, 14. From 3: 4, 6, 11. From 7: 2, 7. From 9: 5. These are the ten notes. Turned round it is 0, 5, 7, 11, 14, which comes later.' },
    { in: { knots: 6, distances: [5, 17, 3, 12, 8, 20, 9, 5, 14, 3, 17, 5, 9, 12, 8] }, out: [], why: 'With a 4 in place of one 5 it would be 0, 3, 8, 12, 17, 20. As it is, nothing fits.' },
    { in: { knots: 4, distances: [5, 0, 9, 4, 5, 4] }, out: [0, 4, 4, 9], why: 'Two knots lie at 4, with distance 0. The other way round would be 0, 5, 5, 9.' },
  ],
  hidden: [
    { name: 'A single knot', in: { knots: 1, distances: [] }, breaks: 'Looking for the largest note in an empty bag. One knot has no distances, and it lies at 0.' },
    { name: 'All in one place', in: { knots: 4, distances: [0, 0, 0, 0, 0, 0] }, breaks: 'Taking a distance of 0 for no note at all, or allowing each place only once.', catches: ['Allows each place only once'] },
    { name: 'A double knot', in: { knots: 5, distances: [6, 0, 10, 4, 6, 6, 10, 0, 6, 4] }, breaks: 'Forbidding a second knot at the same place. Here two places hold two knots each, and one of them is an end.', catches: ['Allows each place only once'] },
    { name: 'The same distance again and again', in: { knots: 5, distances: [5, 5, 5, 5, 10, 10, 10, 15, 15, 20] }, breaks: 'Small slips with equal notes. Five knots in equal steps have four times the same distance.' },
    { name: 'One note too few', in: { knots: 5, distances: [6, 6, 12, 18, 6, 12, 24, 12, 18, 12] }, breaks: 'Asking only whether there is such a note. Every distance of an even rope is there, but one 6 has turned into a 12.', catches: ['Does not count the notes'] },
    { name: 'The ends fit, the rest does not', in: { knots: 4, distances: [13, 9, 9, 4, 4, 6] }, breaks: 'Checking a new knot only against the two ends. Knots at 4 and 9 need a 5, and there is a 6.', catches: ['Checks only the two ends'] },
    { name: 'Several wrong turns', in: { knots: 6, distances: [3, 9, 1, 6, 4, 2, 8, 3, 1, 7, 4, 3, 5, 6, 2] }, breaks: 'Deciding for a side and never going back. The left place looks right twice and is wrong both times.', catches: ['Never goes back', 'Loses notes on the way back'] },
    { name: 'Sixty knots in equal steps', make: (r) => mixed(r, inARow(60).map((i) => i * 169491)), want: () => inARow(60).map((i) => i * 169491), breaks: 'Going from left to right is lucky here. But 59 notes carry the same number, and each one has to be used exactly once.' },
    { name: 'Sixty knots in one place', make: () => ({ knots: 60, distances: Array(1770).fill(0) }), want: () => Array(60).fill(0), breaks: 'The smallest numbers at the largest size. All 1,770 notes are zeros.', catches: ['Allows each place only once'] },
    { name: 'Sixty knots by chance', size: 60, make: 'random', breaks: 'Going from left to right. Any knots of the rope that follow each other look right for a long time, and there are far too many choices of them.', catches: ['left-to-right', 'Starts with the right side'] },
    { name: 'The left side fails late', make: (r) => mixed(r, lateFault(27)), want: () => lateFault(27), breaks: 'Trying the same ropes again and again. The third knot belongs to the right. On the left the fault shows only after 27 pairs, which can come in 134 million orders.', catches: ['left-to-right', 'two-places', 'Never goes back'] },
    { name: 'One note is off by one', make: (r) => mixed(r, [0, LONG, ...bothSides(evenPairs(29))], LONG - 2 * Math.max(...evenPairs(29))), want: () => [], breaks: 'Hoping for a lucky start. No rope fits, and the two knots in the middle are the first that show it. So everything has to fail.', catches: ['left-to-right', 'two-places'] },
    { name: 'A tangle of equal distances', make: (r) => mixed(r, TANGLED), want: () => TANGLED, breaks: 'Wasting time on each knot. The rope is short, so wrong knots find their distances again and again, and 29,000 of them have to be taken off.', catches: ['left-to-right', 'Never goes back'] },
  ],
  random: (r, n = r.int(r.chance(0.2) ? 1 : 3, 6)) => {
    const far = n > 6 ? LONG : r.int(1, r.pick([6, 12, 30])), rope = [0, ...Array.from({ length: n - 1 }, () => r.int(0, far))].sort(rising)
    const input = mixed(r, rope)
    if (n <= 6 && n > 2 && r.chance(0.3)) input.distances[r.int(0, input.distances.length - 1)]++
    return input
  },
  approaches: [{ code: { js: (codeOf(true)).js } }],
}
