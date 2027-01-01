// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const byInserting = (places) => range(1, places).flatMap((i) => range(0, i).map((k) => [i - k - 1, i - k]))
const byChoosing = (places) => range(0, places).flatMap((a) => range(a + 1, places).map((b) => [a, b]))
const inFive = [[0, 3], [1, 2], [0, 1], [2, 3], [1, 2]]
const placesFor = (count) => { let p = 2; while (p < 16 && (p * (p + 1)) / 2 <= count) p++; return p }
const anyStep = (r, places) => { const a = r.int(0, places - 1); return [a, (a + r.int(1, places - 1)) % places] }
export default {
  level: 'hard',
  sections: ['bits'],
  call: {
    name: 'sortsEverything',
    takes: {
      places: { type: 'int', label: 'Places', min: 2, max: 16, most: 5 },
      steps: { type: 'int[][]', label: 'Steps (lighter to, heavier to)', min: 0, max: 15, least: 0, upTo: 200, most: 10 },
    },
    gives: 'bool',
    valid: ({ places, steps }) => (steps.some((s) => s.length !== 2) ? 'Each step needs two places.' : steps.some(([a, b]) => a === b) ? 'A step needs two different places.' : steps.some(([a, b]) => a >= places || b >= places) ? `With ${places} places the numbers go from 0 to ${places - 1}.` : undefined),
  },
  examples: [
    { in: { places: 3, steps: [[0, 2], [1, 2]] }, out: false, why: 'The weights 3, 2, 1 come out as 1, 2, 3. But 2, 1, 3 goes through both steps without a change and stays wrong.' },
    { in: { places: 4, steps: [[0, 3], [1, 2], [0, 1], [2, 3], [1, 2]] }, out: true, why: 'After four steps the lightest lies on place 0 and the heaviest on place 3, counted from 0. The last step puts the two in the middle right.' },
    { in: { places: 3, steps: [[0, 2], [0, 1], [2, 1]] }, out: false, why: 'The last step puts the heavier melon on place 1 and the lighter one on place 2, counted from 0. So no load of three different weights ends in order.' },
  ],
  hidden: [
    { name: 'No step at all', in: { places: 2, steps: [] }, breaks: 'Finding no mistake because there is no step to look at. The load 2, 1 stays as it is.' },
    { name: 'Two places, the other way round', in: { places: 2, steps: [[1, 0]] }, breaks: 'Reading the step as 0 and 1. It puts the lighter melon on place 1, so two different weights always end backwards.', catches: ['Takes every step from left to right', 'Asks whether every pair was compared'] },
    { name: 'Heavy ones to the front', in: { places: 4, steps: [[3, 0], [2, 1], [1, 0], [3, 2], [2, 1]] }, breaks: 'Sorting the two places of each step first. This machine sorts everything, but from the heaviest to the lightest.', catches: ['Takes every step from left to right'] },
    { name: 'First wrong, then right', in: { places: 2, steps: [[1, 0], [0, 1]] }, breaks: 'Saying no because of a step that makes things worse. Only the end counts, and the second step mends it.' },
    { name: 'Every pair once, in a bad order', in: { places: 3, steps: [[0, 1], [1, 2], [0, 2]] }, breaks: 'Believing that three comparisons of three pairs are enough. 3, 2, 1 comes out as 2, 1, 3.', catches: ['Asks whether every pair was compared'] },
    { name: 'Backwards comes out right', in: { places: 4, steps: [[0, 3], [1, 2]] }, breaks: 'Taking the load that lies backwards for the hardest one. It is mended by two long swaps, but 2, 1, 3, 4 is not.', catches: ['Tries only the load that lies backwards'] },
    { name: 'Only 0, 1, 0 stays wrong', in: { places: 3, steps: [[0, 2], [0, 1]] }, breaks: 'Checking the backward load, or a few others. Just one of the eight rows of zeros and ones comes out wrong, and 1, 3, 2 with it.', catches: ['Tries only the load that lies backwards'] },
    { name: 'Only 0, 0, 1 comes out wrong', in: { places: 3, steps: [[1, 0], [2, 1], [0, 2]] }, breaks: 'Leaving out the rows of zeros and ones that lie in order already. This one does, and the machine spoils it: 0, 0, 1 comes out as 0, 1, 0.', catches: ['Tries only the load that lies backwards', 'Asks whether every pair was compared'] },
    { name: 'The heaviest always arrives', in: { places: 4, steps: [[0, 1], [1, 2], [2, 3]] }, breaks: 'Following only the heaviest melon. It gets to the far right from anywhere, but the others are not in order yet.', catches: ['Follows only the heaviest melon'] },
    { name: 'Five places, nine steps', in: { places: 5, steps: [[3, 4], [0, 1], [0, 2], [1, 2], [0, 3], [1, 4], [2, 4], [1, 3], [2, 3]] }, breaks: 'Asking for a step for each of the ten pairs. Places 0 and 4 never meet here, and still everything is sorted.', catches: ['Asks whether every pair was compared'] },
    { name: 'The last step is missing', in: { places: 6, steps: byInserting(6).slice(0, -1) }, breaks: 'Giving up the search too early. Of all 64 rows of zeros and ones only 1, 1, 1, 1, 1, 0 comes out wrong.', catches: ['Follows only the heaviest melon'] },
    { name: '16 places, 120 steps', size: 120, make: (r, n) => ({ places: placesFor(n), steps: byInserting(placesFor(n)) }), want: () => true, breaks: 'Trying all orders. Here no load ever comes out wrong, so there are more than 20 trillion of them to try.', catches: ['every-order'] },
    { name: 'One step away from right', size: 119, make: (r, n) => { let h = 2; while (h < 8 && 2 * h * h + 3 * h <= n) h++; const halves = byInserting(h); return { places: 2 * h, steps: [...halves, ...halves.map(([a, b]) => [a + h, b + h]), ...range(0, h).flatMap((j) => range(0, h).map((k) => [h + j - k - 1, h + j - k]))].slice(0, -1) } }, want: () => false, breaks: 'Trying some loads by chance. Only loads with the eight heaviest melons in front come out wrong, one in 12,870.', catches: ['every-order', 'Follows only the heaviest melon'] },
    { name: 'Largest size, all is sorted', size: 200, make: (r, n) => { const places = placesFor(n), sorter = byInserting(places); return { places, steps: [...r.list(n - sorter.length, () => anyStep(r, places)), ...sorter] } }, want: () => true, breaks: 'Stopping at a step that turns things the wrong way. The first 80 steps go in all directions, and the last 120 sort whatever they get.', catches: ['every-order'] },
    { name: 'Largest size, by chance', size: 200, make: (r, n) => ({ places: placesFor(n), steps: r.list(n, () => anyStep(r, placesFor(n))) }), breaks: 'Taking each step from the smaller place to the larger one. About half of them go the other way here, and even a sorted load does not stay sorted.' },
  ],
  random(r, n = r.int(0, 9)) {
    if (n > 9) return { places: placesFor(n), steps: r.list(Math.min(n, 200), () => anyStep(r, placesFor(n))) }
    const places = r.int(2, 4), steps = [...r.pick([byInserting(places), byChoosing(places), places === 4 ? inFive : byInserting(places)])], i = r.int(0, steps.length - 1), kind = r.int(0, 9)
    if (kind > 2 && kind < 6) steps.splice(i, 1)
    if (kind === 6) steps[i] = [steps[i][1], steps[i][0]]
    if (kind === 7) steps.unshift(anyStep(r, places))
    if (kind === 8 && i) [steps[i - 1], steps[i]] = [steps[i], steps[i - 1]]
    if (kind === 9) return { places, steps: r.list(n, () => anyStep(r, places)) }
    return { places, steps }
  },
  approaches: [{ code: { js: `
function sortsEverything(places, steps) {
  const pattern = [0, 0, 0, 0, 0];                       //@ pattern
  for (let p = 0; p < 5; p++) {                          //@ pattern
    for (let row = 0; row < 32; row++) {                 //@ pattern
      pattern[p] |= (row >> p & 1) << row;               //@ pattern
    }
  }
  const batches = Math.max(1, (1 << places) / 32);
  for (let batch = 0; batch < batches; batch++) {
    const lane = pattern.slice(0, places);               //@ load
    for (let p = 5; p < places; p++) {                   //@ load
      lane.push(batch >> (p - 5) & 1 ? -1 : 0);
    }
    for (const [a, b] of steps) {                        //@ step
      const light = lane[a] & lane[b];                   //@ step
      lane[b] |= lane[a];                                //@ step
      lane[a] = light;                                   //@ step
    }
    for (let p = 0; p + 1 < places; p++) {               //@ look
      if (lane[p] & ~lane[p + 1]) return false;          //@ look no
    }
  }
  return true;                                           //@ end
}
` } }],
}
