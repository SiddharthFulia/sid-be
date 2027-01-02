// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'widestGap',
    takes: {
      spots: { type: 'int[]', label: 'Spots, metres from the lock', min: 0, max: 1000000, least: 2, upTo: 100000, most: 8 },
      anglers: { type: 'int', label: 'Anglers', min: 2, max: 100000, most: 8 },
    },
    gives: 'int',
    valid({ spots, anglers }) {
      if (new Set(spots).size < spots.length) return 'Spots: no two of them may be the same.'
      if (anglers > spots.length) return `Anglers: there are only ${spots.length} spots.`
    },
  },
  examples: [
    { in: { spots: [11, 2, 18, 0, 13, 15], anglers: 4 }, out: 3, why: 'With the spots 0, 11, 15 and 18 the closest two are 3 metres apart, 15 and 18. No other choice of four does better.' },
    { in: { spots: [5, 9, 1], anglers: 2 }, out: 8, why: 'Two people take the two ends, 1 and 9.' },
    { in: { spots: [4, 8, 6, 2, 10], anglers: 5 }, out: 2, why: 'All five spots are needed, so there is nothing to choose.' },
  ],
  hidden: [
    { name: 'Two spots', in: { spots: [7, 3], anglers: 2 }, breaks: 'Code that counts the gaps and takes them for the people.', catches: ['Goes through the spots in the order of the list', 'Counts the gaps and takes them for the people'] },
    { name: 'Everything taken, one tight gap', in: { spots: [20, 1, 9, 10], anglers: 4 }, breaks: 'Code that divides the length by the number of gaps.', catches: ['Divides the length by the number of gaps'] },
    { name: 'The first spot is far away', in: { spots: [50, 40, 44, 58], anglers: 3 }, breaks: 'Code that goes through the spots in the order of the list.', catches: ['Divides the length by the number of gaps', 'Goes through the spots in the order of the list', 'Counts the gaps and takes them for the people'] },
    { name: 'Two crowds with a gap between', in: { spots: [1, 2, 3, 30, 31, 32], anglers: 3 }, breaks: 'Code that divides the length by the number of gaps.', catches: ['Divides the length by the number of gaps'] },
    { name: 'Even spacing', in: { spots: [0, 3, 6, 9, 12, 15, 18], anglers: 4 }, breaks: 'Code that counts the gaps and takes them for the people.', catches: ['Counts the gaps and takes them for the people'] },
    { name: 'The even gap is just missed', in: { spots: [0, 4, 11, 15], anglers: 3 }, breaks: 'Code that divides the length by the number of gaps.', catches: ['Divides the length by the number of gaps'] },
    { name: 'Listed from far to near', in: { spots: [19, 14, 12, 7, 3], anglers: 3 }, breaks: 'Code that goes through the spots in the order of the list, or that counts the gaps and takes them for the people.', catches: ['Divides the length by the number of gaps', 'Goes through the spots in the order of the list', 'Counts the gaps and takes them for the people'] },
    { name: 'Both ends of the longest canal', in: { spots: [1000000, 0, 499999], anglers: 3 }, breaks: 'Code that goes through the spots in the order of the list, or that counts the gaps and takes them for the people.', catches: ['Divides the length by the number of gaps', 'Goes through the spots in the order of the list', 'Counts the gaps and takes them for the people'] },
    { name: 'Numbers with one, two and three digits', in: { spots: [100, 9, 10, 55, 200], anglers: 3 }, breaks: 'Code that skips the same number of spots each time.', catches: ['Divides the length by the number of gaps', 'Goes through the spots in the order of the list', 'Skips the same number of spots each time', 'Counts the gaps and takes them for the people'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Try every choice of spots” runs out of time here.', catches: ['every-choice', 'Divides the length by the number of gaps', 'Goes through the spots in the order of the list', 'Skips the same number of spots each time'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every choice of spots” runs out of time here.', catches: ['every-choice', 'Divides the length by the number of gaps', 'Goes through the spots in the order of the list'] },
  ],
  random(r, n) {
    const size = n ?? r.int(2, 7), spots = new Set()
    while (spots.size < size) spots.add(r.int(0, n ? 1000000 : 25))
    return { spots: r.shuffle([...spots]), anglers: n ? Math.max(2, Math.floor(n / 5)) : r.int(2, size) }
  },
  worst: (n) => ({ spots: range(0, n).map((i) => 10 * (n - i)), anglers: Math.max(2, Math.floor(n * 0.4)) }),
  approaches: [{ code: { js: `
function widestGap(spots, anglers) {
  const sorted = [...spots].sort((a, b) => a - b);
  const length = sorted[sorted.length - 1] - sorted[0];
  let lo = 1, hi = Math.floor(length / (anglers - 1)) + 1;   //@ begin
  while (hi - lo > 1) {
    const distance = (lo + hi) >> 1;
    if (placed(sorted, distance) >= anglers) lo = distance;   //@ fits
    else hi = distance;                       //@ tight
  }
  return lo;                                  //@ done
}

function placed(sorted, distance) {
  let count = 1, last = sorted[0];
  for (const spot of sorted) {
    if (spot - last >= distance) {
      count++;
      last = spot;
    }
  }
  return count;
}
` } }],
}
