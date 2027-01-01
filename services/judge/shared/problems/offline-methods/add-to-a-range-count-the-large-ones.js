// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['binary-search', 'range-queries'],
  call: {
    name: 'plantsInTheSun',
    takes: {
      tops: { type: 'int[]', label: 'Height of each plant in cm', min: 1, max: 1000, least: 1, upTo: 40000, most: 10 },
      calls: { type: 'int[][]', label: '[first, last, cm] or [x]', min: 0, max: 5000000, least: 1, upTo: 5000, most: 6 },
    },
    gives: 'int[]',
    valid({ tops, calls }) {
      for (const c of calls) {
        if (c.length !== 1 && c.length !== 3) return 'Calls: write [2, 8, 3] to put 3 cm under the plants 2 to 8, and [7] for light from 7 cm on.'
        if (c.length === 1) { if (c[0] < 1) return 'Calls: the light has to begin at 1 cm or higher.'; continue }
        if (c[0] > c[1]) return `Calls: [${c.join(', ')}] ends before it begins.`
        if (c[1] >= tops.length) return `Calls: there is no plant ${c[1]}. The last one is number ${tops.length - 1}.`
        if (c[2] < 1 || c[2] > 1000) return `Calls: boards have to be 1 to 1,000 cm thick, see [${c.join(', ')}].`
      }
    },
  },
  examples: [
    { in: { tops: [2, 9, 4, 7, 2, 5, 8, 6, 8, 6], calls: [[2, 8, 3], [8], [0, 7, 1], [5]] }, out: [6, 9], why: 'With 3 cm under the plants 2 to 8 the heights are 2, 9, 7, 10, 5, 8, 11, 9, 11 and 6. Six of these ten reach 8 cm. After the second boards only plant 0 stays below 5 cm.' },
    { in: { tops: [4, 6, 5, 8], calls: [[1, 1, 2], [7], [0, 3, 1], [6], [10]] }, out: [2, 3, 0], why: 'First plant 1 is lifted to 8 cm, as high as plant 3. Then all four are lifted by 1 cm, and plant 2 just reaches 6 cm. No plant ends at 10 cm or more.' },
  ],
  cases: [
    { name: 'A single plant', in: { tops: [5], calls: [[5], [6], [0, 0, 1], [6]] } },
    { name: 'Only the middle of one group', in: { tops: [1, 1, 1, 1, 1, 1, 1, 1, 1], calls: [[4, 4, 5], [2], [3, 4, 1], [2], [7, 8, 3], [3]] } },
    { name: 'All plants are lifted each time', in: { tops: [3, 1, 4, 1, 5, 9, 2, 6], calls: [[0, 7, 2], [5], [0, 7, 2], [9], [0, 7, 10], [14]] } },
    { name: 'From the middle of a group to another', in: { tops: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], calls: [[3, 9, 4], [6], [5, 10, 1], [7], [0, 4, 3], [5]] } },
    { name: 'The order within a group turns round', in: { tops: [9, 5, 1, 7], calls: [[1, 1, 9], [2, 3, 6], [8], [13], [10], [14]] } },
    { name: 'The last group is shorter', in: { tops: [4, 4, 4, 4, 4], calls: [[3, 4, 2], [6], [4, 4, 1], [7], [0, 3, 3], [7]] } },
    { name: 'Exactly at the border', in: { tops: [7, 6, 8], calls: [[7], [0, 1, 1], [7], [8]] } },
    { name: 'No question at all', in: { tops: [1, 2], calls: [[0, 1, 1]] } },
    { name: 'Thick boards and very high light', in: { tops: [1000, 1], calls: [[0, 0, 1000], [2000], [5000000], [1]] } },
  ],
  large: [1000, 40000],
  random(r, size) {
    const n = size ?? r.int(1, 10), high = size ? 1000 : 9, calls = []
    let lifted = 0 // how much an average plant has been lifted so far
    for (let k = size ? Math.max(4, size >> 3) : r.int(2, 6); k > 0; k--) {
      if (r.chance(0.5)) {
        const [a, b] = [r.int(0, n - 1), r.int(0, n - 1)].sort((x, y) => x - y), cm = r.int(1, size ? 1000 : 5)
        lifted += (cm * (b - a + 1)) / n
        calls.push([a, b, cm])
      } else calls.push([Math.max(1, Math.round(lifted * (0.5 + r.int(0, 10) / 10)) + r.int(1, high))])
    }
    return { tops: r.list(n, () => r.int(1, high)), calls }
  },
  worst: (n) => ({ tops: range(0, n).map((i) => 1 + ((i * 7919) % 1000)), calls: range(0, Math.max(4, n >> 3)).map((k) => (k % 2 ? [500 * ((k >> 1) + 1) + 500 - (k % 9) * 50] : [1, n - 2, 500])) }),
  approaches: [{ code: { js: `
function plantsInTheSun(tops, calls) {
  const own = [...tops], n = own.length;
  const size = Math.ceil(Math.sqrt(n));
  const sortTray = (start) => own.slice(start, start + size).sort((a, b) => a - b);
  const trays = [];
  for (let s = 0; s < n; s += size) trays.push(sortTray(s));   //@ sort
  const under = Array(trays.length).fill(0), answer = [];
  for (const call of calls) {
    if (call.length === 1) {
      let count = 0;
      trays.forEach((tray, b) => {
        const need = call[0] - under[b];              //@ need
        let lo = 0, hi = tray.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (tray[mid] < need) lo = mid + 1;         //@ search
          else hi = mid;
        }
        count += tray.length - lo;                    //@ count
      });
      answer.push(count);                             //@ save
      continue;
    }
    const [first, last, cm] = call;
    for (let b = Math.floor(first / size); b * size <= last; b++) {
      const start = b * size, end = Math.min(start + size, n);
      if (first <= start && end - 1 <= last) {
        under[b] += cm;                               //@ whole
      } else {
        const to = Math.min(last + 1, end);
        for (let i = Math.max(first, start); i < to; i++) own[i] += cm;   //@ single
        trays[b] = sortTray(start);                   //@ again
      }
    }
  }
  return answer;                                      //@ end
}
` } }],
}
