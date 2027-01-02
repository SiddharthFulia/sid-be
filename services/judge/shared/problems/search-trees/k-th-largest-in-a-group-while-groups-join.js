// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['graph-search', 'tree-techniques'],
  call: {
    name: 'askTheGroups',
    takes: {
      honey: { type: 'int[]', label: 'Jars of each keeper', min: 1, max: 1000000000, least: 1, upTo: 50000, most: 7 },
      steps: { type: 'int[][]', label: 'Steps', min: 0, max: 50000, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'int[]',
    valid({ honey, steps }) {
      for (const step of steps) {
        const [kind, a, x] = step
        if (step.length !== 3 || kind < 1 || kind > 2) return 'Each step has three numbers, and the first one is 1 or 2.'
        if (a >= honey.length || (kind === 1 && x >= honey.length)) return `There is no keeper ${a >= honey.length ? a : x}. The numbers go from 0 to ${honey.length - 1}.`
        if (kind === 2 && x < 1) return 'The third number of a question is at least 1.'
      }
    },
  },
  examples: [
    { in: { honey: [300, 450, 120, 450, 200, 380], steps: [[1, 0, 2], [2, 0, 1], [1, 3, 4], [1, 2, 4], [2, 0, 3], [2, 5, 2], [1, 1, 3], [2, 4, 2]] }, out: [0, 4, -1, 3], why: 'The third step joins 0 and 2 with 3 and 4. Their harvests are 450, 300, 200 and 120, so the 3rd is keeper 4. Keeper 5 is alone and has no 2nd. At the end 1 and 3 both have 450 jars. 1 is ahead, so 3 is second.' },
    { in: { honey: [60, 90], steps: [[2, 1, 1], [2, 0, 2], [1, 0, 1], [1, 1, 0], [2, 0, 2], [2, 0, 3]] }, out: [1, -1, 0, -1], why: 'Joining 1 and 0 once more changes nothing. The group has two keepers, not four.' },
    { in: { honey: [8, 8, 8], steps: [[1, 2, 1], [1, 1, 0], [2, 1, 1], [2, 1, 3]] }, out: [0, 2], why: 'All three have the same harvest, so they stand in the order of their numbers.' },
  ],
  hidden: [
    { name: 'A single keeper', in: { honey: [1000000000], steps: [[2, 0, 2]] }, breaks: 'Taking the last member when the group is too small. A 2nd one does not exist here.', catches: ['Takes the last one of a group that is too small'] },
    { name: 'Two pairs join', in: { honey: [5, 9, 4, 8], steps: [[1, 0, 1], [1, 2, 3], [1, 0, 2], [2, 2, 2], [2, 0, 4]] }, breaks: 'Moving only keeper 2 over. Keeper 3 belongs to the same group and has to come along.', catches: ['Joins only the two keepers that are named'] },
    { name: 'Joined once more', in: { honey: [30, 20], steps: [[1, 0, 1], [1, 1, 0], [2, 0, 2], [2, 0, 3]] }, breaks: 'Pouring a group into itself. Then each keeper is there twice, and 0 is first and second.', catches: ['Joins a group with itself'] },
    { name: 'Somebody joins with themselves', in: { honey: [6, 7], steps: [[1, 1, 1], [2, 1, 2]] }, breaks: 'Counting keeper 1 twice after a step that names them twice. The group still has one member.', catches: ['Joins a group with itself'] },
    { name: 'Equal harvests', in: { honey: [50, 50, 40, 50], steps: [[1, 3, 0], [1, 1, 3], [1, 2, 0], [2, 0, 1], [2, 0, 3]] }, breaks: 'Leaving the order of equal harvests to chance. 0 is ahead of 1, and 3 comes third.', catches: ['Puts the larger number first when equal', 'Counts equal harvests as one'] },
    { name: 'Asked before and after', in: { honey: [3, 4], steps: [[2, 1, 2], [1, 0, 1], [2, 1, 2]] }, breaks: 'Making all joins first and answering afterwards. At the first question keeper 1 is still alone.', catches: ['Makes all joins before the first answer'] },
    { name: 'The smallest and the largest', in: { honey: [1, 1000000000, 2], steps: [[1, 0, 1], [1, 1, 2], [2, 2, 1], [2, 2, 3]] }, breaks: 'Counting from the smallest harvest. The 1st is keeper 1 with a billion jars.', catches: ['Counts from the smallest'] },
    { name: 'A chain of joins', in: { honey: [10, 20, 30, 40, 50], steps: [[1, 3, 4], [1, 2, 3], [1, 1, 2], [1, 0, 1], [2, 0, 1], [2, 4, 5]] }, breaks: 'Forgetting members that came earlier. All five are in one group at the end.', catches: ['Joins only the two keepers that are named', 'Counts from the smallest'] },
    { name: 'Two groups, two questions', in: { honey: [7, 7, 9, 2], steps: [[1, 0, 3], [1, 1, 2], [2, 3, 1], [2, 1, 2], [1, 3, 2], [2, 0, 3]] }, breaks: 'Skipping a keeper with the same harvest. 0 and 1 both have 7 jars and take the 2nd and the 3rd place.', catches: ['Counts equal harvests as one'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Gathering and sorting a group for each question. Soon nearly everybody is in one of them.', catches: ['pick-out-and-sort'] },
    { name: 'Largest size, one group grows', size: 100000, make: 'worst', breaks: 'Going through all keepers for each step, to find the members or to give them a new group.', catches: ['pick-out-and-sort'] },
    { name: 'Largest size, in pairs', size: 100000, make: (r, n) => {
      const half = Math.max(1, n >> 1), steps = []
      for (let wide = 1; wide < half; wide *= 2) for (let i = 0; i + wide < half; i += 2 * wide) steps.push([1, r.int(i, i + wide - 1), r.int(i + wide, Math.min(half, i + 2 * wide) - 1)])
      while (steps.length < n) steps.push([2, r.int(0, half - 1), r.int(1, half)])
      return { honey: r.ints(half, 1, 1000000000), steps }
    }, breaks: 'Sorting for every question, although the group of 50,000 does not change any more.', catches: ['pick-out-and-sort'] },
    { name: 'Largest size, all harvests equal', size: 100000, make: (r, n) => {
      const half = Math.max(1, n >> 1), order = r.shuffle(range(0, half))
      return { honey: Array(half).fill(77), steps: range(0, n).map((i) => (i % 2 === 0 && (i >> 1) + 1 < half ? [1, order[(i >> 1) + 1], order[i >> 1]] : [2, order[r.int(0, half - 1)], r.int(1, Math.max(1, i >> 2))])) }
    }, breaks: 'Always pouring the second group into the first. Here the second one is the large one each time, so nearly all keepers move in every step.', catches: ['pick-out-and-sort'] },
  ],
  random(r, n) {
    const few = n === undefined, all = few ? r.int(1, 6) : Math.max(1, n >> 1), long = few ? r.int(1, 8) : n
    return {
      honey: r.ints(all, 1, few ? r.pick([3, 9]) : 1000000000),
      steps: r.list(long, (i) => (i < long - 1 && r.chance(few ? 0.55 : 0.5) ? [1, r.int(0, all - 1), r.int(0, all - 1)] : [2, r.int(0, all - 1), few ? r.int(1, 4) : r.chance(0.2) ? r.int(1, 10) : r.int(1, all)])),
    }
  },
  worst(n) {
    const all = Math.max(1, n >> 1)
    return { honey: range(0, all).map((i) => i + 1), steps: range(0, n).map((i) => (i % 2 === 0 && (i >> 1) + 1 < all ? [1, 0, (i >> 1) + 1] : [2, 0, 1 + (i >> 2) % all])) }
  },
  approaches: [{ code: { js: `
function askTheGroups(honey, steps) {
  const n = honey.length;
  const order = honey.map((_, i) => i).sort((i, j) => honey[j] - honey[i] || i - j);   //@ begin
  let levels = 1, nodes = 1;                     //@ begin
  while ((n - 1) >> levels) levels++;            //@ begin
  const room = n * (levels + 1) + 1;             //@ begin
  const size = new Int32Array(room), left = new Int32Array(room);   //@ begin
  const right = new Int32Array(room), top = new Int32Array(n);   //@ begin
  order.forEach((i, place) => {
    top[i] = nodes;                              //@ begin
    for (let level = levels - 1; level >= 0; level--) {
      if ((place >> level) & 1) right[nodes] = nodes + 1;   //@ begin
      else left[nodes] = nodes + 1;              //@ begin
      size[nodes++] = 1;                         //@ begin
    }
    size[nodes++] = 1;                           //@ begin
  });
  const above = honey.map((_, i) => i), answers = [];   //@ begin

  function find(i) {
    while (above[i] !== i) {
      above[i] = above[above[i]];
      i = above[i];
    }
    return i;
  }

  function lay(a, b) {
    size[a] += size[b];                          //@ lay
    if (left[b]) left[a] = left[a] ? lay(left[a], left[b]) : left[b];   //@ lay
    if (right[b]) right[a] = right[a] ? lay(right[a], right[b]) : right[b];   //@ lay
    return a;
  }

  function search(node, k) {
    if (k > size[node]) return -1;               //@ none
    let place = 0;
    for (let level = levels - 1; level >= 0; level--) {
      const few = size[left[node]];
      if (k <= few) {
        node = left[node];                       //@ left
      } else {
        k -= few;                                //@ right
        place += 1 << level;                     //@ right
        node = right[node];                      //@ right
      }
    }
    return order[place];                         //@ found
  }

  for (const [kind, a, x] of steps) {
    const mine = find(a);                        //@ find
    if (kind === 2) {
      answers.push(search(top[mine], x));
      continue;
    }
    const other = find(x);                       //@ other
    if (mine !== other) {
      above[other] = mine;                       //@ join
      lay(top[mine], top[other]);                //@ join
    }
  }
  return answers;                                //@ done
}
` } }],
}
