// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'placesOfMelody',
    takes: {
      tune: { type: 'int[]', label: 'Notes of the tune', min: -1000000, max: 1000000, least: 1, upTo: 200000, most: 10 },
      melody: { type: 'int[]', label: 'Notes of the melody', min: -1000000, max: 1000000, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { tune: [5, 7, 6, 8, 7, 9, 3, 5, 4], melody: [2, 4, 3, 5] }, out: [0, 2], why: 'From place 0 stand 5, 7, 6, 8, all 3 higher than the melody. From place 2 stand 6, 8, 7, 9, all 4 higher. The notes 2, 4, 3, 5 themselves occur nowhere.' },
    { in: { tune: [60, 62, 65, 67], melody: [60, 62, 64] }, out: [], why: 'Both begin with 60 and 62, but then the tune goes up by 3 and the melody by 2. From 62 on, the first step is already too large.' },
    { in: { tune: [4, 4, 1], melody: [7] }, out: [0, 1, 2], why: 'A single note takes no step at all. So it can be moved onto every note of the tune.' },
  ],
  hidden: [
    { name: 'A melody of one note', in: { tune: [3, -2, 3, 3], melody: [8] }, breaks: 'Searching for a row without any steps and finding nothing. One note can be moved onto each of the four.', catches: ['Finds no place for a single note'] },
    { name: 'More melody than tune', in: { tune: [4], melody: [4, 5, 7] }, breaks: 'Reading notes behind the end. A tune of one note cannot hold three, so the list is empty.' },
    { name: 'The same note again and again', in: { tune: [4, 4, 4, 4], melody: [9, 9] }, breaks: 'Taking a step of 0 for a step that is missing. Playing a key twice is a step like any other.', catches: ['Compares the notes themselves', 'Goes on behind a hit'] },
    { name: 'Two melodies share notes', in: { tune: [1, 3, 1, 3, 1, 3], melody: [6, 8, 6, 8] }, breaks: 'Going on behind a hit. The second melody begins with the last two notes of the first one.', catches: ['Goes on behind a hit'] },
    { name: 'The same way, but not as far', in: { tune: [2, 5, 1, 3, 2], melody: [4, 6, 5] }, breaks: 'Looking only whether it goes up or down. 2, 5, 1 goes up and down too, but by 3 and 4 and not by 2 and 1.', catches: ['Looks only at up and down'] },
    { name: 'A beginning inside a failed one', in: { tune: [0, 1, 2, 3, 5], melody: [0, 1, 2, 4] }, breaks: 'Starting over when a step does not fit. The melody begins on the second note, in the middle of the first attempt.', catches: ['Starts over when a step fails'] },
    { name: 'A large step at the front', in: { tune: [0, 12, 15], melody: [0, 2, 5] }, breaks: 'Writing the steps as a text and searching there. “2,3” stands inside “12,3”, but a step of 12 is none of 2.', catches: ['Searches the steps as a text'] },
    { name: 'A large step at the end', in: { tune: [0, 1, 14], melody: [5, 6, 7] }, breaks: 'Searching “1,1” in “1,13”. As a text it is there, but a step of 13 is not a step of 1.', catches: ['Searches the steps as a text'] },
    { name: 'The first and the last place', in: { tune: [6, 9, 2, 5], melody: [1, 4] }, breaks: 'A loop that begins or ends one place off. The melody is played by the first two notes and by the last two.', catches: ['Stops one place too early'] },
    { name: 'Smallest and largest notes', in: { tune: [-1000000, 1000000, -1000000], melody: [-1000000, 1000000] }, breaks: 'Adding 1,000,000 to every step so that none is negative. The second step is -2,000,000 and stays below 0.', catches: ['Searches the steps as a text'] },
    { name: 'Long tune, short melody', size: 200000, make: (r, n) => { let note = 0; return { tune: range(0, n).map(() => (note += r.pick([1, -1]))), melody: [7, 8, 7, 8, 7] } }, breaks: 'Losing a place after a hit or after a failure. The melody is played about 12,500 times, often several times in each other.', catches: ['Goes on behind a hit', 'Starts over when a step fails'] },
    { name: 'Largest size, one note only', size: 200000, make: 'worst', want: ({ tune, melody }) => range(0, tune.length - melody.length + 1), breaks: 'Comparing note by note at every place. All of them fit, so each one is read to the end: 10 billion comparisons.', catches: ['try-every-place', 'Goes on behind a hit'] },
    { name: 'Largest size, wrong at the last note', size: 200000, make: (r, n) => ({ tune: Array(n).fill(-5), melody: [...Array((n >> 1) - 1).fill(0), 1] }), want: () => [], breaks: 'Comparing note by note at every place. Each attempt goes well for 99,999 notes and fails at the last one.', catches: ['try-every-place'] },
    { name: 'Largest size, two notes in turn', size: 200000, make: (r, n) => ({ tune: range(0, n).map((i) => (i % 2) * 7), melody: range(0, n >> 1).map((i) => 3 + (i % 2) * 7) }), want: ({ tune, melody }) => range(0, tune.length - melody.length + 1).filter((i) => i % 2 === 0), breaks: 'Comparing note by note at every place. Every second place is a hit and has to be read to its end.', catches: ['try-every-place'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Comparing the notes themselves. The melody comes from the tune, but it was moved to another height.', catches: ['Compares the notes themselves'] },
  ],
  random(r, n = r.int(1, 10)) {
    const big = n > 10, round = Array.from({ length: big ? n : r.int(1, 3) }, () => r.int(big ? -9 : -2, big ? 9 : 2)), tune = [r.int(0, 9)]
    while (tune.length < n) tune.push(tune.at(-1) + (r.chance(big ? 0 : 0.15) ? r.int(-3, 12) : round[tune.length % round.length]))
    const m = big ? n >> 1 : r.int(1, Math.min(n + 1, 5)), from = r.int(0, Math.max(0, n - m)), up = r.chance(0.2) ? 0 : r.int(-9, 9), melody = tune.slice(from, from + m).map((x) => x + up)
    while (melody.length < m) melody.push(r.int(0, 9))
    if (!big && m > 1 && r.chance(0.25)) melody[r.int(1, m - 1)] += r.pick([-1, 1, 2])
    return { tune, melody }
  },
  worst: (n) => ({ tune: Array(n).fill(0), melody: Array(Math.max(1, n >> 1)).fill(5) }),
  approaches: [{ code: { js: `
function placesOfMelody(tune, melody) {
  const m = melody.length - 1, places = [], want = [];
  if (m === 0) return tune.map((_, i) => i);             //@ single
  for (let i = 0; i < m; i++) want.push(melody[i + 1] - melody[i]);   //@ steps
  const back = new Array(m).fill(0);
  for (let i = 1, k = 0; i < m; i++) {                   //@ table
    while (k > 0 && want[i] !== want[k]) k = back[k - 1];      //@ table
    if (want[i] === want[k]) k++;                        //@ table
    back[i] = k;                                         //@ table
  }
  for (let i = 1, k = 0; i < tune.length; i++) {         //@ read
    const step = tune[i] - tune[i - 1];                  //@ read
    while (k > 0 && (k === m || step !== want[k])) {     //@ read
      k = back[k - 1];                                   //@ back
    }
    if (step === want[k]) {                              //@ read
      k++;                                               //@ fits
    }
    if (k === m) {                                       //@ read
      places.push(i - m);                                //@ found
    }
  }
  return places;                                         //@ end
}
` } }],
}
