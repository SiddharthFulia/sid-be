// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (i) => (i < 26 ? String.fromCharCode(65 + i) : `${i + 1}`)
const MOST = 1000000, FAR = 1000000000
export default {
  level: 'very hard',
  sections: ['geometry', 'offline-methods'],
  call: {
    name: 'blocksToShops',
    takes: { steps: { type: 'int[][]', label: 'Steps', min: 0, max: MOST, least: 1, upTo: 100000, most: 10 } },
    gives: 'int[]',
    valid({ steps }) {
      if (steps.some((step) => step.length !== 3 || step[0] < 1 || step[0] > 2)) return 'Each step has three numbers, and the first one is 1 for a new shop or 2 for a question.'
    },
  },
  examples: [
    { in: { steps: [[1, 1, 0], [1, 9, 3], [2, 4, 3], [1, 4, 1], [1, 8, 6], [2, 4, 3], [2, 6, 5]] }, out: [5, 2, 3], why: 'At first the shop at 1, 0 is 3 + 3 = 6 blocks away and the one at 9, 3 only 5. Later somebody at the same corner has a shop 2 blocks away.' },
    { in: { steps: [[2, 5, 5], [1, 3, 7], [1, 3, 7], [2, 3, 7], [2, 0, 9]] }, out: [-1, 0, 5], why: 'The first question comes before any shop is open. The second one is asked right at a shop.' },
    { in: { steps: [[1, 0, 2], [1, 3, 9], [1, 7, 4], [1, 8, 8], [2, 4, 6], [2, 1, 6]] }, out: [4, 5], why: 'From 4, 6 it is 4 blocks to the shop at 3, 9. From 1, 6 it is 5 blocks to both shops on the left, at 0, 2 and at 3, 9.' },
  ],
  hidden: [
    { name: 'A question and no shop', in: { steps: [[2, 4, 4]] }, breaks: 'Taking 0 or a huge number for an answer. No shop is open, so it is -1.', catches: ['Says 0 as long as no shop is open'] },
    { name: 'From one end to the other', in: { steps: [[1, 0, 0], [2, 1000000, 1000000], [1, 1000000, 0], [2, 0, 1000000], [2, 1000000, 999999]] }, breaks: 'Beginning with 1,000,000 as the best distance. Here it is twice as far.' },
    { name: 'The straight line deceives', in: { steps: [[1, 3, 3], [1, 0, 5], [2, 0, 0]] }, breaks: 'Choosing the shop that is nearest in a straight line. The one at 3, 3 is, but to walk there takes 6 blocks and not 5.', catches: ['Chooses as the crow flies'] },
    { name: 'Nearly the same way', in: { steps: [[1, 4, 8], [1, 2, 7], [2, 6, 0]] }, breaks: 'Comparing squares of straight lines. 65 is less than 68, but on foot the shop at 2, 7 is 11 blocks away and the other one 10.', catches: ['Chooses as the crow flies'] },
    { name: 'The near one opens last', in: { steps: [[1, 9, 9], [2, 2, 2], [1, 2, 3], [2, 2, 2]] }, breaks: 'Counting a shop that is not open yet. Who knows all steps from the beginning has to keep the later ones shut.', catches: ['Counts shops that open later'] },
    { name: 'Right behind the cut', in: { steps: [[1, 0, 0], [1, 1, 8], [1, 5, 4], [1, 9, 5], [2, 4, 4], [2, 3, 1]] }, breaks: 'Going only into the half in which the question lies. The nearest shop can be just on the other side.', catches: ['Stays on its side of each cut'] },
    { name: 'The next square is nearer', in: { steps: [[1, 0, 0], [1, 5, 4], [1, 9, 9], [1, 0, 9], [2, 4, 4]] }, breaks: 'Stopping at the first square of the map that has a shop. The one at 0, 0 lies in the same square, but 5, 4 is right next door.', catches: ['Stops at the first square that has a shop'] },
    { name: 'A long box', in: { steps: [[1, 8, 5], [1, 7, 2], [1, 6, 4], [2, 3, 6]] }, breaks: 'Judging a part by its middle. Two shops far apart have their middle where neither of them is.', catches: ['Measures to the middle of a box'] },
    { name: 'All on one corner', in: { steps: [[1, 7, 7], [1, 7, 7], [1, 7, 7], [2, 7, 7], [1, 7, 7], [1, 7, 7], [2, 7, 8]] }, breaks: 'Cutting until all coordinates in a part are different. They never are, and the answer 0 is not the same as no answer.' },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Measuring the way to each open shop for each question. That is more than a billion ways here.', catches: ['measure-all: js, python, java', 'Measures to the middle of a box'], near: ['measure-all: cpp'] },
    { name: 'Largest size, all shops first', size: 100000, make: 'worst', breaks: 'Measuring every way. The first question already has 50,000 shops before it, and so has each one after it.', catches: ['measure-all'] },
    { name: 'Largest size, a crowded quarter', size: 100000, make: (r, n) => ({ steps: [[1, MOST, MOST], ...r.list(n - 1, (i) => [i < n >> 1 ? 1 : 2, r.int(0, 3000), r.int(0, 3000)])] }), breaks: 'Dividing the town into squares of equal size. All shops but one lie in the same square.', catches: ['measure-all', 'squares'] },
    { name: 'Largest size, most open at the end', size: 100000, make: (r, n) => ({ steps: [[1, 0, 0], ...r.list(n - 1, (i) => (i < n >> 1 ? [2, r.int(900000, MOST), r.int(900000, MOST)] : [1, r.int(0, MOST), r.int(0, MOST)]))] }), breaks: 'Going through empty squares. While the questions are asked, only the shop at 0, 0 is open, on the other side of the town.', catches: ['squares'] },
    { name: 'Largest size, a diagonal row of shops', size: 100000, make: (r, n) => {
      const s = n >> 1, c = (i) => Math.floor((i * MOST) / s)
      return { steps: [...r.shuffle(range(0, s)).map((i) => [1, c(i), c(i)]), ...r.list(n - s, () => [2, r.int(0, MOST), r.int(0, MOST)])] }
    }, breaks: 'Cutting by x and by y. Then the box around a part of the row has an empty corner that is nearer than any of its shops, and no box can be left out.', catches: ['measure-all', 'squares'] },
    { name: 'Largest size, all equally far', size: 100000, make: (r, n) => {
      const s = Math.floor(n * 0.9), half = MOST / 2
      return { steps: r.list(n, (i) => {
        if (i >= s) return [2, half + r.int(-9, 9), half + r.int(-9, 9)]
        const a = r.int(-half, half)
        return [1, half + a, i % 2 ? Math.abs(a) : MOST - Math.abs(a)]
      }) }
    }, breaks: 'Hoping that one shop is clearly the nearest. All of them stand around the questions, 500,000 blocks away.', catches: ['measure-all: js, python, java', 'squares'], near: ['measure-all: cpp'] },
  ],
  random(r, n) {
    if (n !== undefined && n >= 60) return { steps: range(0, n).map((i) => [i < 2 ? 1 : 1 + (i % 2), r.int(0, MOST), r.int(0, MOST)]) }
    const top = r.pick([3, 9, 9, 30])
    return { steps: range(0, n ?? r.int(1, 10)).map((i) => [r.chance(i < 4 ? 0.8 : 0.4) ? 1 : 2, r.int(0, top), r.int(0, top)]) }
  },
  worst: (n) => ({ steps: range(0, n).map((i) => [i < n >> 1 ? 1 : 2, (i * 618034) % (MOST + 1), (i * 414217) % (MOST + 1)]) }),
  approaches: [{ code: { js: `
const FAR = 1e9;

function blocksToShops(steps) {
  const shops = [];
  for (const [kind, x, y] of steps) if (kind === 1) shops.push([x + y, x - y]);   //@ turn
  const [size, leaf] = cutInHalves(shops);   //@ cut
  const all = (value) => new Int32Array(2 * size).fill(value);
  const lowU = all(FAR), highU = all(-FAR), lowV = all(FAR), highV = all(-FAR);

  const gap = (node, u, v) =>
    Math.max(lowU[node] - u, u - highU[node], lowV[node] - v, v - highV[node]);

  const look = (node, u, v, best) => {
    if (node >= size) return gap(node, u, v);   //@ shop
    let near = 2 * node, other = near + 1;
    let gapNear = gap(near, u, v), gapOther = gap(other, u, v);   //@ look
    if (gapOther < gapNear) {
      [near, other] = [other, near];
      [gapNear, gapOther] = [gapOther, gapNear];
    }
    if (gapNear < best) best = look(near, u, v, best);   //@ nearer
    if (gapOther < best) {                   //@ skip
      best = look(other, u, v, best);        //@ other
    }
    return best;
  };

  const answers = [];
  let opened = 0;
  for (const [kind, x, y] of steps) {
    const u = x + y, v = x - y;
    if (kind === 1) {
      let node = leaf[opened++];             //@ open
      for (; node && gap(node, u, v) > 0; node >>= 1) {
        lowU[node] = Math.min(lowU[node], u);   //@ widen
        highU[node] = Math.max(highU[node], u);   //@ widen
        lowV[node] = Math.min(lowV[node], v);   //@ widen
        highV[node] = Math.max(highV[node], v);   //@ widen
      }
    } else if (opened) {
      answers.push(look(1, u, v, FAR));      //@ ask
    } else {
      answers.push(-1);                      //@ none
    }
  }
  return answers;                            //@ done
}

function cutInHalves(shops) {
  let size = 1;
  while (size < shops.length) size *= 2;
  const order = shops.map((_, shop) => shop);
  for (let width = size, side = 0; width > 1; width /= 2, side = 1 - side) {
    for (let start = 0; start < shops.length; start += width) {
      const part = order.slice(start, start + width);
      part.sort((a, b) => shops[a][side] - shops[b][side]);
      part.forEach((shop, i) => { order[start + i] = shop; });
    }
  }
  const leaf = [];
  order.forEach((shop, place) => { leaf[shop] = size + place; });
  return [size, leaf];
}
` } }],
}
