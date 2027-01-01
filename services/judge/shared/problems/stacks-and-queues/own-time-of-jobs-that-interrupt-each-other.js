// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function log(r, n, jobs, gap, up) {
  const diary = [], times = [], open = []
  let now = r.int(0, gap)
  for (let i = 0; i < n; i++) {
    if (!open.length || (open.length < n - i && r.chance(up(i)))) { diary.push(r.int(1, jobs)); open.push(diary.at(-1)) } else diary.push(-open.pop())
    times.push(now)
    now += r.int(0, gap)
  }
  return { jobs, diary, times }
}
const nest = (n, jobs, gap) => {
  const deep = Math.floor(n / 2), down = range(0, deep).map((i) => (i % jobs) + 1)
  return { jobs, diary: [...down, ...down.map((_, i) => -down[deep - 1 - i])], times: range(0, 2 * deep).map((i) => i * gap) }
}
export default {
  level: 'medium',
  call: {
    name: 'workTimes',
    takes: {
      jobs: { type: 'int', label: 'How many jobs', min: 1, max: 1000, most: 4 },
      diary: { type: 'int[]', label: 'Begins (2) or ends (-2)', min: -1000, max: 1000, least: 2, upTo: 200000, most: 8 },
      times: { type: 'int[]', label: 'Time of each line', min: 0, max: 1000000000, least: 2, upTo: 200000, most: 8 },
    },
    gives: 'int[]',
    valid: ({ jobs, diary, times }) => {
      if (diary.length !== times.length) return 'Each line of the diary needs a time, so both lists have the same length.'
      const open = []
      for (const [i, c] of diary.entries()) {
        if (!c || Math.abs(c) > jobs) return `There is no job ${Math.abs(c)}.`
        if (i && times[i] < times[i - 1]) return 'The times of a diary never go back.'
        if (c > 0) open.push(c)
        else if (open.pop() !== -c) return `In line ${i}, counted from 0, job ${-c} ends, but it is not the one that began last.`
      }
      return open.length ? `Job ${open.at(-1)} never ends.` : undefined
    },
  },
  examples: [
    { in: { jobs: 3, diary: [1, 2, 3, -3, -2, 2, -2, -1], times: [1, 4, 6, 7, 10, 12, 13, 17] }, out: [9, 6, 1], why: 'Job 1 is worked on from 1 to 4, from 10 to 12 and from 13 to 17. Job 2 is worked on from 4 to 6, from 7 to 10 and from 12 to 13, and job 3 only from 6 to 7.' },
    { in: { jobs: 1, diary: [1, 1, -1, -1], times: [3, 5, 9, 10] }, out: [7], why: 'At 5 a new order for job 1 interrupts the older one. The older one takes 2 + 1 s and the new one 4 s, and both count for job 1.' },
    { in: { jobs: 3, diary: [2, -2, 1, -1], times: [0, 4, 6, 7] }, out: [1, 4, 0], why: 'Between 4 and 6 nobody works, so no job gets this time. Job 3 was never done.' },
  ],
  hidden: [
    { name: 'A single job', in: { jobs: 1, diary: [1, -1], times: [4, 9] }, breaks: 'Taking the last time for the answer. The diary begins at 4 and not at 0, so the job took 5 s.' },
    { name: 'Three jobs inside each other', in: { jobs: 3, diary: [1, 2, 3, -3, -2, -1], times: [0, 1, 3, 7, 8, 10] }, breaks: 'Taking the time of a job away from all that wait. Job 1 then loses the 4 s of job 3 twice.', catches: ['Takes a job away from all that wait', 'Counts the waiting too'] },
    { name: 'The same job interrupts itself', in: { jobs: 2, diary: [2, 2, 2, -2, -2, -2], times: [0, 2, 3, 5, 9, 10] }, breaks: 'One start time for each job. The second order writes over the start of the first one, which is still open.', catches: ['Keeps one start time for each job', 'Counts the waiting too'] },
    { name: 'The same job again, further inside', in: { jobs: 2, diary: [1, 2, 1, -1, -2, -1], times: [0, 4, 5, 7, 8, 9] }, breaks: 'The same mistake with another job in between: 2 interrupts 1, and then 1 interrupts 2.', catches: ['Keeps one start time for each job'] },
    { name: 'A long wait at the beginning', in: { jobs: 2, diary: [1, 2, -2, -1], times: [0, 20, 21, 22] }, breaks: 'Giving the time before a line to the job in that line. Before job 2 begins, it was job 1 that took 20 s.', catches: ['Gives the time to the job of the next line'] },
    { name: 'Nobody works for a while', in: { jobs: 2, diary: [1, -1, 2, -2, 1, -1], times: [0, 1, 10, 12, 30, 33] }, breaks: 'Giving the time between two jobs to the one that ended last. The stack is empty then, and nobody works.', catches: ['Gives the idle time to the one that ended last'] },
    { name: 'Jobs that are never done', in: { jobs: 4, diary: [3, -3], times: [7, 8] }, breaks: 'An answer that only lists the jobs of the diary. All four need an entry, three of them a 0.' },
    { name: 'All at the same moment', in: { jobs: 2, diary: [1, 2, -2, 2, -2, -1], times: [6, 6, 6, 6, 6, 6] }, breaks: 'Counting at least one second for each job. Nothing took any time here.' },
    { name: 'Up to the last second', in: { jobs: 2, diary: [1, 2, -2, -1], times: [0, 1, 999999999, 1000000000] }, breaks: 'Going through the time one second after the other. There are a billion of them, but only four lines.', catches: ['Counts the waiting too', 'Gives the time to the job of the next line'] },
    {
      name: 'Largest size, 100,000 jobs deep', size: 200000, make: (r, n) => nest(n, 1000, 5000),
      want: ({ diary }) => { const deep = diary.length / 2; return range(0, 1000).map((f) => 10000 * Math.max(0, Math.ceil((deep - f) / 1000)) - (f === (deep - 1) % 1000 ? 5000 : 0)) },
      breaks: 'Following each job from its beginning to its end. The outer ones go through nearly the whole diary.', catches: ['each-job-alone', 'Keeps one start time for each job'],
    },
    { name: 'Largest size, one job after the other', size: 200000, make: (r, n) => { const flat = log(r, 2 * (n >> 1) - 2, 1000, 4999, (i) => (i % 2 ? 0 : 1)), end = flat.times.at(-1); return { jobs: 1000, diary: [1000, ...flat.diary, -1000], times: [0, ...flat.times, end + 1] } }, breaks: 'Adding the waiting to the job that is interrupted. Job 1,000 waits for all the others and takes next to no time itself.', catches: ['Counts the waiting too', 'Gives the time to the job of the next line'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Every mistake with jobs inside jobs. Tens of thousands are open at the same time, and many have the same number.', catches: ['each-job-alone', 'Keeps one start time for each job', 'Gives the time to the job of the next line'] },
  ],
  random: (r, n = 2 * r.int(1, 4)) => log(r, n - (n % 2), n > 8 ? 1000 : r.int(1, 3), n > 8 ? 4999 : 4, (i) => (n <= 8 ? 0.55 : i < n / 2 ? 0.7 : 0.3)),
  worst: (n) => nest(n, 3, 2),
  approaches: [{ code: { js: `
function workTimes(jobs, diary, times) {
  const own = new Array(jobs).fill(0), open = [];                      //@ begin
  for (let i = 0; i < diary.length; i++) {
    if (open.length) own[open.at(-1) - 1] += times[i] - times[i - 1];  //@ book
    if (diary[i] > 0) {
      open.push(diary[i]);                                             //@ starts
    } else {
      open.pop();                                                      //@ ends
    }
  }
  return own;                                                          //@ done
}
` } }],
}
