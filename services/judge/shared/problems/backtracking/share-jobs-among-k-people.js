// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const people = (n) => (n === 1 ? '1 person' : `${n} people`)
const HARD = [9909, 9882, 9496, 9204, 9158, 9132, 9127, 9110, 9095, 9048, 9046, 9040, 9028, 9028]
const SPREAD = [9962, 9692, 9664, 9012, 8482, 3831, 1493, 1220, 483, 338, 124, 96, 1, 1]
export default {
  level: 'hard',
  sections: ['binary-search', 'bits'],
  call: {
    name: 'earliestEnd',
    takes: {
      minutes: { type: 'int[]', label: 'Minutes for each costume', min: 1, max: 10000, least: 1, upTo: 14, most: 7 },
      people: { type: 'int', label: 'Number of tailors', min: 1, max: 10, most: 5 },
    },
    gives: 'int',
  },
  examples: [
    { in: { minutes: [15, 30, 40, 35, 25], people: 2 }, out: 75, why: 'One gets 40 and 35, the other 15, 30 and 25, which is done after 70 minutes. All of it takes 145 minutes, so with two people it cannot be less than 73, and with these numbers 73 and 74 cannot be made.' },
    { in: { minutes: [50, 20, 10], people: 2 }, out: 50, why: 'The costume of 50 minutes cannot be shared. Meanwhile the other one makes the two small ones.' },
    { in: { minutes: [45, 20, 30], people: 4 }, out: 45, why: 'Everybody gets one costume at most, and one tailor has none. The longest one decides.' },
  ],
  hidden: [
    { name: 'One costume, one tailor', in: { minutes: [1], people: 1 }, breaks: 'Beginning with a best time of 0. The smallest input still takes one minute.' },
    { name: 'One tailor for everything', in: { minutes: [7, 12, 3, 9], people: 1 }, breaks: 'Looking for a way to share. There is one tailor, so the answer is the sum of all minutes.' },
    { name: 'Hardly any work', in: { minutes: [8, 5], people: 6 }, breaks: 'Asking for work for everybody. Four tailors stay idle, and all is done after 8 minutes.', catches: ['Says 0 when there are more tailors than costumes'] },
    { name: 'The long one comes last', in: { minutes: [4, 4, 4, 12], people: 2 }, breaks: 'Giving the next costume to whoever is free. The one of 12 minutes then begins after 4, and it should begin at once.', catches: ['Gives the next costume to whoever is free'] },
    { name: 'Two long, three short', in: { minutes: [21, 21, 14, 14, 14], people: 2 }, breaks: 'Placing the longest first. One gets 21 + 14 + 14 = 49, and with 21 + 21 and 14 + 14 + 14 it takes 42.', catches: ['Longest first, to whoever is free', 'Gives the next costume to whoever is free'] },
    { name: 'Does not divide', in: { minutes: [10, 10, 10], people: 2 }, breaks: 'Dividing the sum by the number of tailors. That gives 15, but two of the costumes have to go to one of them.', catches: ['Divides the sum by the tailors'] },
    { name: 'Neighbours do not fit', in: { minutes: [6, 1, 7, 2, 6, 2], people: 3 }, breaks: 'Cutting the list into three stretches. The order of the costumes means nothing, so 6 and 2 may go together.', catches: ['Keeps the costumes in their order'] },
    { name: 'Fourteen of the largest', make: (r, n = 14) => ({ minutes: Array(n).fill(10000), people: 5 }), want: () => 30000, breaks: 'Trying equal costumes and equal tailors in every order. There is one way worth looking at, and 6 billion that look different.', catches: ['every-sharing', 'Divides the sum by the tailors'] },
    { name: 'Fourteen nearly equal', make: () => ({ minutes: [...HARD], people: 5 }), breaks: 'Stopping at the first good result, or not stopping at all. Here the best is far above the fair share, so a search finds no early end.', catches: ['every-sharing', 'Divides the sum by the tailors', 'Longest first, to whoever is free'] },
    { name: 'Fourteen by chance', make: (r) => ({ minutes: r.ints(14, 1, 10000), people: 6 }), breaks: 'Giving each costume to each tailor in turn: 6 to the power of 14 ways are 78 billion.', catches: ['every-sharing', 'Gives the next costume to whoever is free'] },
    { name: 'Nobody has an idle minute', make: () => ({ minutes: [7405, 1624, 1160, 9810, 6538, 5582, 4622, 5993, 8017, 3676, 1410, 790, 5022, 3079], people: 4 }), want: () => 16182, breaks: 'Guessing. The work can be cut into four exactly equal parts, but in one single way. Of 200,000 shuffled orders about one hits it, and the longest first misses it too.', catches: ['every-sharing: python, js', 'Longest first, to whoever is free'], near: ['every-sharing: java, cpp'] },
    { name: 'Ten tailors, large and tiny', make: (r) => ({ minutes: r.shuffle([...SPREAD]), people: 10 }), want: () => 9962, breaks: 'Filling the first tailor as long as possible. A search that always begins with the same one makes 47 million calls here.', catches: ['every-sharing'] },
  ],
  random: (r) => { const n = r.int(1, 7), high = r.pick([6, 12, 40]); return { minutes: r.ints(n, 1, high), people: r.chance(0.15) ? r.int(1, 5) : r.int(2, 3) } },
  approaches: [{ code: { js: `
function earliestEnd(minutes, people) {
  const n = minutes.length;

  function enough(limit) {
    const ends = new Array(1 << n).fill(n * limit);       //@ table
    ends[0] = 0;
    for (let group = 1; group < 1 << n; group++) {
      for (let i = 0; i < n; i++) {
        if ((group >> i & 1) === 0) continue;
        let end = ends[group ^ 1 << i];                   //@ last
        const used = end % limit;                         //@ last
        if (used + minutes[i] > limit) end += limit - used;   //@ last
        ends[group] = Math.min(ends[group], end + minutes[i]);   //@ last
      }
    }
    return ends[ends.length - 1] <= people * limit;
  }

  let high = minutes.reduce((a, b) => a + b, 0);          //@ begin
  let low = Math.max(...minutes, Math.ceil(high / people));   //@ begin
  while (low < high) {
    const middle = low + high >> 1;                       //@ middle
    if (enough(middle)) high = middle;                    //@ less
    else low = middle + 1;                                //@ more
  }
  return low;                                             //@ end
}
` } }],
}
