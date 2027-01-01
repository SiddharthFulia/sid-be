// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['greedy'],
  call: {
    name: 'leastLoss',
    takes: {
      blocks: { type: 'int[][]', label: 'Blocks [place, loss per second]', min: 0, max: 1000000, least: 1, upTo: 800, most: 6, width: 2 },
      start: { type: 'int', label: 'Where you stand', min: 0, max: 1000000, most: 1000000 },
    },
    gives: 'long',
    valid({ blocks }) {
      if (blocks.some((b) => b.length !== 2)) return 'Each block needs two numbers: its place and its loss.'
      if (blocks.some((b) => b[1] < 1 || b[1] > 1000)) return 'A block loses 1 to 1,000 grams each second.'
      if (new Set(blocks.map((b) => b[0])).size < blocks.length) return 'No two blocks lie at the same place.'
    },
  },
  examples: [
    { in: { blocks: [[9, 4], [1, 5], [8, 3], [6, 7], [11, 2]], start: 7 }, out: 124, why: 'One step left to the 6, then right up to the 11, and last to the 1. On these walks 21, 28, 11, 14 and 50 grams are lost.' },
    { in: { blocks: [[3, 2], [10, 1]], start: 0 }, out: 16, why: 'Both lie on the same side. 3 seconds cost 3 grams each, and the 7 seconds after that cost 1 gram each.' },
    { in: { blocks: [[4, 6], [5, 1], [2, 3]], start: 4 }, out: 11, why: 'You stand at the strongest block and have it at once. Then 2 metres to the left cost 8 grams, and 3 to the right cost 3.' },
  ],
  hidden: [
    { name: 'You stand on the only one', in: { blocks: [[5, 9]], start: 5 }, breaks: 'Counting at least one second for every block. This one is in the bag at once, so nothing is lost.' },
    { name: 'One at your feet', in: { blocks: [[5, 9], [7, 2], [2, 1]], start: 5 }, breaks: 'Looking only at blocks to the left and to the right of you. The one at your place belongs to neither, and it would go on losing 9 grams each second.' },
    { name: 'All of them on one side', in: { blocks: [[20, 3], [12, 1], [15, 2]], start: 8 }, breaks: 'Beginning at the nearest block as if you were there already. The 4 metres to it cost 24 grams.', catches: ['Begins at the nearest block'] },
    { name: 'Turning round twice', in: { blocks: [[6, 9], [1, 1], [9, 4]], start: 7 }, breaks: 'Going to one end first and then to the other. The 6 is worth a step to the left, but the 1 behind it can wait.', catches: ['Goes to one end, then to the other'] },
    { name: 'The strongest one can wait', in: { blocks: [[8, 3], [5, 4]], start: 7 }, breaks: 'Running to the block that loses most. The other one is only one step away, and then there is peace on that side.', catches: ['Always goes to the one that loses most'] },
    { name: 'The nearest one can wait', in: { blocks: [[6, 1], [0, 9]], start: 5 }, breaks: 'Taking the nearest block first. That step to the right is paid twice by the strong one on the left.', catches: ['Always goes to the nearest one'] },
    { name: 'The same on both sides', in: { blocks: [[2, 4], [8, 4]], start: 5 }, breaks: 'Leaving out the block you walk to, or counting only the way from the start. Both lose on the first walk, and one of them on a second walk that is twice as long.', catches: ['Forgets the block it walks to', 'Counts each block by its distance from the start'] },
    { name: 'Largest size, by chance', size: 800, make: 'random', breaks: 'Trying left and right again after each block. And the sum is far beyond 32 bits.', catches: ['every-order', 'Adds up in 32 bits'] },
    { name: 'Largest size, strong ones near you', size: 800, make: (r, n) => ({ blocks: r.shuffle(upTo(n)).map((i) => { const far = (i >> 1) + 1; return [500000 + (i % 2 ? 1 : -1) * (far * far * 2 - r.int(0, 1)), Math.max(1, Math.floor(1000 / far))] }), start: 500000 }), breaks: 'A plan that turns round only once. Here the strong ones lie close around you on both sides, and it pays to turn again and again.', catches: ['every-order', 'Goes to one end, then to the other'] },
    { name: 'Largest size, two heaps', size: 800, make: (r, n) => ({ blocks: r.shuffle(upTo(n)).map((i) => [i % 2 ? i >> 1 : 1000000 - (i >> 1), 1000]), start: 500000 }), breaks: 'Sums in 32 bits. 800,000 grams a second melt away for half a million seconds before the first block is fetched.', catches: ['every-order', 'Adds up in 32 bits'] },
    { name: 'Largest size, you at the right end', size: 800, make: (r, n) => ({ blocks: r.shuffle(upTo(n)).map((i) => [i * Math.floor(1000000 / n), r.int(1, 1000)]), start: 1000000 }), want: ({ blocks, start }) => blocks.reduce((sum, [p, loss]) => sum + (start - p) * loss, 0), breaks: 'Expecting a block on both sides. Here the right side is empty, and there is only one order.', catches: ['Adds up in 32 bits'] },
  ],
  random(r, n) {
    const most = n ? 1000000 : 15, places = new Set()
    for (const want = n || r.int(1, 6); places.size < want;) places.add(r.int(0, most))
    return { blocks: [...places].map((p) => [p, r.int(1, n ? 1000 : 9)]), start: r.int(n ? 300000 : 0, n ? 700000 : most) }
  },
  worst: (n) => ({ blocks: upTo(n).map((i) => [3 * i + (i % 2), 1 + (i % 7)]), start: 3 * (n >> 1) + 2 }),
  approaches: [{ code: { js: `
function leastLoss(blocks, start) {
  const far = (block) => Math.abs(block[0] - start);
  const near = blocks.slice().sort((a, b) => far(a) - far(b));
  const left = [[start, 0], ...near.filter((b) => b[0] <= start)];
  const right = [[start, 0], ...near.filter((b) => b[0] > start)];
  let rest = blocks.reduce((sum, b) => sum + b[1], 0);
  const atLeft = [0, ...new Array(right.length - 1).fill(Infinity)];
  const atRight = atLeft.slice();                            //@ begin
  for (let i = 0; i < left.length; i++) {
    const here = left[i][0];
    if (i > 0) {
      let rate = rest;
      const step = left[i - 1][0] - here;
      for (let j = 0; j < right.length; j++) {
        rate -= right[j][1];
        const stay = atLeft[j] + step * rate;
        const cross = atRight[j] + (right[j][0] - here) * rate;
        atLeft[j] = Math.min(stay, cross);                   //@ left
      }
      rest -= left[i][1];
      atRight[0] = Infinity;
    }
    let rate = rest;
    for (let j = 1; j < right.length; j++) {
      rate -= right[j - 1][1];
      const stay = atRight[j - 1] + (right[j][0] - right[j - 1][0]) * rate;
      const cross = atLeft[j - 1] + (right[j][0] - here) * rate;
      atRight[j] = Math.min(stay, cross);                    //@ right
    }
  }
  return Math.min(atLeft[right.length - 1], atRight[right.length - 1]);   //@ end
}
` } }],
}
