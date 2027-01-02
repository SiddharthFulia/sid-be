// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'switchLights',
    takes: {
      lit: { type: 'long', label: 'Lights at the start', min: 0, max: 4294967295, most: 255 },
      steps: { type: 'int[][]', label: 'Steps [what, room]', min: 0, max: 31, least: 1, upTo: 100000, most: 8, width: 2 },
    },
    gives: 'long[]',
    valid: ({ steps }) => (steps.some((s) => s.length !== 2 || s[0] > 3) ? 'A step is [what, room], and what is 0, 1, 2 or 3.' : undefined),
  },
  examples: [
    { in: { lit: 37, steps: [[1, 3], [0, 2], [2, 5], [0, 5], [3, 3], [1, 0]] }, out: [45, 41, 9, 9, 1, 9], why: 'At first light is on in the rooms 5, 2 and 0: 32 + 4 + 1. Room 3 adds 8, room 2 takes away 4, and the button in room 5 takes away 32. Then room 5 is switched off although it is dark, and room 0 is switched on although there is light. Neither changes anything.' },
    { in: { lit: 0, steps: [[2, 7], [2, 7], [3, 7]] }, out: [128, 0, 0], why: 'Pressing the button twice brings back what was there before.' },
    { in: { lit: 255, steps: [[3, 6], [0, 0], [3, 0]] }, out: [1, 254, 0], why: 'In all eight rooms from 0 to 7 there is light. The first question does not change that.' },
  ],
  hidden: [
    { name: 'One question, all dark', in: { lit: 0, steps: [[3, 0]] }, breaks: 'Answering with the number of the room or with a text. In a dark hotel the answer to a question is the number 0.' },
    { name: 'Switched on twice', in: { lit: 64, steps: [[1, 6], [1, 2], [1, 2]] }, breaks: 'Adding what the room counts without looking. The light in room 6 is on already, and adding 64 once more moves it to room 7.', catches: ['Adds and takes away without looking'] },
    { name: 'Switched off twice', in: { lit: 20, steps: [[0, 4], [0, 4], [0, 1]] }, breaks: 'Switching off with XOR. That is right the first time and switches the light on again the second time.', catches: ['Switches off with XOR', 'Adds and takes away without looking'] },
    { name: 'The first room', in: { lit: 6, steps: [[2, 0], [3, 0], [0, 0], [3, 1]] }, breaks: 'Counting the rooms from 1. Room 0 counts 1, which is a one that has not been moved at all.', catches: ['Counts the rooms from 1'] },
    { name: 'The button turns the light off', in: { lit: 12, steps: [[2, 3], [2, 2], [2, 3]] }, breaks: 'A button that only switches on. Here it finds light twice and has to put it out.', catches: ['The button only switches on'] },
    { name: 'A question about a high room', in: { lit: 80, steps: [[3, 6], [3, 5], [3, 4]] }, breaks: 'Comparing the AND with 1. In room 6 it gives 64, which means yes as well.', catches: ['Compares the AND with 1'] },
    { name: 'The last room', in: { lit: 512, steps: [[1, 31], [3, 31], [0, 9], [2, 31]] }, breaks: 'Keeping the number in 32 bits with a sign. Light in room 31 then makes it −2,147,483,648.', catches: ['Lets room 31 become a minus sign', 'Compares the AND with 1'] },
    { name: 'Light everywhere', in: { lit: 4294967295, steps: [[0, 30], [1, 30], [0, 31], [0, 0], [3, 31]] }, breaks: 'Switching off a room and losing the top half, or turning the number negative: with light everywhere all 32 places are ones.', catches: ['Lets room 31 become a minus sign'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Any one of the four formulas that is wrong only now and then. All rooms and all kinds of steps come thousands of times.', catches: ['Adds and takes away without looking', 'Switches off with XOR', 'Counts the rooms from 1', 'Compares the AND with 1', 'Lets room 31 become a minus sign', 'The button only switches on'] },
    { name: 'Largest size, only the last room', size: 100000, make: (r, n) => ({ lit: 4294967295, steps: r.list(n, (i) => [i % 2 ? 1 : 0, 31]) }), want: ({ steps }) => steps.map(([what]) => (what ? 4294967295 : 2147483647)), breaks: 'The sign once more: after every second step all 32 lights are on, and a signed 32-bit number calls that −1.', catches: ['Lets room 31 become a minus sign'] },
  ],
  random: (r, n) => {
    const top = n ? 31 : 7, lit = r.int(0, 2 ** (top + 1) - 1)
    return { lit, steps: r.list(n || r.int(1, 7), () => [r.int(0, 3), n || r.chance(0.5) ? r.int(0, top) : r.int(0, 2)]) }
  },
  worst: (n) => ({ lit: 2863311530, steps: Array.from({ length: n }, (_, i) => [2, i % 32]) }),
  approaches: [{ code: { js: `
function switchLights(lit, steps) {
  const log = [];                         //@ begin
  for (const [what, room] of steps) {
    const mask = 1 << room;               //@ look
    if (what === 3) {
      log.push((lit >>> room) & 1);       //@ ask
      continue;
    }
    if (what === 1) lit |= mask;          //@ on
    else if (what === 0) lit &= ~mask;    //@ off
    else lit ^= mask;                     //@ turn
    log.push(lit >>> 0);                  //@ write
  }
  return log;                             //@ end
}
` } }],
}
