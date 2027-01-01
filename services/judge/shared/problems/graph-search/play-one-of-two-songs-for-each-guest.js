// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'medium',
  sections: ['hashing', 'greedy'],
  call: {
    name: 'mostSongs',
    takes: { wishes: { type: 'int[][]', label: 'Wishes (two songs each)', min: 1, max: 400000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
    valid: ({ wishes }) => (wishes.some((c) => c.length !== 2) ? 'Each guest needs two songs, such as [5, 2].' : undefined),
  },
  examples: [
    { in: { wishes: [[5, 2], [8, 2], [6, 1], [5, 8], [8, 5], [6, 9]] }, out: 5, why: 'The first, the second and the fourth guest get the songs 2, 8 and 5. The fifth one has nothing new to add. The third and the last one name 1, 6 and 9, but for two guests only two of them are played. That makes 5 of the 6 songs.' },
    { in: { wishes: [[4, 4], [4, 7]] }, out: 2, why: 'For the first guest it can only be song 4. So the second one is free to get the 7.' },
    { in: { wishes: [[3, 12], [12, 3], [3, 12]] }, out: 2, why: 'Three guests, but together they name only two different songs.' },
  ],
  hidden: [
    { name: 'A single guest', in: { wishes: [[9, 1]] }, breaks: 'Counting the songs that are named instead of those that are played. Two are named, but for one guest you play only one.' },
    { name: 'The same song named twice', in: { wishes: [[5, 5]] }, breaks: 'Leaving out guests who name one song twice, or taking one less for every group. For this guest you play the 5, there is no choice.', catches: ['Skips guests who name one song twice', 'Takes one less in every group'] },
    { name: 'Two guests, the same wishes', in: { wishes: [[3, 7], [3, 7]] }, breaks: 'Throwing out doubles first. Two guests with the same wishes can get both songs, one alone cannot.', catches: ['Throws out wishes that are alike', 'Takes one less in every group'] },
    { name: 'The third guest meets two', in: { wishes: [[2, 1], [3, 1], [2, 3]] }, breaks: 'Choosing once and for all. The first two guests get 2 and 3, and the third one finds both of them played, although the 1 is still unheard.', catches: ['Takes the first song that is not heard yet'] },
    { name: 'Many guests here, few there', in: { wishes: [[1, 2], [2, 1], [1, 2], [6, 7]] }, breaks: 'Comparing all songs with all guests at once. One guest too many for 1 and 2 cannot help the 6 and the 7.', catches: ['Counts all songs, at most as many as guests'] },
    { name: 'Two full groups meet', in: { wishes: [[1, 1], [2, 2], [1, 2]] }, breaks: 'Believing that a guest between two groups always brings a new song. Both songs are heard before this one comes.', catches: ['Counts every guest who joins two groups'] },
    { name: 'A full group meets an open one', in: { wishes: [[4, 4], [4, 6], [6, 8], [9, 8], [4, 9], [6, 9]] }, breaks: 'Forgetting after a join that a group is full. The second, third and fourth guest bring 6, 8 and 9, so the last two add nothing.', catches: ['Counts every guest who joins two groups'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Comparing all songs with all guests. Some groups have a guest too many, and others have to leave a song out.', catches: ['Counts all songs, at most as many as guests', 'Takes the first song that is not heard yet'] },
    { name: 'Largest size, one long row', size: 200000, make: (r, n) => ({ wishes: range(0, Math.ceil(n / 20)).flatMap((b) => r.shuffle(range(20 * b + 1, Math.min(n, 20 * b + 20) + 1))).map((x) => (r.chance(0.5) ? [x, x + 1] : [x + 1, x])) }), want: ({ wishes }) => wishes.length, breaks: 'Walking through a group by recursion. All 200,001 songs hang on one thread, and the stack is not that deep.', catches: ['Takes the first song that is not heard yet'] },
    { name: 'Largest size, a full ring, then more', size: 200000, make: 'worst', want: ({ wishes }) => wishes.length >> 1, breaks: 'Asking guests to switch until a song is free. 100,000 guests too many go round the whole ring of 100,000 songs, all for nothing.', catches: ['ask-for-the-other-song'] },
    { name: 'Largest size, all wishes alike', size: 200000, make: (r, n) => ({ wishes: Array.from({ length: n }, () => [400000, 1]) }), want: () => 2, breaks: 'One less for every group, or throwing out doubles. There are two songs and far more than two guests, so both can be heard.', catches: ['Takes one less in every group', 'Throws out wishes that are alike'] },
  ],
  random(r, n = r.int(1, 8)) {
    const most = n > 8 ? Math.min(400000, 2 * n) : r.int(2, 9)
    return { wishes: r.list(n, () => [r.int(1, most), r.int(1, most)]) }
  },
  worst(n) {
    const ring = Math.max(1, n >> 1)
    return { wishes: range(0, n).map((i) => (i < ring ? [i + 1, ((i + 1) % ring) + 1] : [1, Math.min(2, ring)])) }
  },
  approaches: [{ code: { js: `
function mostSongs(wishes) {
  const most = wishes.reduce((m, [a, b]) => Math.max(m, a, b), 0);
  const parent = Array.from({ length: most + 1 }, (_, x) => x);    //@ begin
  const size = Array(most + 1).fill(1);                            //@ begin
  const spare = Array(most + 1).fill(1);                           //@ begin

  function top(x) {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }

  let heard = 0;
  for (const [a, b] of wishes) {
    let p = top(a), q = top(b);              //@ look
    if (p !== q) {
      if (size[p] < size[q]) [p, q] = [q, p];
      parent[q] = p;                         //@ join
      size[p] += size[q];                    //@ join
      spare[p] += spare[q];                  //@ join
    }
    if (spare[p] > 0) {
      spare[p]--;                            //@ play
      heard++;                               //@ play
    }
  }
  return heard;                              //@ end
}
` } }],
}
