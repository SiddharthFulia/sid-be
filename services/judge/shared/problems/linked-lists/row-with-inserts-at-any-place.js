// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
function cutting(r, n, grow, cut, front, highest = 1000000000) {
  let long = 0
  return { steps: range(0, n).map(() => {
    const dice = r.int(1, 1000) / 1000
    if (!long || dice <= grow) return [1, r.int(0, front === 1 ? long++ : Math.ceil(long++ * front)), r.int(1, highest)]
    if (dice <= grow + cut) return [2, r.int(0, --long), 0]
    return [3, r.int(0, long - 1), 0]
  }) }
}
export default {
  level: 'very hard',
  sections: ['offline-methods', 'design'],
  call: {
    name: 'scenesAt',
    takes: { steps: { type: 'int[][]', label: 'Steps (kind, place, scene)', min: 0, max: 1000000000, least: 1, upTo: 250000, most: 12 } },
    gives: 'int[]',
    valid({ steps }) {
      let long = 0
      for (const step of steps) {
        if (step.length !== 3) return 'Every step has three numbers: kind, place and scene.'
        const [kind, place, scene] = step
        if (kind < 1 || kind > 3) return 'There are only the kinds 1, 2 and 3.'
        if (kind === 1 ? place > long : place >= long) return `The film has only ${some(long, 'scene')} at that moment.`
        if (kind !== 1 && scene !== 0) return 'In steps of kind 2 and 3 the third number is 0.'
        if (kind !== 3) long += kind === 1 ? 1 : -1
      }
    },
  },
  examples: [
    { in: { steps: [[1, 0, 7], [1, 0, 4], [1, 2, 9], [1, 1, 5], [3, 2, 0], [1, 3, 8], [2, 3, 0], [3, 3, 0], [1, 4, 6], [2, 0, 0], [3, 1, 0]] }, out: [7, 9, 7], why: 'After four steps the film is 4, 5, 7, 9, and the 7 stands at place 2. The 8 comes in before the 9 and is taken out again. In the end the film is 5, 7, 9, 6.' },
    { in: { steps: [[1, 0, 6], [2, 0, 0], [1, 0, 2], [1, 1, 2], [3, 0, 0]] }, out: [2], why: 'The film is empty once in between. Then scene 2 is put in twice.' },
  ],
  hidden: [
    { name: 'A single scene', in: { steps: [[1, 0, 7]] }, breaks: 'Expecting at least one question. The answer is an empty list.' },
    { name: 'Empty and full again', in: { steps: [[1, 0, 6], [1, 1, 8], [2, 0, 0], [2, 0, 0], [1, 0, 3], [1, 0, 9], [3, 1, 0], [3, 0, 0]] }, breaks: 'Losing the way in when the film has become empty.', catches: ['Puts the scene behind the place'] },
    { name: 'Always at the front', in: { steps: [...range(1, 8).map((x) => [1, 0, x]), [3, 0, 0], [3, 3, 0], [3, 5, 0], [3, 6, 0]] }, breaks: 'Mixing up the two halves of an array that was split. The film is 7, 6, 5 and so on down to 1.', catches: ['Puts the new half in front', 'Loses a scene when it splits'] },
    { name: 'Always at the end', in: { steps: [...range(0, 7).map((i) => [1, i, 10 + i]), [3, 6, 0], [3, 2, 0], [3, 4, 0], [3, 0, 0]] }, breaks: 'Looking for a place behind the last scene. It is allowed for an insert, and the film is not empty.', catches: ['Loses a scene when it splits'] },
    { name: 'The same number again and again', in: { steps: [[1, 0, 5], [1, 1, 2], [1, 2, 5], [1, 3, 8], [1, 4, 5], [2, 2, 0], [3, 0, 0], [3, 1, 0], [3, 2, 0], [3, 3, 0]] }, breaks: 'Looking for the number and not for the place. There are three scenes 5, and the middle one has to go.', catches: ['Takes out the first scene with this number'] },
    { name: 'The first ones all go', in: { steps: [...range(0, 6).map((i) => [1, i, i + 1]), [2, 0, 0], [2, 0, 0], [3, 0, 0], [1, 0, 9], [3, 0, 0], [3, 1, 0]] }, breaks: 'Reading from an array that has become empty. After two steps nothing is left in the first one if arrays hold two or three scenes.', catches: ['Stops one too early when it asks'] },
    { name: 'Scene 0 and the largest number', in: { steps: [[1, 0, 1000000000], [1, 0, 0], [3, 1, 0], [3, 0, 0], [2, 0, 0], [3, 0, 0]] }, breaks: 'Taking 0 for an empty place, or answering only when all steps are done.', catches: ['Looks up all answers at the end'] },
    { name: 'Forty thousand steps of all kinds', size: 40000, make: (r, n) => cutting(r, n, 0.55, 0.2, 1, 9), breaks: 'Small slips that need many splits. The film grows to 14,000 scenes.', catches: ['Loses a scene when it splits', 'Puts the new half in front', 'Stops one too early when it asks', 'Takes out the first scene with this number'] },
    { name: 'Largest size, always at the front', size: 250000, make: 'worst', breaks: 'One array, or arrays that are never split. Each of 245,000 inserts moves the whole film.', catches: ['one-array: js, python, cpp'], near: ['one-array: java'] },
    { name: 'Largest size, all near the front', size: 250000, make: (r, n) => cutting(r, n, 0.96, 0.01, 0.05), breaks: 'Splitting only once, or into fixed arrays. All inserts go to the first twentieth of the film.', catches: ['one-array: js, python, cpp', 'Loses a scene when it splits', 'Puts the new half in front'], near: ['one-array: java'] },
    { name: 'Largest size, as many in as out', size: 250000, make: (r, n) => cutting(r, n, 0.35, 0.33, 1, 60), breaks: 'Arrays that run empty. Scenes come and go all over the film, and it stays short.', catches: ['Stops one too early when it asks', 'Takes out the first scene with this number'] },
  ],
  random(r, n = r.int(5, 12)) {
    return cutting(r, n, r.pick([0.45, 0.65]), 0.2, 1, r.pick([3, 9]))
  },
  worst: (n) => ({ steps: range(0, n).map((i) => (i < Math.ceil(n * 0.98) ? [1, 0, i] : [3, Math.ceil(n * 0.98) - 1 - (i % 3), 0])) }),
  approaches: [{ code: { js: `
function scenesAt(steps) {
  const n = steps.length;
  const limit = n > 100 ? 8 * Math.floor(Math.sqrt(n)) : 4;   //@ begin
  let blocks = [[]];                                //@ begin
  const answers = [];                               //@ begin
  for (let [kind, place, scene] of steps) {
    let b = 0;
    if (kind === 1) {
      while (place > blocks[b].length) {
        place -= blocks[b++].length;                //@ hop
      }
      blocks[b].splice(place, 0, scene);            //@ put
      if (blocks[b].length > limit) {
        const film = blocks.flat(), half = limit >> 1;   //@ glue
        blocks = [];                                //@ cut
        for (let i = 0; i < film.length; i += half) blocks.push(film.slice(i, i + half));   //@ cut
      }
    } else {
      while (place >= blocks[b].length) {
        place -= blocks[b++].length;                //@ skip
      }
      if (kind === 2) blocks[b].splice(place, 1);   //@ take
      else answers.push(blocks[b][place]);          //@ ask
    }
  }
  return answers;                                   //@ done
}
` } }],
}
