// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'linked-lists'],
  call: {
    kind: 'class',
    name: 'Ferry',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: MOST, least: 1, upTo: 200000, most: 10 } },
    does: {
      boardFront: { takes: { plan: 'int', car: 'int' }, gives: 'int' },
      boardBack: { takes: { plan: 'int', car: 'int' }, gives: 'int' },
      leaveFront: { takes: { plan: 'int' }, gives: 'int' },
      leaveBack: { takes: { plan: 'int' }, gives: 'int' },
    },
    valid({ calls }) {
      for (const [i, [verb, plan, car]] of calls.entries()) {
        if (plan > i) return `There is no plan ${plan} yet. Before call ${i + 1} the last one is plan ${i}.`
        if (verb.startsWith('board') && car < 1) return 'Cars have numbers from 1 on.'
      }
    },
  },
  examples: [
    { in: { calls: [['boardBack', 0, 3], ['boardBack', 1, 8], ['boardBack', 2, 5], ['boardBack', 3, 1], ['boardBack', 4, 6], ['boardBack', 5, 9], ['leaveFront', 6], ['boardFront', 7, 4], ['leaveBack', 2], ['leaveFront', 0]] }, out: [1, 2, 3, 4, 5, 6, 3, 6, 8, -1], why: 'Plan 6 is 3 8 5 1 6 9. Without the 3 it is plan 7, and with a 4 in front plan 8. Plan 2 is still 3 8, so the 8 leaves there. Plan 0 stays empty for good.' },
    { in: { calls: [['boardBack', 0, 2], ['boardFront', 1, 7], ['boardBack', 2, 7], ['leaveFront', 3], ['leaveFront', 4], ['leaveBack', 5], ['boardFront', 6, 12]] }, out: [1, 2, 3, 7, 2, 7, 1], why: 'Plan 3 is 7 2 7. Its three cars leave one after the other, plan 6 is empty, and the 12 is alone in plan 7.' },
  ],
  hidden: [
    { name: 'A single call', in: { calls: [['boardFront', 0, 1]] }, breaks: 'Beginning to count with the first call. Plan 0 has to be there before anybody calls.' },
    { name: 'Smallest and largest numbers', in: { calls: [['boardBack', 0, 1000000000], ['boardFront', 1, 1], ['leaveBack', 2], ['leaveFront', 2], ['leaveFront', 4]] }, breaks: 'Using numbers of cars as places in a list. A billion places would be needed for two cars.' },
    { name: 'Nobody on board', in: { calls: [['leaveFront', 0], ['leaveBack', 1], ['boardFront', 2, 5], ['leaveBack', 3], ['leaveFront', 4]] }, breaks: 'Making no plan when nobody can leave. Then plan 1 and plan 2 do not exist, and all numbers behind are wrong.', catches: ['Makes no plan when the lane is empty', 'Leaves the last car at the other end'] },
    { name: 'The only car is front and back', in: { calls: [['boardFront', 0, 6], ['leaveBack', 1], ['leaveFront', 2], ['leaveFront', 1], ['boardBack', 4, 2], ['leaveFront', 5]] }, breaks: 'Moving only one end. If the last car leaves at the back, nobody is at the front either.', catches: ['Leaves the last car at the other end'] },
    { name: 'The upper end leaves', in: { calls: [['boardBack', 0, 4], ['boardBack', 1, 7], ['boardBack', 2, 2], ['leaveFront', 3], ['leaveFront', 4], ['leaveFront', 5]] }, breaks: 'Going one step up at every end. The front car stands above all others here, and the next one is below it.', catches: ['Always goes one step up'] },
    { name: 'The same from the other side', in: { calls: [['boardFront', 0, 9], ['boardFront', 1, 3], ['boardFront', 2, 5], ['boardFront', 3, 8], ['leaveBack', 4], ['leaveBack', 5]] }, breaks: 'Making only the front end right. Whoever boards in front stands below the others, so the back is the upper end now.', catches: ['Always goes one step up'] },
    { name: 'Two ends in two branches', in: { calls: [['boardBack', 0, 1], ['boardFront', 1, 2], ['boardBack', 2, 3], ['boardBack', 3, 4], ['leaveFront', 4], ['leaveFront', 5], ['leaveFront', 6]] }, breaks: 'Comparing the depths only. The 2 is higher than the 4, but not above it. From the 2 the lane goes up first.', catches: ['Takes the higher end for the upper one'] },
    { name: 'Two plans from the same one', in: { calls: [['boardBack', 0, 3], ['boardBack', 1, 5], ['boardBack', 1, 7], ['leaveBack', 2], ['leaveBack', 3], ['leaveFront', 2]] }, breaks: 'Sharing one list between plans. The 7 has to stand behind the 3, and the 5 must not be gone in plan 2.', catches: ['One lane for all plans'] },
    { name: 'Away and back again', in: { calls: [['boardBack', 0, 6], ['boardBack', 1, 1], ['leaveFront', 2], ['boardFront', 3, 6], ['leaveBack', 4], ['leaveBack', 5]] }, breaks: 'Looking for a car by its number. Plan 4 looks like plan 2, but its 6 is another node and stands below the 1.' },
    { name: 'Empty in the middle', in: { calls: [['boardBack', 0, 8], ['boardBack', 1, 2], ['leaveBack', 2], ['leaveBack', 3], ['boardBack', 4, 5], ['boardFront', 5, 9], ['leaveBack', 6], ['leaveBack', 7], ['leaveBack', 8]] }, breaks: 'Keeping the last car as an end. After plan 4 nothing of the old lane may show up again.', catches: ['Leaves the last car at the other end'] },
    { name: 'A thousand calls, by chance', size: 1000, make: 'random', breaks: 'Any slip in a longer life: hundreds of plans, and each call may go on from any of them.', catches: ['One lane for all plans', 'Always goes one step up', 'Takes the higher end for the upper one'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Writing out the plans. Most calls go on from a late plan, and the lanes get many thousand cars long.', catches: ['copy-the-lane'], near: ['walk-from-the-other-end'] },
    { name: 'Largest size, one plan again and again', size: 200000, make: (r, n) => ({ calls: range(0, n).map((i) => (i < n >> 1 ? ['boardBack', i, r.int(1, MOST)] : ['leaveFront', (i - (n >> 1)) % 2 ? i : n >> 1])) }), want: ({ calls }) => calls.map((c, i) => (c[0] !== 'leaveFront' ? i + 1 : calls[c[1] === calls.length >> 1 ? 0 : 1][2])), breaks: 'Walking through the lane from one end to the other. It is 100,000 cars long, and the walk is asked for 100,000 times.', catches: ['copy-the-lane', 'walk-from-the-other-end', 'Always goes one step up'] },
    { name: 'Largest size, on here and off there', size: 200000, make: (r, n) => ({ calls: range(0, n).map((i) => (i < n >> 1 || i % 2 === 0 ? ['boardFront', i, r.int(1, MOST)] : ['leaveBack', i])) }), want: ({ calls }) => { const cars = calls.filter((c) => c[2]).map((c) => c[2]); let off = 0, size = 0; return calls.map((c) => { if (c[2]) return ++size; size--; return cars[off++] }) }, breaks: 'Keeping the way from the other end for the next call. Here a car boards between any two that leave, so each long walk begins at a new end.', catches: ['copy-the-lane', 'walk-from-the-other-end', 'Always goes one step up'] },
    { name: 'Largest size, through the lane and back', size: 200000, make: (r, n) => { const half = n >> 1; return { calls: range(0, n).map((i) => (i < half ? [i % 5 ? 'boardBack' : 'boardFront', i, r.int(1, MOST)] : ['leaveFront', i])) } }, want: ({ calls }) => { const lane = [], half = calls.filter((c) => c[2]), front = half.filter((c) => c[0] === 'boardFront').map((c) => c[2]).reverse(), back = half.filter((c) => c[0] === 'boardBack').map((c) => c[2]); lane.push(...front, ...back); return calls.map((c, i) => (c[2] ? i + 1 : lane[i - half.length] ?? -1)) }, breaks: 'Mixing up the two cases. The front climbs up one branch for 20,000 calls and then goes down the other one, 80,000 cars long.', catches: ['copy-the-lane', 'walk-from-the-other-end', 'Always goes one step up', 'Takes the higher end for the upper one'] },
  ],
  random(r, n = r.int(4, 10)) {
    const calls = [], size = [0], small = n <= 10
    for (let i = 0; i < n; i++) {
      const plan = small ? (r.chance(0.7) ? i : r.int(0, i)) : r.chance(n > 5000 ? 0.0001 : 0.02) ? r.int(0, i) : r.int(Math.max(0, i - 3), i)
      const verb = r.pick(i % 2000 > 1400 || (small && i > 5) ? ['boardFront', 'boardBack', 'leaveFront', 'leaveBack'] : ['boardFront', 'boardBack', 'boardBack', 'boardFront', 'leaveFront', 'leaveBack', 'boardBack'])
      const board = verb.startsWith('board')
      calls.push(board ? [verb, plan, r.int(1, small ? 9 : MOST)] : [verb, plan])
      size.push(Math.max(0, size[plan] + (board ? 1 : -1)))
    }
    return { calls }
  },
  worst: (n) => ({ calls: range(0, n).map((i) => (i < n >> 1 ? ['boardBack', i, 1 + ((i * 7919) % 1000)] : ['leaveFront', n >> 1])) }),
  approaches: [{ code: { js: `
class Ferry {
  constructor() {
    this.car = [0];                              //@ begin
    this.up = [0];                               //@ begin
    this.depth = [0];                            //@ begin
    this.jump = [0];                             //@ begin
    this.plans = [[0, 0, 0]];                    //@ begin
  }
  hang(car, up) {
    const far = this.jump[up], depth = this.depth;   //@ board
    const same = depth[up] - depth[far] === depth[far] - depth[this.jump[far]];
    this.jump.push(same ? this.jump[far] : up);  //@ board
    this.car.push(car);                          //@ board
    this.up.push(up);                            //@ board
    return this.depth.push(this.depth[up] + 1) - 1;   //@ board
  }
  boardFront(plan, car) {
    const [front, back, size] = this.plans[plan];
    const fresh = this.hang(car, front);
    this.plans.push([fresh, size ? back : fresh, size + 1]);   //@ board
    return size + 1;
  }
  boardBack(plan, car) {
    const [front, back, size] = this.plans[plan];
    const fresh = this.hang(car, back);
    this.plans.push([size ? front : fresh, fresh, size + 1]);   //@ board
    return size + 1;
  }
  above(car, depth) {
    while (this.depth[car] > depth) {
      const far = this.jump[car];                //@ walk
      car = this.depth[far] >= depth ? far : this.up[car];   //@ walk
    }
    return car;
  }
  after(end, other, size) {
    if (this.depth[other] - this.depth[end] === size - 1) {   //@ leave
      return this.above(other, this.depth[end] + 1);   //@ down
    }
    return this.up[end];                         //@ up
  }
  leaveFront(plan) {
    const [front, back, size] = this.plans[plan];
    if (size < 2) {
      this.plans.push([0, 0, 0]);                //@ last
      return size ? this.car[front] : -1;        //@ last
    }
    this.plans.push([this.after(front, back, size), back, size - 1]);   //@ save
    return this.car[front];                      //@ save
  }
  leaveBack(plan) {
    const [front, back, size] = this.plans[plan];
    if (size < 2) {
      this.plans.push([0, 0, 0]);                //@ last
      return size ? this.car[back] : -1;         //@ last
    }
    this.plans.push([front, this.after(back, front, size), size - 1]);   //@ save
    return this.car[back];                       //@ save
  }
}
` } }],
}
