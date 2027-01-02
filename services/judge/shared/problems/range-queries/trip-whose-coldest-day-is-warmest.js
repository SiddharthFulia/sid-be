// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['offline-methods', 'sorting'],
  call: {
    name: 'warmestTrips',
    takes: {
      temps: { type: 'int[]', label: 'Temperature of each day', min: -10000, max: 10000, least: 1, upTo: 100000, most: 8 },
      trips: { type: 'int[][]', label: 'Trips (first, last, days)', min: 0, max: 100000, least: 1, upTo: 100000, most: 4 },
    },
    gives: 'int[]',
    valid({ temps, trips }) {
      for (const trip of trips) {
        if (trip.length !== 3) return 'A trip has three numbers: the first and the last free day, and how many days it takes.'
        const [first, last, w] = trip
        if (last >= temps.length) return `The days go from 0 to ${temps.length - 1}.`
        if (first > last) return 'The last free day comes before the first one.'
        if (w < 1 || w > last - first + 1) return `From day ${first} to day ${last} a trip can take 1 to ${last - first + 1} days.`
      }
      return undefined
    },
  },
  examples: [
    { in: { temps: [14, 3, 9, 8, 7, 2, 11, 10], trips: [[0, 7, 3], [3, 7, 2], [3, 5, 2], [1, 6, 4]] }, out: [7, 10, 7, 3], why: 'Free all the time, three days: 9, 8, 7 has no day below 7. From day 3 on, two days: 11 and 10. Up to day 5 only 8, 7 and 7, 2 are possible. Of four days, 3, 9, 8, 7 is best.' },
    { in: { temps: [-4, -1, -6, -2, -3], trips: [[0, 4, 2], [0, 4, 1], [2, 2, 1]] }, out: [-3, -1, -6], why: 'It is below zero every day. The last two days are the best pair, with −3 on the colder one.' },
  ],
  hidden: [
    { name: 'One day in winter', in: { temps: [-7], trips: [[0, 0, 1]] }, breaks: 'A best value that starts at 0. The only day has a temperature below zero, and that is the answer.' },
    { name: 'Warm and cold in turn', in: { temps: [9, 1, 9, 1, 9], trips: [[0, 4, 2], [0, 4, 3], [0, 4, 1]] }, breaks: 'Taking the warmest days of the range without asking whether they lie in a row. Between two warm days is a cold one each time.', catches: ['Takes the w warmest days, in a row or not'] },
    { name: 'A warm stretch that began earlier', in: { temps: [2, 8, 8, 8, 2], trips: [[2, 4, 2], [2, 3, 2], [3, 4, 2]] }, breaks: 'Looking only at stretches that begin on a free day. The warm one begins on day 1, and the trip enters it in the middle.', catches: ['Looks only at stretches that begin in the range'] },
    { name: 'The last possible trip', in: { temps: [5, 6, 4, 3, 7, 8], trips: [[0, 5, 2], [1, 4, 1]] }, breaks: 'Stopping one beginning too early. The best trip ends on the very last free day.', catches: ['Stops before the last possible trip'] },
    { name: 'A single hot day', in: { temps: [6, 6, 6, 1, 10, 1], trips: [[0, 5, 3], [2, 5, 2]] }, breaks: 'Beginning at the warmest day and growing from there. Both its neighbours have 1.', catches: ['Grows the trip from the warmest day'] },
    { name: 'A good average', in: { temps: [5, 5, 5, 0, 20, 20], trips: [[0, 5, 3]] }, breaks: 'Comparing trips by their sum. 0, 20, 20 has the largest one, and the coldest day of all.', catches: ['Takes the trip with the best average', 'Grows the trip from the warmest day'] },
    { name: 'Between two trips', in: { temps: [1, 7, 7, 1], trips: [[0, 3, 2], [1, 3, 2], [0, 3, 4]] }, breaks: 'Cutting the free time into pieces of w days. The warm pair lies across the border of two pieces.', catches: ['Tries only trips one behind the other'] },
    { name: 'Equally warm days', in: { temps: [4, 4, 1, 4, 4, 4], trips: [[0, 5, 3], [0, 5, 6], [3, 5, 3], [0, 2, 2]] }, breaks: 'Ending a stretch at a day that is exactly as warm. Three days with 4 would then fall into three stretches of one day.', catches: ['Ends a stretch at an equally warm day'] },
    { name: 'A thousand days, by chance', size: 1000, make: 'random', breaks: 'A mistake that needs many stretches inside each other, for instance a mark that is overwritten by a colder one.', catches: ['Looks only at stretches that begin in the range', 'Grows the trip from the warmest day'] },
    { name: 'Largest size, warmer and warmer', size: 100000, make: (r, n) => ({ temps: range(0, n).map((i) => -10000 + Math.floor(i / 5)), trips: range(0, n).map((i) => { const first = i % (n >> 2), last = n - 1 - (i % 7); return [first, last, 1 + (i * 13) % (last - first + 1)] }) }), want: ({ temps, trips }) => trips.map(([, last, w]) => temps[last - w + 1]), breaks: 'Going through the free days for each trip: 100,000 trips with nearly 100,000 days each.', catches: ['window-for-each-trip', 'Stops before the last possible trip'] },
    { name: 'Largest size, hot and icy in turn', size: 100000, make: (r, n) => ({ temps: range(0, n).map((i) => (i % 2 ? -10000 : 10000)), trips: range(0, n).map((i) => { const first = i % (n >> 2), last = n - 1 - (i % 9); return [first, last, 1 + (i % 2)] }) }), want: ({ trips }) => trips.map(([, , w]) => (w === 1 ? 10000 : -10000)), breaks: 'The w warmest days once more. There are 50,000 hot days, and no two of them lie side by side.', catches: ['window-for-each-trip'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Anything that walks through the range again for each trip, even if a day costs only one step.', catches: ['window-for-each-trip'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 8), top = n ? 10000 : 5
    return {
      temps: r.ints(size, -top, top),
      trips: r.list(n || r.int(1, 4), () => { const [first, last] = [r.int(0, size - 1), r.int(0, size - 1)].sort((x, y) => x - y), long = last - first + 1; return [first, last, r.int(1, n && r.chance(0.7) ? Math.min(long, 30) : long)] }),
    }
  },
  worst: (n) => ({ temps: range(0, n).map((i) => (i * 7919) % 10007), trips: range(0, n).map((i) => [0, n - 1, 1 + (i % n)]) }),
  approaches: [{ code: { js: `
function warmestTrips(temps, trips) {
  const n = temps.length, far = -1000000;
  const stretches = [], rising = [];
  for (let day = 0; day <= n; day++) {                                 //@ grow
    const cold = day < n ? temps[day] : far;                           //@ grow
    let begin = day;                                                   //@ grow
    while (rising.length > 0 && rising[rising.length - 1][1] >= cold) {
      const [from, value] = rising.pop();                              //@ close
      begin = from;                                                    //@ close
      stretches.push([day - begin, begin, value]);                     //@ close
    }
    rising.push([begin, cold]);
  }
  stretches.sort((x, y) => y[0] - x[0]);                               //@ sort
  const order = trips.map((_, t) => t).sort((x, y) => trips[y][2] - trips[x][2]);  //@ sort
  const low = [temps];                                                 //@ low
  for (let half = 1; 2 * half <= n; half *= 2) {
    const row = low[low.length - 1], next = [];
    for (let i = 0; i + half < row.length; i++) next.push(Math.min(row[i], row[i + half]));
    low.push(next);
  }
  const marks = new Array(2 * n).fill(far), answer = new Array(trips.length);
  let put = 0;
  for (const t of order) {
    const [first, last, w] = trips[t];                                 //@ next
    while (put < n && stretches[put][0] >= w) {                        //@ next
      const [, begin, value] = stretches[put++];                       //@ put
      for (let i = begin + n; i > 0 && marks[i] < value; i >>= 1) {    //@ put
        marks[i] = value;
      }
    }
    const k = 31 - Math.clz32(w);                                      //@ window
    let warmest = Math.min(low[k][first], low[k][first + w - 2 ** k]);  //@ window
    let a = first + n, b = last - w + 2 + n;                           //@ ask
    for (; a < b; a >>= 1, b >>= 1) {                                  //@ ask
      if (a & 1) warmest = Math.max(warmest, marks[a++]);
      if (b & 1) warmest = Math.max(warmest, marks[--b]);
    }
    answer[t] = warmest;                                               //@ write
  }
  return answer;                                                       //@ end
}
` } }],
}
