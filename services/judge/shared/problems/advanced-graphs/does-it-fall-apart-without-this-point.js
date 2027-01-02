// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
function fallingLine(n) {
  const at = upTo(n).map((i) => (i ? n - i : 0))
  return { platforms: n, bridges: upTo(n - 1).map((i) => [at[n - 2 - i], at[n - 1 - i]]), closed: at[n >> 1] }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'groupsWithout',
    takes: {
      platforms: { type: 'int', label: 'Platforms', min: 1, max: 100000, most: 8 },
      bridges: { type: 'int[][]', label: 'Bridges', min: 0, max: 99999, least: 0, upTo: 200000, most: 10 },
      closed: { type: 'int', label: 'The closed one', min: 0, max: 99999 },
    },
    gives: 'int',
    valid({ platforms, bridges, closed }) {
      if (closed >= platforms) return `There is no platform ${closed}. The last one is ${platforms - 1}.`
      if (bridges.some((b) => b.length !== 2)) return 'Each bridge needs two platforms, such as [0, 3].'
      for (const [a, b] of bridges) {
        if (a >= platforms || b >= platforms) return `There is no platform ${Math.max(a, b)}. The last one is ${platforms - 1}.`
        if (a === b) return 'A bridge has to join two different platforms.'
      }
    },
  },
  examples: [
    { in: { platforms: 7, bridges: [[3, 0], [2, 4], [0, 5], [5, 3], [1, 3], [4, 1], [3, 6]], closed: 3 }, out: 3, why: 'The groups are 0 and 5, then 1, 2 and 4, and 6 by itself. Platform 3 has four bridges, but 0 and 5 still hang together without it.' },
    { in: { platforms: 5, bridges: [[2, 0], [0, 4], [4, 1], [1, 3], [3, 2]], closed: 4 }, out: 1, why: 'The bridges make a ring. Without 4 it becomes a line from 0 over 2 and 3 to 1, and nobody is cut off.' },
    { in: { platforms: 6, bridges: [[1, 5], [5, 3], [0, 2]], closed: 5 }, out: 4, why: '1 and 3 are now alone. 0 and 2 never had a way to the owl, and no bridge leads to 4. They count all the same.' },
  ],
  hidden: [
    { name: 'Only the owl', in: { platforms: 1, bridges: [], closed: 0 }, breaks: 'Answering at least 1. There is no open platform at all, so there is no group either.', catches: ['Does not enter it, but begins there'] },
    { name: 'Two platforms', in: { platforms: 2, bridges: [[1, 0]], closed: 1 }, breaks: 'Counting the closed platform as a group of its own. Only platform 0 is left.', catches: ['Does not enter it, but begins there'] },
    { name: 'The owl has number 0', in: { platforms: 6, bridges: [[0, 4], [2, 0], [4, 1], [0, 3], [5, 3]], closed: 0 }, breaks: 'Beginning the walk at platform 0 without a look. It is the closed one, and from it you get everywhere.', catches: ['Does not enter it, but begins there', 'Climbs over the closed platform'] },
    { name: 'Two ways round', in: { platforms: 6, bridges: [[1, 2], [2, 5], [5, 0], [0, 4], [4, 1], [3, 1], [3, 0]], closed: 1 }, breaks: 'Counting the bridges of the closed platform. It has three, but the others all hang together without it.', catches: ['Counts its bridges as groups'] },
    { name: 'Three bridges side by side', in: { platforms: 4, bridges: [[2, 1], [1, 2], [0, 3], [2, 1]], closed: 2 }, breaks: 'Counting bridges and not groups. All three bridges of the owl lead to the same platform.', catches: ['Counts its bridges as groups', 'Counts only groups next to the closed one'] },
    { name: 'In pieces before', in: { platforms: 8, bridges: [[6, 2], [2, 7], [0, 1], [1, 4], [5, 3]], closed: 2 }, breaks: 'Beginning only at the neighbours of the closed platform. Two of the four groups never had a way to it.', catches: ['Counts only groups next to the closed one'] },
    { name: 'The middle of a star', in: { platforms: 5, bridges: [[0, 2], [2, 1], [3, 2], [2, 4]], closed: 2 }, breaks: 'Counting only platforms that stand in an open bridge. None is left here, and yet there are four groups.', catches: ['Forgets platforms without a bridge', 'Climbs over the closed platform'] },
    { name: 'Two bridges that meet', in: { platforms: 4, bridges: [[0, 2], [1, 2], [3, 1]], closed: 3 }, breaks: 'Writing a bridge down at one of its ends only. From 0 you get to 2, but then you find no bridge on to 1.', catches: ['Uses a bridge in one direction only'] },
    { name: 'The owl sits alone', in: { platforms: 5, bridges: [[4, 0], [1, 3]], closed: 2 }, breaks: 'Code that takes a bridge at the closed platform for granted. It has none, and the others are in two groups as before.', catches: ['Counts its bridges as groups', 'Counts only groups next to the closed one'] },
    { name: 'The 0 has far to go', in: { platforms: 6, bridges: [[1, 2], [2, 3], [3, 4], [4, 0], [5, 0]], closed: 5 }, breaks: 'Letting smaller numbers spread for a fixed number of rounds. The 0 gets one platform further in each, and until it has passed them all there seem to be two groups.', catches: ['Goes over the bridges only once'] },
    { name: 'Largest size, one long line', size: 100000, make: (r, n) => fallingLine(n), want: () => 2, breaks: 'Going over all bridges until nothing changes any more. In this order the 0 gets only one platform further in each round.', catches: ['let-numbers-spread', 'Climbs over the closed platform', 'Goes over the bridges only once'] },
    { name: 'Largest size, one large star', size: 100000, make: (r, n) => ({ platforms: n, bridges: r.shuffle(upTo(n - 1).map((i) => [i + 1, 0])), closed: 0 }), want: ({ platforms }) => platforms - 1, breaks: 'Forgetting platforms without an open bridge. The closed one held all others together, and now each of them is alone.', catches: ['Forgets platforms without a bridge', 'Climbs over the closed platform'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ platforms: n, bridges: r.list(2 * n, () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] }), closed: r.int(0, n - 1) }), breaks: 'Beginning only at the neighbours of the closed platform. Hundreds of others have no bridge at all.', catches: ['Counts only groups next to the closed one', 'Forgets platforms without a bridge'] },
  ],
  random(r, n) {
    const platforms = n ?? r.int(1, 7), count = platforms > 1 ? r.int(0, n ? 2 * n : 8) : 0
    return { platforms, bridges: r.list(count, () => { const a = r.int(0, platforms - 1); return [a, (a + r.int(1, platforms - 1)) % platforms] }), closed: r.int(0, platforms - 1) }
  },
  worst: fallingLine,
  approaches: [{ code: { js: `
function groupsWithout(platforms, bridges, closed) {
  const near = Array.from({ length: platforms }, () => []);
  for (const [a, b] of bridges) {
    near[a].push(b);
    near[b].push(a);
  }
  const seen = Array(platforms).fill(false);
  seen[closed] = true;                            //@ close
  let groups = 0;
  for (let start = 0; start < platforms; start++) {
    if (seen[start]) continue;
    groups++;                                     //@ begin
    seen[start] = true;
    const todo = [start];                         //@ begin
    while (todo.length > 0) {
      const x = todo.pop();                       //@ visit
      for (const y of near[x]) {
        if (!seen[y]) {
          seen[y] = true;                         //@ mark
          todo.push(y);                           //@ mark
        }
      }
    }
  }
  return groups;                                  //@ end
}
` } }],
}
