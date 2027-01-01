// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const pairsOf = (xs) => xs.flatMap((a, i) => xs.slice(i + 1).map((b) => [a, b]))
const whoKnows = (n, friends) => { const knows = upTo(n).map(() => Array(n).fill(false)); for (const [a, b] of friends) knows[a][b] = knows[b][a] = true; return knows }
export default {
  level: 'hard',
  sections: ['backtracking'],
  call: {
    name: 'largestGroup',
    takes: {
      n: { type: 'int', label: 'People', min: 1, max: 30, most: 7 },
      friends: { type: 'int[][]', label: 'Pairs of friends', min: 0, max: 29, least: 0, upTo: 435, most: 14 },
    },
    gives: 'int[]',
    valid({ n, friends }) {
      if (friends.some((pair) => pair.length !== 2)) return 'Each entry needs two people, such as [0, 3].'
      const far = friends.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no person ${far}. With ${n} ${n === 1 ? 'person' : 'people'} the last one is ${n - 1}.`
      if (friends.some(([a, b]) => a === b)) return 'A pair needs two different people.'
      if (new Set(friends.map(([a, b]) => Math.min(a, b) * n + Math.max(a, b))).size < friends.length) return 'Name each pair only once.'
    },
  },
  same: (got, want, { n, friends }) => {
    if (!Array.isArray(got) || got.length !== want.length || new Set(got).size < got.length) return false
    const knows = whoKnows(n, friends)
    return got.every((x) => Number.isInteger(x) && x >= 0 && x < n) && pairsOf(got).every(([a, b]) => knows[a][b])
  },
  examples: [
    { in: { n: 6, friends: [[0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [2, 4]] }, out: [1, 2, 4], why: '1, 2 and 4 are all friends with each other. Nobody else is friends with all three, and there is no other group of three.' },
    { in: { n: 4, friends: [[3, 0], [1, 2], [0, 2], [3, 1], [0, 1], [2, 3]] }, out: [0, 1, 2, 3], why: 'Here everybody is friends with everybody, so all four come.' },
    { in: { n: 3, friends: [] }, out: [0], why: 'No two are friends. So only one person can come, no matter who.' },
  ],
  hidden: [
    { name: 'One person', in: { n: 1, friends: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'A ring of five', in: { n: 5, friends: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] }, breaks: 'Code that asks only whether the new one knows the one before.', catches: ['Asks only whether the new one knows the one before'] },
    { name: 'The one with most friends stays at home', in: { n: 7, friends: [[0, 1], [0, 2], [0, 3], [0, 4], [4, 5], [5, 6], [4, 6]] }, breaks: 'Code that begins with the one who has the most friends and adds who fits.', catches: ['Begins with the one who has the most friends and adds who fits', 'Compares only the rest with the best, without the group'] },
    { name: 'Three pairs who are not friends', in: { n: 6, friends: [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [2, 5], [3, 4], [3, 5]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Everybody has a wrong first friend', in: { n: 6, friends: [[0, 5], [1, 4], [2, 3], [2, 4], [2, 5], [4, 5]] }, breaks: 'Code that tries everybody as the first one, then adds in the order of the list.', catches: ['Tries everybody as the first one, then adds in the order of the list', 'Asks only whether the new one knows the one before', 'Compares only the rest with the best, without the group'] },
    { name: 'A wrong first friend for 3, 4 and 6', in: { n: 7, friends: [[0, 3], [1, 4], [2, 6], [3, 4], [3, 6], [4, 6]] }, breaks: 'Code that compares only the rest with the best, without the group.', catches: ['Tries everybody as the first one, then adds in the order of the list', 'Asks only whether the new one knows the one before', 'Compares only the rest with the best, without the group'] },
    { name: 'Four at the front', in: { n: 6, friends: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3], [3, 4], [4, 5]] }, breaks: 'Code that asks only whether the new one knows the one before.', catches: ['Asks only whether the new one knows the one before', 'Compares only the rest with the best, without the group'] },
    { name: 'Four at the back', in: { n: 7, friends: [[3, 4], [6, 3], [3, 5], [5, 4], [4, 6], [5, 6], [0, 1], [1, 3], [2, 6]] }, breaks: 'Code that compares only the rest with the best, without the group.', catches: ['Asks only whether the new one knows the one before', 'Compares only the rest with the best, without the group'] },
    { name: 'All but one pair', in: { n: 5, friends: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [2, 3], [2, 4], [3, 4]] }, breaks: 'Code that asks only whether the new one knows the one before.', catches: ['Asks only whether the new one knows the one before', 'Compares only the rest with the best, without the group'] },
    { name: 'Two groups that share a person', in: { n: 7, friends: [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [2, 5], [3, 4], [3, 5], [4, 5], [5, 6]] }, breaks: 'Code that compares only the rest with the best, without the group.', catches: ['Asks only whether the new one knows the one before', 'Compares only the rest with the best, without the group'] },
    { name: 'A wrong first friend for each of four', in: { n: 8, friends: [[0, 4], [1, 5], [2, 6], [3, 7], [4, 5], [4, 6], [4, 7], [5, 6], [5, 7], [6, 7]] }, breaks: 'Code that tries everybody as the first one, then adds in the order of the list.', catches: ['Tries everybody as the first one, then adds in the order of the list', 'Asks only whether the new one knows the one before', 'Compares only the rest with the best, without the group'] },
    { name: 'Random, size 30', size: 30, make: 'random', breaks: 'Ways that are right but too slow. “Check every choice of people” runs out of time here in JavaScript, Python and C++.', catches: ['check-every-choice: js, python, cpp', 'Compares only the rest with the best, without the group'], near: ['check-every-choice: java'] },
    { name: 'Hardest, size 30', size: 30, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Check every choice of people” runs out of time here.', catches: ['check-every-choice', 'Compares only the rest with the best, without the group'] },
  ],
  random(r, n) {
    // At 30 people all are friends, so that the longest possible list is tested as well
    if (n === 30) return { n, friends: r.shuffle(pairsOf(upTo(n))) }
    const size = n || r.int(3, 7), chance = n ? 0.6 : r.pick([0.4, 0.6, 0.8]), group = r.shuffle(upTo(size)).slice(0, n ? 8 : 2)
    const friends = pairsOf(upTo(size)).filter(([a, b]) => r.chance(chance) || (group.includes(a) && group.includes(b))).map(([a, b]) => (r.chance(0.5) ? [a, b] : [b, a]))
    return { n: size, friends: n ? r.shuffle(friends) : r.shuffle(friends).slice(0, 14) }
  },
  worst: (n) => ({ n, friends: pairsOf(upTo(n)).filter(([a, b]) => Math.floor(a / 3) !== Math.floor(b / 3)) }),
  approaches: [{ code: { js: `
function largestGroup(n, friends) {
  const knows = Array(n).fill(0);
  for (const [a, b] of friends) {
    knows[a] |= 1 << b;
    knows[b] |= 1 << a;
  }
  const size = (choice) => {
    let count = 0;
    for (; choice; choice &= choice - 1) count++;
    return count;
  };
  const h = n >> 1;
  const table = Array(1 << h).fill(0);         //@ begin
  for (let s = 1; s < 1 << h; s++) {
    let x = 0;
    while (!((s >> x) & 1)) x++;
    const without = table[s ^ (1 << x)], withX = table[s & knows[x]] | (1 << x);   //@ table
    table[s] = size(withX) > size(without) ? withX : without;   //@ table
  }
  let best = 0;
  for (let right = 0; right < 1 << (n - h); right++) {
    const t = right << h;
    let common = (1 << h) - 1, fits = true;
    for (let x = h; x < n; x++) {
      if (!((t >> x) & 1)) continue;
      common &= knows[x];
      if ((t & ~knows[x]) !== 1 << x) fits = false;   //@ skip
    }
    if (fits && size(t | table[common]) > size(best)) {   //@ look
      best = t | table[common];                //@ keep
    }
  }
  return [...knows.keys()].filter((x) => (best >> x) & 1);   //@ end
}
` } }],
}
