// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function mixed(r, n, parcels, towns, longest, share) {
  const away = new Map(), calls = []
  let clock = 0
  while (calls.length < n) {
    if (r.int(0, 99) < share) { calls.push(['average', r.int(1, towns), r.int(1, towns)]); continue }
    const parcel = r.int(0, parcels - 1), town = r.int(1, towns)
    if (away.has(parcel)) { calls.push(['arrive', parcel, town, Math.min(MOST, away.get(parcel) + r.int(0, longest))]); away.delete(parcel) }
    else { clock = Math.min(MOST, clock + r.int(0, 3)); away.set(parcel, clock); calls.push(['leave', parcel, town, clock]) }
  }
  return { calls }
}
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    kind: 'class',
    name: 'Parcels',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: MOST, least: 1, upTo: 250000, most: 9 } },
    does: { leave: { takes: { parcel: 'int', town: 'int', time: 'int' } }, arrive: { takes: { parcel: 'int', town: 'int', time: 'int' } }, average: { takes: { start: 'int', goal: 'int' }, gives: 'int' } },
    valid({ calls }) {
      const away = new Map()
      for (const [verb, parcel, , time] of calls) {
        if (verb === 'leave') { if (away.has(parcel)) return 'A parcel on the way cannot leave again.'; away.set(parcel, time) }
        if (verb === 'arrive') {
          if (!away.has(parcel)) return 'Only a parcel that has left can arrive.'
          if (away.get(parcel) > time) return 'A parcel does not arrive before it has left.'
          away.delete(parcel)
        }
      }
    },
  },
  examples: [
    { in: { calls: [['leave', 7, 3, 10], ['leave', 4, 3, 12], ['arrive', 7, 8, 31], ['average', 3, 8], ['arrive', 4, 8, 50], ['average', 3, 8], ['average', 8, 3]] }, out: [null, null, null, 21, null, 29, -1], why: 'Parcel 7 took 21 minutes, and parcel 4 was still on the way at the first question. It took 38 minutes. Together that is 59 for two trips, so 29.5, rounded down. Nothing went from 8 to 3.' },
    { in: { calls: [['leave', 2, 1, 6], ['arrive', 2, 11, 6], ['average', 1, 11], ['leave', 2, 11, 9], ['arrive', 2, 1, 13], ['average', 11, 1], ['average', 1, 11]] }, out: [null, null, 0, null, null, 4, 0], why: 'The same parcel goes there and back. The first trip begins and ends in the same minute, so the average is 0. That is not the same as no trip at all.' },
  ],
  hidden: [
    { name: 'A question before any trip', in: { calls: [['average', 1, 2]] }, breaks: 'Dividing by the number of trips, which is 0 here.' },
    { name: 'There and back', in: { calls: [['leave', 1, 5, 0], ['arrive', 1, 6, 10], ['leave', 1, 6, 20], ['arrive', 1, 5, 70], ['average', 5, 6], ['average', 6, 5]] }, breaks: 'Counting both directions as one way. Going takes 10 minutes and coming back 50.', catches: ['Takes both directions as one way'] },
    { name: 'Still on the way', in: { calls: [['leave', 3, 1, 100], ['average', 1, 2], ['leave', 9, 1, 100], ['arrive', 9, 2, 100], ['average', 1, 2], ['arrive', 3, 2, 200], ['average', 1, 2]] }, breaks: 'Counting a parcel when it leaves. One of the two arrives in the same minute, and the other one is scanned again much later.', catches: ['Takes an average of 0 for no trip'] },
    { name: 'The same parcel again', in: { calls: [['leave', 5, 1, 0], ['arrive', 5, 2, 30], ['leave', 5, 1, 100], ['arrive', 5, 2, 110], ['average', 1, 2]] }, breaks: 'Keeping the first time at which a parcel left. The second trip took 10 minutes and not 110.', catches: ['Keeps the first scan of a parcel'] },
    { name: 'On from town to town', in: { calls: [['leave', 8, 1, 0], ['arrive', 8, 2, 10], ['leave', 8, 2, 15], ['arrive', 8, 3, 40], ['average', 1, 3], ['average', 1, 2], ['average', 2, 3]] }, breaks: 'Joining two trips of one parcel into a long one. Nothing went from 1 to 3 in a single trip.', catches: ['Keeps the first scan of a parcel'] },
    { name: 'Three trips, one of them long', in: { calls: [['leave', 1, 4, 0], ['leave', 2, 4, 0], ['leave', 3, 4, 0], ['arrive', 1, 7, 10], ['arrive', 2, 7, 20], ['arrive', 3, 7, 63], ['average', 4, 7]] }, breaks: 'Taking the average of the old average and the new trip. 15 and 63 would give 39, but the three trips have 31 on average.', catches: ['Averages the old average and the new trip'] },
    { name: 'Just below a whole number', in: { calls: [['leave', 1, 4, 0], ['arrive', 1, 7, 5], ['leave', 1, 4, 10], ['arrive', 1, 7, 16], ['leave', 1, 4, 20], ['arrive', 1, 7, 26], ['average', 4, 7]] }, breaks: 'Rounding to the nearest number. 17 minutes for three trips are 5.67 each, and the answer is 5.', catches: ['Rounds to the nearest number'] },
    { name: 'Ways that look alike', in: { calls: [['leave', 1, 1, 0], ['arrive', 1, 23, 8], ['leave', 1, 12, 10], ['arrive', 1, 3, 90], ['average', 1, 23], ['average', 12, 3], ['average', 123, 0]] }, breaks: 'Writing both numbers next to each other without a gap. 1 and 23 then give the same name as 12 and 3.', catches: ['Glues the two numbers together'] },
    { name: 'Back in the same town', in: { calls: [['leave', 6, 0, 0], ['arrive', 6, 0, 0], ['average', 0, 0], ['leave', 6, 0, 3], ['arrive', 6, 0, 10], ['average', 0, 0]] }, breaks: 'Taking an average of 0 for “no trip”. This trip took no time, and the towns have the number 0 as well.', catches: ['Takes an average of 0 for no trip'] },
    { name: 'Three very long trips', in: { calls: [['leave', MOST, MOST, 0], ['arrive', MOST, 0, MOST], ['leave', 1, MOST, 0], ['arrive', 1, 0, MOST], ['leave', 2, MOST, 1], ['arrive', 2, 0, MOST], ['average', MOST, 0], ['average', MOST, 1]] }, breaks: 'Adding up the minutes in 32 bits. The sum is almost three billion. And nothing went to town 1, although its number is so close to 0.', catches: ['Adds up in 32 bits', 'Makes one number of both towns'] },
    { name: 'Two towns next to each other', in: { calls: [['leave', 1, MOST, 0], ['arrive', 1, 20, 10], ['average', MOST, 21], ['average', MOST, 20]] }, breaks: 'Working out one number for both towns, as large as 10^18. In JavaScript numbers of that size are no longer exact, and the ways to 20 and to 21 become the same.', catches: ['Makes one number of both towns'] },
    { name: 'Largest size, one way for all', size: 250000, make: 'worst', breaks: 'Adding up all trips of a way at each question. 62,500 trips lie on a single way, and 125,000 questions ask for it.', catches: ['all-trips', 'list-for-each-way', 'Adds up in 32 bits'] },
    { name: 'Largest size, all questions at the end', size: 250000, make: (r, n) => { const far = (town) => (town > 20 ? MOST - 40 + town : town), trips = mixed(r, n >> 1, Math.max(1, n >> 3), 40, MOST >> 1, 0).calls.map(([verb, parcel, town, time]) => [verb, parcel, far(town), time]); return { calls: [...trips, ...range(trips.length, n).map(() => ['average', far(r.int(1, 40)), far(r.int(1, 40))])] } }, breaks: 'Going through all trips for each question. More than 50,000 of them have ended when the 125,000 questions begin.', catches: ['all-trips', 'Adds up in 32 bits', 'Glues the two numbers together', 'Makes one number of both towns'] },
    { name: 'Largest size, by chance', size: 250000, make: 'random', breaks: 'Going through all trips for each question. Their number grows from call to call.', catches: ['all-trips: python, java'], near: ['all-trips: js, cpp'] },
  ],
  random(r, n = r.int(4, 9)) {
    if (n > 9) return mixed(r, n, Math.max(1, n >> 4), Math.min(300, 2 + (n >> 4)), 100000, 50)
    return mixed(r, n, 2, 2, 9, 35)
  },
  worst(n) {
    const trips = Math.max(1, n >> 2)
    return { calls: [...range(0, trips).flatMap((i) => [['leave', i, 1, i], ['arrive', i, 2, MOST - 7 * i]]), ...range(2 * trips, n).map(() => ['average', 1, 2])].slice(0, Math.max(n, 2)) }
  },
  approaches: [{ code: { js: `
class Parcels {
  constructor() {
    this.away = new Map();                       //@ begin
    this.ways = new Map();                       //@ begin
  }
  leave(parcel, town, time) {
    this.away.set(parcel, [town, time]);         //@ leave
  }
  arrive(parcel, town, time) {
    const [start, since] = this.away.get(parcel);   //@ arrive
    this.away.delete(parcel);                    //@ arrive
    const name = start + ' ' + town;             //@ arrive
    const way = this.ways.get(name) ?? { total: 0, count: 0 };   //@ arrive
    way.total += time - since;                   //@ arrive
    way.count++;                                 //@ arrive
    this.ways.set(name, way);
  }
  average(start, goal) {
    const way = this.ways.get(start + ' ' + goal);   //@ ask
    if (!way) return -1;                         //@ none
    return Math.floor(way.total / way.count);    //@ answer
  }
}
` } }],
}
