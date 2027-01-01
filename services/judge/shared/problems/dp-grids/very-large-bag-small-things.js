// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['greedy'],
  call: {
    name: 'mostPoints',
    takes: {
      things: { type: 'int[][]', label: 'Kinds [grams, points]', min: 1, max: 100000, least: 1, upTo: 100000, most: 5, width: 2 },
      limit: { type: 'long', label: 'Grams the bag carries', min: 0, max: 10000000000, most: 60 },
    },
    gives: 'long',
    valid: ({ things }) => (things.every((t) => t.length === 2 && t[0] <= 100) ? undefined : 'Each kind needs two numbers: 1 to 100 grams, and its points.'),
  },
  examples: [
    { in: { things: [[4, 41], [5, 52], [3, 29]], limit: 36 }, out: 372, why: 'Four pieces of 4 grams and four of 5 grams: 164 + 208. Seven pieces of 5 grams would leave one gram empty, and that gives only 364.' },
    { in: { things: [[4, 9], [6, 15]], limit: 9 }, out: 18, why: 'Two small pieces are worth more than one large one. One gram stays empty.' },
    { in: { things: [[1, 3], [2, 10], [1, 8]], limit: 25 }, out: 200, why: 'Two kinds weigh 1 gram, and the one for 8 points is also better than 10 points for 2 grams. 25 pieces of it fit.' },
  ],
  hidden: [
    { name: 'No room at all', in: { things: [[2, 5], [1, 1]], limit: 0 }, breaks: 'Filling in sand without looking at the limit. Nothing fits, so the answer is 0.' },
    { name: 'Too heavy to lift', in: { things: [[5, 9], [7, 20]], limit: 4 }, breaks: 'A table that has no entry for rooms in which nothing fits. The bag stays empty here.' },
    { name: 'One gram too many', in: { things: [[4, 20], [3, 14]], limit: 9 }, breaks: 'Filling with the best kind as far as it goes. Two pieces leave a useless gram, three pieces of the other kind leave none.', catches: ['Fills as far as it goes, then packs the rest', 'Always takes the best kind that still fits'] },
    { name: 'Six that stand in for five', in: { things: [[7, 70], [6, 59]], limit: 43 }, breaks: 'Leaving free only as much room as two or three pieces need. Here six pieces of 6 grams are worth it, which is 36 grams.', catches: ['Keeps a stretch for two heavy things only'] },
    { name: 'Four heavier ones fill the bag', in: { things: [[5, 50], [6, 59]], limit: 24 }, breaks: 'Keeping the last stretch one piece too short. Four pieces of 6 grams fill the bag, and a single piece of 5 grams in it already spoils that.', catches: ['Keeps a stretch for two heavy things only'] },
    { name: 'Heavy and dear', in: { things: [[5, 20], [2, 9]], limit: 36 }, breaks: 'Filling with the kind that has the most points for a piece. Five light pieces weigh as much as two heavy ones and bring 45, not 40.', catches: ['Fills with the kind that has the most points'] },
    { name: 'A close race', in: { things: [[2, 9], [3, 14]], limit: 21 }, breaks: 'Comparing points per gram as whole numbers. 9 / 2 and 14 / 3 both become 4, but 14 / 3 is more.', catches: ['Compares points per gram without the fraction'] },
    { name: 'What fits is not what is best', in: { things: [[6, 28], [2, 9], [3, 13]], limit: 15 }, breaks: 'Going through the kinds from the best to the worst. After two pieces of 6 grams the kind that comes next leaves one gram empty, the last kind fills it up.', catches: ['Always takes the best kind that still fits'] },
    { name: 'Three kinds at once', in: { things: [[5, 21], [3, 14], [2, 8]], limit: 40 }, breaks: 'Rounding points per gram down. All three kinds become 4, and the first one in the row would be the sand.', catches: ['Compares points per gram without the fraction', 'Fills with the kind that has the most points'] },
    { name: 'Nothing for the last gram', in: { things: [[2, 7]], limit: 31 }, breaks: 'Asking for a bag that is exactly full. With pieces of 2 grams one gram always stays empty.', catches: ['Wants a full bag'] },
    { name: 'Largest bag, 99 that stand in for 98', size: 10000000000, make: (r, n) => ({ things: [[100, 100000], [99, 98999]], limit: n < 20000 ? n : n - 99 }), breaks: 'Any shorter stretch than the proof gives. Only 99 pieces of 99 grams together use the last gram, and that is worth 901 points.', catches: ['gram-by-gram', 'Keeps a stretch for two heavy things only', 'Fills as far as it goes, then packs the rest'] },
    { name: 'Largest bag, dearest grams', size: 10000000000, make: (r, n) => ({ things: [[1, 100000], [100, 99999]], limit: n }), want: ({ limit }) => limit * 100000, breaks: 'Sums in 32 bits, or walking through every gram of the room. The answer has 16 digits.', catches: ['gram-by-gram'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going through all 100,000 kinds for each room in the table. Only the best one of each weight counts, and that leaves 100.', catches: ['gram-by-gram'] },
    { name: 'Largest size, one weight', size: 100000, make: (r, n) => ({ things: r.list(n, () => [97, r.int(1, 100000)]), limit: 9999999999 }), want: ({ things, limit }) => Math.floor(limit / 97) * Math.max(...things.map((t) => t[1])), breaks: 'Taking the first kind of a weight, or the last one. All 100,000 weigh 97 grams here, and one of them is the best.', catches: ['gram-by-gram'] },
  ],
  random(r, n) {
    if (n) return { things: r.list(n, () => { const g = r.int(1, 100); return [g, g * 900 + r.int(1, 9000)] }), limit: r.int(9000000000, 10000000000) }
    return { things: r.list(r.int(1, 5), () => { const g = r.int(1, 7); return [g, g * 5 + r.int(0, 4)] }), limit: r.int(0, 60) }
  },
  approaches: [{ code: { js: `
function mostPoints(things, limit) {
  const price = new Array(101).fill(0);
  for (const [g, points] of things) price[g] = Math.max(price[g], points);
  const kinds = [];
  for (let g = 1; g <= 100; g++) if (price[g] > 0) kinds.push(g);
  let w = kinds[0];
  for (const g of kinds) {
    if (price[g] * w > price[w] * g) w = g;                  //@ sand
  }
  const stretch = w * kinds[kinds.length - 1];               //@ stretch
  const count = Math.max(0, Math.floor((limit - stretch) / w));
  const rest = limit - count * w;                            //@ fill
  const most = new Array(rest + 1).fill(0);                  //@ begin
  for (let room = 1; room <= rest; room++) {
    let best = most[room - 1];                               //@ skip
    for (const g of kinds) {
      if (g > room) break;
      best = Math.max(best, most[room - g] + price[g]);      //@ look
    }
    most[room] = best;
  }
  return count * price[w] + most[rest];                      //@ end
}
` } }],
}
