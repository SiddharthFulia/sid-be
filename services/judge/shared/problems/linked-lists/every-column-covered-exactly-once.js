// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function trouble(n, spread) {
  const groups = Math.max(1, Math.min(9, Math.floor((n - 3) / 15))), jobs = 4 * groups + 3, offers = []
  for (let g = 0; g < groups; g++) {
    const four = range(0, 4).map((k) => (spread ? g + k * groups : 4 * g + k))
    for (let pick = 15; pick > 0; pick--) offers.push(four.filter((_, k) => (pick >> k) & 1))
  }
  const [a, b, c] = range(jobs - 3, jobs)
  return { jobs, offers: [...offers, [a, b], [b, c], [a, c]] }
}
function dominoes(n) {
  const high = n < 39 ? 2 : n < 65 ? 4 : 6, number = new Map(), offers = []
  for (let field = 0; field < 7 * high; field++) if (field !== 0 && field !== 7 * high - 12) number.set(field, number.size)
  for (const field of number.keys()) for (const next of [...(field % 7 < 6 ? [field + 1] : []), field + 7]) if (number.has(next)) offers.push([number.get(field), number.get(next)])
  return { jobs: number.size, offers }
}
export default {
  level: 'very hard',
  sections: ['backtracking'],
  call: {
    name: 'chooseOffers',
    takes: {
      jobs: { type: 'int', label: 'Number of jobs', min: 1, max: 40 },
      offers: { type: 'int[][]', label: 'Jobs of each offer', min: 0, max: 39, least: 1, upTo: 200, most: 8 },
    },
    gives: 'int[]',
    valid({ jobs, offers }) {
      if (offers.some((offer) => !offer.length)) return 'Every offer needs at least one job.'
      if (offers.some((offer) => offer.some((job) => job >= jobs))) return 'An offer names a job that does not exist.'
      if (offers.some((offer) => new Set(offer).size < offer.length)) return 'An offer names the same job twice.'
    },
  },
  examples: [
    { in: { jobs: 6, offers: [[1, 2], [0, 4, 5], [1, 2, 5], [4, 5], [0, 3], [3, 4, 5]] }, out: [4, 3, 0], why: 'Jobs 0 and 3, then 4 and 5, then 1 and 2. Offer 1 looks good for job 0, but then offers 4 and 5 are out and nobody does job 3.' },
    { in: { jobs: 3, offers: [[0, 1], [1, 2], [0, 2]] }, out: [], why: 'Each offer does two of the three jobs. Whichever you take, the last job is only in offers that would do another one twice.' },
  ],
  hidden: [
    { name: 'One job, one offer', in: { jobs: 1, offers: [[0]] }, breaks: 'Following the ring of an offer that has one job only. Its left and its right neighbour are the node itself.' },
    { name: 'Two jobs, one offer', in: { jobs: 2, offers: [[0]] }, breaks: 'Being content once every offer is used. Job 1 is still open, and there is nobody left to ask.', catches: ['Leaves out a job that nobody offers'] },
    { name: 'A job nobody offers', in: { jobs: 3, offers: [[0], [2], [0, 2]] }, breaks: 'Stopping when no further offer fits. Job 1 is in no offer at all, so there is no solution.', catches: ['Leaves out a job that nobody offers'] },
    { name: 'The last job is missing', in: { jobs: 5, offers: [[0, 1], [2, 3], [1, 2], [0, 3]] }, breaks: 'Returning a choice that leaves a job open. Jobs 0 to 3 work out in two ways, but job 4 is in no offer.', catches: ['Leaves out a job that nobody offers'] },
    { name: 'The largest offer is in the way', in: { jobs: 4, offers: [[0, 1, 2], [0, 1], [2, 3], [1, 2]] }, breaks: 'Starting with the offer that does the most. After the first one nobody is left for job 3.', catches: ['Takes the largest offer that still fits'] },
    { name: 'The first offer is the wrong one', in: { jobs: 4, offers: [[0], [0, 1], [1, 2], [2, 3]] }, breaks: 'Keeping the first offer that fits. With offer 0 and offer 2 job 3 is left over, so both have to go again.', catches: ['Takes the first offer that fits and never goes back'] },
    { name: 'Two offers that share a job', in: { jobs: 3, offers: [[0, 1], [1, 2]] }, breaks: 'Checking only that every job is done. Together both offers do all jobs, but job 1 twice.', catches: ['Lets a job be done twice'] },
    { name: 'The same offer twice', in: { jobs: 2, offers: [[0, 1], [0, 1]] }, breaks: 'Taking both, or taking none because they are equal. Either one alone is right.' },
    { name: 'Back in reverse', in: { jobs: 7, offers: [[0, 3, 5], [1], [2, 3, 4], [2, 4, 6], [3, 4, 5], [0, 4], [0, 4, 6]] }, breaks: 'Putting jobs back in the order in which they were taken out. An offer with two of them returns too early, and the search misses the only solution.', catches: ['Puts jobs back in the order they were taken out'] },
    { name: 'Back in reverse, and no solution', in: { jobs: 5, offers: [[0, 1, 2], [2, 3], [0, 3, 4], [1, 3, 4], [0, 3], [0]] }, breaks: 'Arrows that are wrong after a step back. Offers 3, 5 and 1 then look like a solution, although job 3 would be done twice.', catches: ['Puts jobs back in the order they were taken out'] },
    { name: 'Largest size, the trouble comes last', size: 138, make: (r, n) => trouble(n, false), want: () => [], breaks: 'Going through the jobs in their order. The first 36 can be shared out in 38 billion ways, and only then it turns out that the last three never work.', catches: ['first-free-job'] },
    { name: 'Largest size, the trouble is spread', size: 138, make: (r, n) => trouble(n, true), want: () => [], breaks: 'Remembering which sets of jobs lead nowhere. The groups are mixed here, so there are more than 100 million different sets, and the memory fills up.', catches: ['first-free-job', 'remember-dead-ends'] },
    { name: 'Dominoes on a board with two holes', size: 65, make: (r, n) => dominoes(n), want: () => [], breaks: 'Giving up after some time and returning what was found so far. Each domino does a light and a dark field, and both holes are light, so it never works.' },
    { name: 'Largest size, by chance', size: 200, make: 'random', breaks: 'Any way that never goes back. Hundreds of choices fail here before one comes out even.', catches: ['Takes the largest offer that still fits', 'Takes the first offer that fits and never goes back', 'Lets a job be done twice'] },
  ],
  same(got, want, { jobs, offers }) {
    if (!got.length || !want.length) return got.length === want.length
    const times = Array(jobs).fill(0)
    for (const i of got) for (const job of offers[i] ?? [0, 0]) times[job]++
    return times.every((x) => x === 1)
  },
  random(r, n = r.int(1, 7)) {
    const small = n <= 8, jobs = small ? r.int(1, 6) : 40, offers = [], all = range(0, jobs), size = () => (small ? r.int(1, 3) : r.int(3, 5))
    const some = (list) => list.sort((a, b) => a - b)
    if (!small || r.chance(0.6)) for (let rest = r.shuffle(all); rest.length;) offers.push(some(rest.splice(0, size())))
    while (offers.length < n) offers.push(some(r.shuffle(all).slice(0, size())))
    return { jobs, offers: r.shuffle(offers) }
  },
  worst: (n) => trouble(n, false),
  approaches: [{ code: { js: `
function chooseOffers(jobs, offers) {
  const heads = Array.from({ length: jobs + 1 }, (_, i) => i);   //@ begin
  const left = heads.map((i) => (i + jobs) % (jobs + 1));   //@ begin
  const right = heads.map((i) => (i + 1) % (jobs + 1));     //@ begin
  const up = [...heads], down = [...heads], jobOf = [...heads];   //@ begin
  const offerOf = heads.map(() => -1), count = heads.map(() => 0), chosen = [];   //@ begin
  offers.forEach((offer, i) => {                       //@ begin
    const first = up.length, size = offer.length;      //@ begin
    offer.forEach((job, j) => {                        //@ begin
      const head = job + 1, node = first + j;          //@ begin
      left.push(first + (j + size - 1) % size);        //@ begin
      right.push(first + (j + 1) % size);              //@ begin
      up.push(up[head]);                               //@ begin
      down.push(head);                                 //@ begin
      down[up[head]] = node;                           //@ begin
      up[head] = node;                                 //@ begin
      jobOf.push(head);                                //@ begin
      offerOf.push(i);                                 //@ begin
      count[head]++;                                   //@ begin
    });
  });
  function takeOut(head) {
    right[left[head]] = right[head];                   //@ out
    left[right[head]] = left[head];                    //@ out
    for (let i = down[head]; i !== head; i = down[i]) {   //@ out
      for (let j = right[i]; j !== i; j = right[j]) {
        down[up[j]] = down[j];                         //@ hide
        up[down[j]] = up[j];                           //@ hide
        count[jobOf[j]]--;                             //@ hide
      }
    }
  }
  function putBack(head) {
    for (let i = up[head]; i !== head; i = up[i]) {    //@ in
      for (let j = left[i]; j !== i; j = left[j]) {
        down[up[j]] = up[down[j]] = j;                 //@ show
        count[jobOf[j]]++;                             //@ show
      }
    }
    right[left[head]] = left[right[head]] = head;      //@ in
  }
  function search() {
    let job = right[0];                                //@ next
    if (job === 0) return true;                        //@ next all
    for (let i = job; i !== 0; i = right[i]) {         //@ rarest
      if (count[i] < count[job]) job = i;              //@ rarest
    }
    if (count[job] === 0) return false;                //@ rarest none
    takeOut(job);                                      //@ choose
    for (let node = down[job]; node !== job; node = down[node]) {   //@ choose
      chosen.push(offerOf[node]);                      //@ take
      for (let i = right[node]; i !== node; i = right[i]) takeOut(jobOf[i]);   //@ take
      if (search()) return true;
      for (let i = left[node]; i !== node; i = left[i]) putBack(jobOf[i]);     //@ undo
      chosen.pop();                                    //@ undo
    }
    putBack(job);                                      //@ give
    return false;                                      //@ give
  }
  return search() ? chosen : [];                       //@ end
}
` } }],
}
