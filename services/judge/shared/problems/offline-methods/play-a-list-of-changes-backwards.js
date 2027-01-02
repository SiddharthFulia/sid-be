// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays', 'stacks-and-queues'],
  call: {
    name: 'slidersBefore',
    takes: {
      sliders: { type: 'int[]', label: 'Sliders, as they stand now', min: 0, max: 100, least: 1, upTo: 100000, most: 7 },
      log: { type: 'int[][]', label: 'Log: slider, before', min: 0, max: 99999, least: 0, upTo: 100000, most: 7 },
      k: { type: 'int', label: 'Before change', min: 0, max: 100000, most: 7 },
    },
    gives: 'int[]',
    valid({ sliders, log, k }) {
      if (log.some((e) => e.length !== 2)) return 'Log: each entry has two numbers, the slider and where it stood before.'
      const far = log.find(([i]) => i >= sliders.length)
      if (far) return `Log: there is no slider ${far[0]}. The last one is ${sliders.length - 1}.`
      if (log.some(([, before]) => before > 100)) return 'Log: a slider goes from 0 to 100.'
      if (k > log.length) return `Before change: the log has only ${log.length} changes.`
    },
  },
  examples: [
    { in: { sliders: [30, 70, 0, 55, 20], log: [[1, 40], [3, 80], [1, 25], [4, 60], [3, 5]], k: 1 }, out: [30, 25, 0, 80, 60], why: 'Changes 4, 3, 2 and 1 are undone. Slider 3 goes back to 5 first and then to 80, where it stood before change 1. Change 0 stays, so slider 1 is at 25 and not at 40.' },
    { in: { sliders: [10, 90], log: [[1, 45]], k: 1 }, out: [10, 90], why: 'There is only change 0. Nothing came after it, so the sliders are left as they are.' },
  ],
  hidden: [
    { name: 'An empty log', in: { sliders: [7], log: [], k: 0 }, breaks: 'Looking at the last entry without asking whether there is one. Nothing was moved, so the slider stays.' },
    { name: 'One slider, moved three times', in: { sliders: [90], log: [[0, 10], [0, 35], [0, 60]], k: 0 }, breaks: 'Undoing from the first change to the last. The slider ends at 60 then, where it stood only before the last change.', catches: ['Undoes them from the front'] },
    { name: 'Only the last change', in: { sliders: [5, 15, 25], log: [[0, 50], [2, 75]], k: 1 }, breaks: 'Stopping one change too early. Change k itself must be undone as well.', catches: ['Leaves change k as it is'] },
    { name: 'Nearly everything', in: { sliders: [1, 2, 3], log: [[2, 30], [1, 20], [0, 10]], k: 1 }, breaks: 'Taking k for the number of changes to undo. Here two of them have to go, and the first one stays.', catches: ['Undoes the last k changes'] },
    { name: 'Up to the beginning', in: { sliders: [8, 8], log: [[0, 3], [1, 4], [0, 8], [1, 8]], k: 0 }, breaks: 'Undoing from the front. Both sliders came back to 8 in between, but they began at 3 and 4.', catches: ['Undoes them from the front'] },
    { name: 'Largest size, always the last slider', size: 100000, make: (r, n) => ({ sliders: r.ints(n, 0, 100), log: r.list(n, () => [n - 1, r.int(0, 100)]), k: 0 }), want: ({ sliders, log }) => [...sliders.slice(0, -1), log[0][1]], breaks: 'Searching the log for each slider. 99,999 of them were never moved, and for each the whole log is read in vain.', catches: ['search-for-each-slider'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Searching the log for each slider. And many sliders were moved more than once, so the order counts.', catches: ['search-for-each-slider', 'Undoes them from the front'] },
  ],
  random(r, size) {
    const n = size ?? r.int(1, 5), m = size ?? r.int(1, 7)
    return { sliders: r.ints(n, 0, 100), log: r.list(m, () => [r.int(0, n - 1), r.int(0, 100)]), k: size ? r.int(0, size >> 4) : r.int(0, m) }
  },
  worst: (n) => ({ sliders: range(0, n).map((i) => i % 101), log: range(0, n).map((j) => [n - 1, (j * 7) % 101]), k: 0 }),
  approaches: [{ code: { js: `
function slidersBefore(sliders, log, k) {
  const state = [...sliders];                         //@ begin
  for (let j = log.length - 1; j >= k; j--) {         //@ undo
    const [slider, before] = log[j];                  //@ undo
    state[slider] = before;                           //@ undo
  }
  return state;                                       //@ end
}
` } }],
}
