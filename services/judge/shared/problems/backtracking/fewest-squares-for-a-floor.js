// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['dp-grids', 'matrices'],
  call: {
    name: 'fewestTiles',
    takes: {
      width: { type: 'int', label: 'Width of the floor', min: 1, max: 22, most: 8 },
      height: { type: 'int', label: 'Length of the floor', min: 1, max: 22, most: 8 },
    },
    gives: 'int',
  },
  examples: [
    { in: { width: 3, height: 4 }, out: 4, why: 'One tile of side 3 and three of side 1. Three tiles of side 2 would have the right area, but they do not fit.' },
    { in: { width: 5, height: 6 }, out: 5, why: 'Two tiles of side 3 and three of side 2. Beginning with a tile of side 5 leads to six tiles.' },
    { in: { width: 6, height: 3 }, out: 2, why: 'Two tiles of side 3 lie next to each other.' },
  ],
  hidden: [
    { name: 'The smallest floor', in: { width: 1, height: 1 }, breaks: 'Looking for a way to divide the floor. It is a square already, so one tile is enough.' },
    { name: 'A narrow corridor', in: { width: 1, height: 7 }, breaks: 'Trying sides that are wider than the floor. Only tiles of side 1 fit, seven of them.' },
    { name: 'A square room', in: { width: 5, height: 5 }, breaks: 'Beginning with two parts in any case. One tile of side 5 covers the whole floor.' },
    { name: 'Wider than long', in: { width: 6, height: 5 }, breaks: 'Laying the largest tile first. After side 5 a strip of width 1 is left, and it takes five more.', catches: ['Always lays the largest tile', 'Looks only at the area'] },
    { name: 'The area of two squares', in: { width: 4, height: 5 }, breaks: 'Counting with areas: 20 is 16 and 4, but after a tile of side 4 no tile of side 2 fits any more.', catches: ['Looks only at the area', 'Lays a tile over its neighbour', 'Uses tiles of one size only'] },
    { name: 'Two sizes', in: { width: 6, height: 4 }, breaks: 'Looking for one size that divides both sides. One tile of side 4 and two of side 2 are better than six equal ones.', catches: ['Uses tiles of one size only'] },
    { name: 'A long strip', in: { width: 7, height: 3 }, breaks: 'Letting a tile reach over the next one. The valley ends where the neighbour is higher.', catches: ['Lays a tile over its neighbour'] },
    { name: 'No straight cut', make: () => ({ width: 16, height: 17 }), want: () => 8, breaks: 'Cutting the floor in two from edge to edge. That takes 9 tiles, and here 8 are enough.', catches: ['every-covering', 'Divides only by straight cuts', 'Always lays the largest tile'] },
    { name: 'No straight cut, larger', make: () => ({ width: 18, height: 19 }), want: () => 7, breaks: 'The same with a floor that is nearly a square. Straight cuts need 8 tiles, and 7 are possible.', catches: ['every-covering', 'Divides only by straight cuts'] },
    { name: 'No straight cut, wider', make: () => ({ width: 20, height: 17 }), want: () => 7, breaks: 'Turning the floor wrongly. It is wider than long, and again straight cuts need one tile more.', catches: ['every-covering', 'Divides only by straight cuts'] },
    { name: 'The hardest floor', make: () => ({ width: 21, height: 22 }), want: () => 8, breaks: 'Going on with a covering that cannot win any more. Of all floors up to this size it takes the most steps.', catches: ['every-covering'] },
  ],
  random: (r) => ({ width: r.int(1, 6), height: r.int(1, 6) }),
  approaches: [{ code: { js: `
function fewestTiles(width, height) {
  const line = new Array(width).fill(0);
  let best = width * height;                              //@ begin

  function fill(used) {
    let low = height, left = 0, open = 0;
    for (let c = 0; c < width; c++) {
      if (line[c] < height) open++;
      if (line[c] < low) { low = line[c]; left = c; }     //@ low
    }
    if (open === 0) {
      best = used;                                        //@ full
      return;
    }
    const room = height - low;
    if (used + Math.ceil(open / room) >= best) return;    //@ bound
    let right = left;
    while (right < width && line[right] === low) right++;
    for (let side = Math.min(right - left, room); side > 0; side--) {
      for (let c = left; c < left + side; c++) line[c] = low + side;   //@ lay
      fill(used + 1);                                     //@ lay
      for (let c = left; c < left + side; c++) line[c] = low;
    }
  }

  fill(0);
  return best;                                            //@ end
}
` } }],
}
