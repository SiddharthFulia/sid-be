// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => 'ABCDEFGH'[p]
export default {
  level: 'hard',
  sections: ['range-queries', 'geometry'],
  call: {
    name: 'sheepOnPhotos',
    takes: {
      sheep: { type: 'int[][]', label: 'Sheep: [x, y]', min: 0, max: 1000000000, least: 1, upTo: 30000, most: 8 },
      photos: { type: 'int[][]', label: 'Photos: left, bottom, right, top', min: 0, max: 1000000000, least: 1, upTo: 30000, most: 4 },
    },
    gives: 'int[]',
    valid({ sheep, photos }) {
      if (sheep.some((s) => s.length !== 2)) return 'Sheep: each one needs two numbers, its column and its row.'
      for (const p of photos) {
        if (p.length !== 4) return 'Photos: each one needs four numbers, such as [3, 1, 5, 3].'
        if (p[0] > p[2]) return `Photos: the left column ${p[0]} lies to the right of ${p[2]}.`
        if (p[1] > p[3]) return `Photos: the bottom row ${p[1]} lies above ${p[3]}.`
      }
    },
  },
  examples: [
    { in: { sheep: [[1, 3], [4, 1], [2, 2], [5, 4], [3, 3], [0, 1], [4, 3], [2, 3]], photos: [[3, 1, 5, 3], [1, 2, 4, 4], [0, 0, 2, 2]] }, out: [3, 5, 2], why: 'The first photo shows the sheep at (4, 1), (3, 3) and (4, 3). The one at (5, 4) stands a row too high for it.' },
    { in: { sheep: [[2, 2], [2, 2], [6, 0]], photos: [[2, 2, 2, 2], [3, 1, 5, 4], [0, 0, 6, 4]] }, out: [2, 0, 3], why: 'A photo can show a single square, here with two sheep in it, or no sheep at all.' },
  ],
  cases: [
    { name: 'One sheep, one square', in: { sheep: [[0, 0]], photos: [[0, 0, 0, 0]] } },
    { name: 'Sheep on all edges and corners', in: { sheep: [[1, 1], [3, 3], [1, 3], [3, 1], [2, 2], [0, 2], [4, 2], [2, 0], [2, 4]], photos: [[1, 1, 3, 3], [2, 2, 2, 2], [1, 1, 1, 3]] } },
    { name: 'Three sheep in one square', in: { sheep: [[2, 1], [2, 1], [2, 1], [0, 1]], photos: [[2, 0, 3, 2], [0, 1, 2, 1], [0, 0, 1, 3]] } },
    { name: 'All sheep stand left of the photos', in: { sheep: [[0, 0], [0, 1], [1, 1], [1, 2]], photos: [[2, 0, 5, 3], [3, 1, 3, 2], [1, 0, 2, 1]] } },
    { name: 'Photos side by side', in: { sheep: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]], photos: [[4, 0, 5, 0], [2, 0, 3, 0], [0, 0, 1, 0], [0, 0, 5, 0]] } },
    { name: 'Photos on top of each other', in: { sheep: [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]], photos: [[0, 3, 2, 4], [0, 0, 2, 0], [0, 1, 2, 2]] } },
    { name: 'The same photo twice', in: { sheep: [[1, 1], [2, 2]], photos: [[0, 0, 1, 1], [0, 0, 2, 2], [0, 0, 1, 1]] } },
    { name: 'The farthest squares', in: { sheep: [[1000000000, 1000000000], [0, 1000000000], [1000000000, 0], [0, 0]], photos: [[0, 0, 1000000000, 1000000000], [1000000000, 1000000000, 1000000000, 1000000000], [0, 0, 999999999, 999999999]] } },
    { name: 'Photos between the sheep', in: { sheep: [[0, 0], [10, 10], [20, 20]], photos: [[1, 1, 9, 9], [11, 0, 19, 30], [0, 11, 30, 19], [5, 5, 25, 25]] } },
  ],
  large: [1000, 30000],
  random(r, size) {
    const wide = size === undefined ? 6 : size < 5000 ? 60 : 1000000000, high = size === undefined ? 4 : wide
    const two = (top) => { const a = r.int(0, top), b = r.int(0, top); return [Math.min(a, b), Math.max(a, b)] }
    return { sheep: r.list(size ?? r.int(3, 8), () => [r.int(0, wide), r.int(0, high)]), photos: r.list(size ?? r.int(2, 4), () => { const [a, b] = two(wide), [c, d] = two(high); return [a, c, b, d] }) }
  },
  worst: (n) => ({ sheep: range(0, n).map((i) => [(i * 7919) % 100003, (i * 104729) % 100019]), photos: range(0, n).map((i) => [i % 50, (i * 7) % 50, 100000 - (i % 40), 100000 - ((i * 3) % 40)]) }),
  approaches: [{ code: { js: `
function sheepOnPhotos(sheep, photos) {
  const rows = [...new Set(sheep.map((s) => s[1]))].sort((a, b) => a - b);
  function below(y) {
    let low = 0, high = rows.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (rows[mid] < y) low = mid + 1;
      else high = mid;
    }
    return low;
  }

  const tree = Array(rows.length + 1).fill(0);
  function lowest(k) {
    let total = 0;
    for (; k > 0; k &= k - 1) total += tree[k];
    return total;
  }

  const stops = [];
  photos.forEach(([left, , right], p) => {
    stops.push([left, -1, p], [right + 1, 1, p]);     //@ stops
  });
  stops.sort((a, b) => a[0] - b[0]);                  //@ sort
  const flock = [...sheep].sort((a, b) => a[0] - b[0]);
  const answer = Array(photos.length).fill(0);
  let next = 0;
  for (const [place, sign, p] of stops) {
    for (; next < flock.length && flock[next][0] < place; next++) {
      for (let k = below(flock[next][1]) + 1; k < tree.length; k += k & -k) tree[k]++;   //@ pass
    }
    const [, bottom, , top] = photos[p];
    answer[p] += sign * (lowest(below(top + 1)) - lowest(below(bottom)));   //@ ask
  }
  return answer;                                      //@ end
}
` } }],
}
