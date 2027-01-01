// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['arrays'],
  call: {
    name: 'smallestGap',
    takes: { hours: { type: 'int[]', label: 'Hours for each section', min: 1, max: 1000000000, least: 4, upTo: 100000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { hours: [6, 5, 3, 2, 1, 9, 5, 4] }, out: 4, why: 'The pieces 6, then 5 + 3 + 2 = 10, then 1 + 9 = 10, then 5 + 4 = 9. The most is 10, the least is 6. No other way has a smaller difference.' },
    { in: { hours: [4, 4, 8, 8, 1, 7] }, out: 0, why: 'Each team can get exactly 8 hours: 4 + 4, 8, 8 and 1 + 7.' },
    { in: { hours: [2, 9, 2, 3] }, out: 7, why: 'With four sections there is only one way, one for each team. The difference is 9 − 2.' },
  ],
  hidden: [
    { name: 'Four sections, one giant', in: { hours: [1, 1, 1, 1000000000] }, breaks: 'Code that looks for a cut inside a side with only two sections, or gives a team no section at all.' },
    { name: 'The middle is not in the middle', in: { hours: [2, 5, 7, 3, 3] }, breaks: 'Cutting the street into even halves first. Behind the 5 that gives 7 and 13, but the best way cuts behind the 7.', catches: ['Cuts the street in half first'] },
    { name: 'One section before the half', in: { hours: [7, 7, 5, 6, 2] }, breaks: 'Moving a cut until the first part has at least half of its side. The cut one section before can be more even.', catches: ['Stops only behind the half'] },
    { name: 'No piece near a quarter', in: { hours: [7, 8, 3, 2, 5] }, breaks: 'Looking for pieces near a quarter of all hours. Two sections alone have more than that here, so no cut can come near it.', catches: ['Cuts at the three quarter marks'] },
    { name: 'The best cuts lie in front', in: { hours: [1000, 1, 1, 1, 1, 1, 1] }, breaks: 'A left cut that is moved along with the middle one. It has to stay behind the first section all the time.', catches: ['Cuts the street in half first'] },
    { name: 'All the same', in: { hours: [5, 5, 5, 5, 5, 5, 5, 5] }, breaks: 'Code that never comes to 0, because it starts with the difference of some first cut and only looks for smaller ones further on.' },
    { name: 'More than 32 bits', in: { hours: [1000000000, 1000000000, 1000000000, 1000000000, 1000000000, 1000000000, 1000000000, 1000000000, 1000000000] }, breaks: 'Running sums in an int. From the third section on they are wrong, and so is the comparison of the two sides.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, all the same', size: 100000, make: (r, n) => ({ hours: Array(n).fill(999999999) }), want: ({ hours }) => (hours.length % 4 ? 999999999 : 0), breaks: 'Trying all places for the other two cuts again for each middle cut. That alone makes 10 billion steps.', catches: ['three-cuts'] },
    { name: 'Largest size, a giant in front', size: 100000, make: (r, n) => ({ hours: [1000000000, ...Array(n - 1).fill(1)] }), want: ({ hours }) => 1000000000 - Math.floor((hours.length - 1) / 3), breaks: 'Aiming at a quarter of all hours. The giant alone has nearly everything, and what counts is that the other three share the rest evenly.', catches: ['three-cuts', 'Cuts at the three quarter marks', 'Cuts the street in half first'] },
    { name: 'Largest size, more and more hours', size: 100000, make: 'worst', breaks: 'Cutting by the number of sections. The last one takes 100,000 times as long as the first.', catches: ['three-cuts', 'Stops only behind the half'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Sums that overflow, and cuts that stop one section behind the best one. Here a single section decides the answer.', catches: ['three-cuts', 'Stops only behind the half', 'Adds up in 32 bits'] },
  ],
  random: (r, n = r.int(4, 8)) => ({ hours: r.ints(n, 1, n > 8 ? 1000000000 : 9) }),
  worst: (n) => ({ hours: range(1, n + 1) }),
  approaches: [{ code: { js: `
function smallestGap(hours) {
  const n = hours.length, total = [0];                            //@ sums
  for (let i = 0; i < n; i++) total.push(total[i] + hours[i]);    //@ sums
  let left = 1, right = 3, best = total[n];                       //@ begin
  for (let middle = 2; middle < n - 1; middle++) {
    while (left + 1 < middle &&                                   //@ left
        uneven(total, 0, left + 1, middle) < uneven(total, 0, left, middle)) {  //@ left
      left++;                                                     //@ leftOn
    }
    right = Math.max(right, middle + 1);                          //@ push
    while (right + 1 < n &&                                       //@ right
        uneven(total, middle, right + 1, n) < uneven(total, middle, right, n)) {  //@ right
      right++;                                                    //@ rightOn
    }
    const a = total[left], b = total[middle] - total[left];
    const c = total[right] - total[middle], d = total[n] - total[right];
    best = Math.min(best, Math.max(a, b, c, d) - Math.min(a, b, c, d));  //@ measure
  }
  return best;                                                    //@ end
}

function uneven(total, start, cut, end) {
  return Math.abs(2 * total[cut] - total[start] - total[end]);
}
` } }],
}
