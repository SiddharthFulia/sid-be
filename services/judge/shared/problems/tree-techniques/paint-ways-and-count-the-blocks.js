// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const arms = (r, n) => { const ends = [0, 0]; return range(0, n).map((i) => { if (!i) return -1; const k = r.int(0, 1), p = ends[k]; ends[k] = i; return p }) }
const walks = (r, n, back, most, steps) => ({ back, lamp: range(0, n).map(() => r.int(1, most)), steps })
export default {
  level: 'very hard',
  sections: ['range-queries', 'arrays'],
  call: {
    name: 'countBlocks',
    takes: {
      back: { type: 'int[]', label: 'Path to place', min: -1, max: 39998, least: 1, upTo: 40000, most: 8 },
      lamp: { type: 'int[]', label: 'Colour at first', min: 1, max: 1000000000, least: 1, upTo: 40000, most: 8 },
      steps: { type: 'int[][]', label: 'Steps: from, to, colour or 0', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 6 },
    },
    gives: 'int[]',
    valid({ back, lamp, steps }) {
      const n = back.length
      if (back[0] !== -1) return 'Place 0 has no path of its own, so its entry is -1.'
      const odd = back.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `The path from place ${odd} has to lead to one with a smaller number, 0 to ${odd - 1}.`
      if (lamp.length !== n) return `There are ${n} places, so ${n} lanterns are needed.`
      if (steps.some((s) => s.length !== 3)) return 'Each step needs three numbers: from, to, and a colour or 0.'
      return steps.some(([a, b]) => a >= n || b >= n) ? `Steps: the last place is number ${n - 1}.` : undefined
    },
  },
  examples: [
    { in: { back: [-1, 0, 1, 1, 0, 2, 2, 4], lamp: [1, 1, 2, 2, 3, 2, 1, 3], steps: [[5, 7, 0], [6, 3, 3], [5, 7, 0], [4, 0, 2], [7, 6, 0]] }, out: [3, 4, 3], why: 'From 5 to 7 the colours are 2, 2, 1, 1, 3, 3, so three blocks. After 6, 2, 1 and 3 got colour 3, the same way shows 2, 3, 3, 1, 3, 3. That is four blocks with three colours. At last 4 and 0 get colour 2, and from 7 to 6 it is 3, 2, 2, 3, 3, 3.' },
    { in: { back: [-1, 0, 1, 2], lamp: [7, 7, 7, 7], steps: [[2, 2, 5], [0, 3, 0], [3, 3, 0], [3, 1, 7], [0, 3, 0]] }, out: [3, 1, 1], why: 'One lantern in the middle cuts one block into three. A single lantern is one block. At last all four have the same colour again.' },
  ],
  hidden: [
    { name: 'One lantern', in: { back: [-1], lamp: [1000000000], steps: [[0, 0, 0], [0, 0, 1000000000], [0, 0, 0]] }, breaks: 'Beginning to count at the first path. A way with a single lantern has none, and it is one block.', catches: ['Gives 0 for a way without a path'] },
    { name: 'One colour twice', in: { back: [-1, 0, 1, 2], lamp: [5, 8, 5, 8], steps: [[0, 3, 0], [3, 1, 0]] }, breaks: 'Counting the different colours. There are two, but they take turns.', catches: ['Counts the different colours'] },
    { name: 'The same colour on both sides', in: { back: [-1, 0, 0, 1, 2], lamp: [6, 6, 6, 6, 6], steps: [[3, 4, 0]] }, breaks: 'Counting both halves of the way for themselves and adding up. The block goes on at the turn.', catches: ['Adds up both halves without looking at the seam'] },
    { name: 'The turn gets paint too', in: { back: [-1, 0, 0], lamp: [1, 2, 3], steps: [[1, 2, 9], [0, 0, 0], [1, 2, 0]] }, breaks: 'Painting only what lies below the turning point. Then place 0 keeps its colour in the middle of the way.', catches: ['Leaves out the turning point when painting'] },
    { name: 'Everything in between', in: { back: [-1, 0, 1, 2, 3], lamp: [1, 2, 3, 2, 1], steps: [[4, 0, 2], [0, 4, 0], [2, 3, 0]] }, breaks: 'Painting only the two ends of the way.', catches: ['Paints only the two ends'] },
    { name: 'Not up to place 0', in: { back: [-1, 0, 1, 1], lamp: [2, 3, 3, 3], steps: [[2, 3, 4], [0, 2, 0]] }, breaks: 'Painting from both ends up to place 0. The way turns at place 1 already, and the lantern of place 0 stays.', catches: ['Paints all the way to place 0'] },
    { name: 'Cut out and filled up', in: { back: [-1, 0, 1, 2, 3, 4], lamp: [1, 1, 1, 1, 1, 1], steps: [[2, 3, 2], [0, 5, 0], [1, 1, 2], [0, 5, 0], [2, 4, 1], [0, 5, 0]] }, breaks: 'Forgetting that the block behind a painted stretch goes on in its old colour, or that two blocks of one colour have to become one.', catches: ['Still sees the first colours'] },
    { name: 'Five hundred by chance', size: 500, make: (r, n) => walks(r, n, range(0, n).map((i) => (i ? r.int(Math.max(0, i - 4), i - 1) : -1)), 4, range(0, n).map(() => [r.int(0, n - 1), r.int(0, n - 1), r.chance(0.6) ? 0 : r.int(1, 4)])), breaks: 'A block that is cut in the wrong place, or one that is not joined with its neighbour. With four colours that happens all the time.', catches: ['Counts the different colours', 'Adds up both halves without looking at the seam', 'Leaves out the turning point when painting', 'Paints all the way to place 0'] },
    { name: 'Largest size, two long arms', size: 40000, make: (r, n) => walks(r, n, arms(r, n), 1e9, range(0, Math.ceil(n * 1.25)).map((i) => [n - 1 - r.int(0, n >> 5), n - 1 - r.int(0, n >> 5), i % 3 ? 0 : r.int(1, 1e9)])), breaks: 'Walking from lantern to lantern. Half of the ways go up one arm and down the other, past nearly all places.', catches: ['lantern-by-lantern'] },
    { name: 'Largest size, short strokes', size: 40000, make: (r, n) => { const where = () => r.int(1, Math.max(1, n >> 5)); return walks(r, n, range(-1, n - 1), 1e9, range(0, Math.ceil(n * 1.25)).map((i) => { const v = where(); return i % 3 === 2 ? [v, Math.max(0, v - 5), 0] : [v, i % 3 ? v : v - 1, r.int(1, 1e9)] })) }, breaks: 'Going through all blocks of a string for each step. There are nearly 40,000 on the only one here.' },
    { name: 'Largest size, two paths everywhere', size: 40000, make: (r, n) => walks(r, n, range(0, n).map((i) => (i ? (i - 1) >> 1 : -1)), 5, range(0, Math.ceil(n * 1.25)).map(() => [n - 1 - r.int(0, n >> 1), n - 1 - r.int(0, n >> 1), r.chance(0.5) ? 0 : r.int(1, 5)])), breaks: 'Joining the pieces at the seams in the wrong way. Here a way touches about 14 strings.' },
    { name: 'Largest size, by chance', size: 40000, make: (r, n) => walks(r, n, range(0, n).map((i) => (i ? r.int(Math.max(0, i - 200), i - 1) : -1)), 1e9, range(0, Math.ceil(n * 1.25)).map(() => [r.int(0, n - 1), r.int(0, n - 1), r.chance(0.5) ? 0 : r.int(1, 1e9)])), breaks: 'Keeping something for every colour that ever occurs. There are more than 60,000 of them.' },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5), most = r.pick([2, 3, 5])
    return walks(r, n, range(0, n).map((i) => (i ? r.int(near ? Math.max(0, i - 2) : 0, i - 1) : -1)), most, range(0, n > 8 ? n : r.int(1, 6)).map(() => [r.int(0, n - 1), r.int(0, n - 1), r.chance(0.5) ? 0 : r.int(1, most)]))
  },
  worst: (n) => ({ back: range(-1, n - 1), lamp: range(0, n).map((i) => (i % 3) + 1), steps: range(0, n).map((i) => [0, n - 1, i % 2 ? 0 : (i % 5) + 1]) }),
  approaches: [{ code: { js: `
function upTo(row, x) {
  let low = 0, high = row.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (row[mid] <= x) low = mid + 1;
    else high = mid;
  }
  return low;
}

function countBlocks(back, lamp, steps) {
  const n = back.length;
  const size = back.map(() => 1), heavy = back.map(() => 0);
  for (let v = n - 1; v > 0; v--) size[back[v]] += size[v];
  for (let v = 1; v < n; v++) {
    const best = heavy[back[v]];
    if (best === 0 || size[v] > size[best]) heavy[back[v]] = v;
  }
  const head = back.map(() => 0), spot = back.map(() => 0), end = back.map(() => 0);
  const tone = [], begins = back.map(() => []);
  for (let h = 0; h < n; h++) {
    if (h > 0 && heavy[back[h]] === h) continue;
    let v = h;
    do {
      head[v] = h;                                //@ lay
      spot[v] = tone.length;                      //@ lay
      if (v === h || tone[tone.length - 1] !== lamp[v]) begins[h].push(tone.length);
      tone.push(lamp[v]);
      v = heavy[v];
    } while (v !== 0);
    end[h] = tone.length - 1;
  }

  function paint(h, first, last, colour) {
    const row = begins[h], i = upTo(row, first - 1), fresh = [];
    let j = upTo(row, last);
    const rest = tone[row[j - 1]];
    if (i === 0 || tone[row[i - 1]] !== colour) fresh.push(first);
    if (j < row.length && row[j] === last + 1) {
      if (tone[last + 1] === colour) j++;
    } else if (last < end[h] && rest !== colour) {
      tone[last + 1] = rest;
      fresh.push(last + 1);
    }
    tone[first] = colour;
    row.splice(i, j - i, ...fresh);               //@ paint
  }

  const block = (v) => upTo(begins[head[v]], spot[v]) - 1;
  const answers = [];
  for (let [x, y, colour] of steps) {
    let count = 0;                                //@ start
    while (head[x] !== head[y]) {
      const v = head[x] > head[y] ? x : y;        //@ whole
      const h = head[v], p = back[h];
      if (colour) {
        paint(h, spot[h], spot[v], colour);
      } else {
        count += block(v);
        if (tone[spot[h]] !== tone[begins[head[p]][block(p)]]) {
          count++;                                //@ seam
        }
      }
      if (v === x) x = p;
      else y = p;
    }
    if (x > y) [x, y] = [y, x];
    if (colour) {
      paint(head[x], spot[x], spot[y], colour);   //@ rest
    } else {
      count += block(y) - block(x);               //@ last
      answers.push(count + 1);                    //@ answer
    }
  }
  return answers;                                 //@ end
}
` } }],
}
