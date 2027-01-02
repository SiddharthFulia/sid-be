// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOD = 1000000007
const BILLION = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const times = (b, k) => range(0, k).reduce((p) => (p * BigInt(b)) % BigInt(MOD), 1n)
const wordOf = (line) => line.split(' ')[0]
const numberOf = (line) => Number(line.split(' ')[1] ?? 0)
function problemIn(program) {
  let open = 0
  for (const line of program) {
    if (!/^(step|end|loop (0|[1-9]\d{0,9})|break [1-9]\d{0,5})$/.test(line)) return `“${line.slice(0, 20)}” is no command. There are step, loop r, break k and end.`
    if (wordOf(line) === 'loop' && numberOf(line) > BILLION) return 'A loop has at most 1,000,000,000 rounds.'
    if (wordOf(line) === 'break' && numberOf(line) > 100000) return 'A break leaves at most 100,000 loops.'
    open += { loop: 1, end: -1 }[wordOf(line)] ?? 0
    if (open < 0) return 'An end stands where no loop is open.'
  }
  return open ? 'Each loop needs its end.' : undefined
}
function script(r, n, { rounds, stop = 0, leave = 0.1, none = 0 }) {
  const out = []
  for (let open = 0; out.length < n;) {
    const left = n - out.length, dice = r.int(1, 100)
    if (open === left || (open && dice > 82)) { out.push('end'); open-- } else if (left >= open + 2 && dice > 52) { out.push(`loop ${r.chance(none) ? 0 : rounds()}`); open++ } else if ((open || r.chance(stop)) && r.chance(leave)) out.push(`break ${r.chance(0.6) ? 1 : r.int(1, Math.max(1, Math.min(open + (r.chance(stop) ? 1 : 0), 4)))}`)
    else out.push('step')
  }
  return out
}
export default {
  level: 'hard',
  sections: ['strings'],
  call: {
    name: 'stepsWalked',
    takes: { program: { type: 'string[]', label: 'Commands', least: 1, upTo: 100000, most: 12 } },
    gives: 'int',
    valid: ({ program }) => problemIn(program),
  },
  examples: [
    { in: { program: ['loop 3', 'step', 'loop 5', 'step', 'break 1', 'step', 'end', 'step', 'end'] }, out: 9, why: 'The inner loop is left in its first round, after one step. So a round of the outer loop has three steps, one before the inner loop, one in it and one behind it. Three rounds make 9.' },
    { in: { program: ['loop 4', 'step', 'loop 2', 'step', 'step', 'break 2', 'end', 'step', 'end', 'step'] }, out: 4, why: 'After three steps the break leaves both loops. The robot goes on behind the last end, and there is one more step.' },
    { in: { program: ['loop 2', 'step', 'loop 0', 'break 2', 'end', 'end'] }, out: 2, why: 'The inner loop has no round, so its break is never reached. The outer loop does both of its rounds.' },
    { in: { program: ['step', 'break 1', 'step'] }, out: 1, why: 'The robot is in no loop, so the break stops the program after the first step.' },
  ],
  hidden: [
    { name: 'One single step', in: { program: ['step'] }, breaks: 'Adding up only when a loop ends. There is no loop here, and the robot still goes one step.' },
    { name: 'Two loops left at once', in: { program: ['loop 4', 'loop 3', 'step', 'break 2', 'end', 'step', 'end', 'step'] }, breaks: 'Leaving only the innermost loop. The break ends the outer one as well, so there are 2 steps and not 9.', catches: ['Leaves only the innermost loop'] },
    { name: 'The end of another loop', in: { program: ['loop 5', 'step', 'break 1', 'loop 2', 'step', 'end', 'step', 'end', 'step'] }, breaks: 'Going on behind the next end after a break. That one closes the loop in line 4, which the robot never enters.', catches: ['Goes on behind the next end'] },
    { name: 'A break in a loop without rounds', in: { program: ['loop 3', 'step', 'loop 0', 'step', 'break 2', 'end', 'step', 'end'] }, breaks: 'Obeying a break that is never reached. The inner loop has no round, so the outer one does all three of its own.', catches: ['Obeys a break in a loop of 0 rounds', 'Does a loop of 0 rounds once'] },
    { name: 'A loop inside a loop without rounds', in: { program: ['loop 2', 'step', 'loop 0', 'loop 5', 'end', 'break 2', 'step', 'end', 'step', 'end'] }, breaks: 'Jumping to the first end that comes. It closes the loop in line 4, and then the break behind it would count although it is never reached.', catches: ['Goes on behind the next end', 'Obeys a break in a loop of 0 rounds'] },
    { name: 'More than are open', in: { program: ['loop 2', 'loop 2', 'step', 'break 100000', 'end', 'end', 'step'] }, breaks: 'Leaving both loops and going on. Only two are open and 100,000 are to be left, so the program stops after one step.', catches: ['Goes on when too few loops are open'] },
    { name: 'One break behind another', in: { program: ['loop 2', 'loop 3', 'step', 'break 1', 'break 2', 'end', 'step', 'end'] }, breaks: 'Reading on after a break. The second one is never reached, so the outer loop keeps its two rounds.', catches: ['Does the other rounds all the same'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Whatever goes wrong only when many loops and breaks come together, and running the rounds one by one.', catches: ['run-it', 'Takes no notice of break', 'Goes on behind the next end', 'Multiplies numbers that do not fit'] },
    { name: 'Largest size, all in each other', size: 100000, make: 'worst', want: ({ program }) => { const h = (program.length - 1) >> 1; return Number((times(BILLION, h) + BigInt(program.length - 2 * h - 1)) % BigInt(MOD)) }, breaks: 'A function that calls itself for every loop. 49,999 loops lie in each other here.', catches: ['run-it'] },
    { name: 'Largest size, out of all at once', size: 100000, make: (r, n) => { const h = (n - 2) >> 1; return { program: [...Array(h).fill('loop 999999999'), 'step', `break ${h}`, ...Array(h).fill('end'), ...Array(n - 2 * h - 2).fill('step')] } }, want: ({ program }) => program.filter((line) => line === 'step').length, breaks: 'Leaving one loop too few. All 49,999 are left at once, each of them in its first round.', catches: ['Leaves only the innermost loop', 'Takes no notice of break'] },
    { name: 'Largest size, every loop has a break', size: 100000, make: (r, n) => ({ program: [...range(0, Math.floor(n / 5)).flatMap(() => [`loop ${r.int(1, BILLION)}`, 'step', 'break 1', 'step', 'end']), ...Array(n % 5).fill('step')] }), want: ({ program }) => Math.floor(program.length / 5) + (program.length % 5), breaks: 'Skipping the rest of the round and then doing the next one all the same. Each of these 20,000 loops is done once.', catches: ['Does the other rounds all the same', 'Takes no notice of break'] },
    { name: 'Largest size, long loops in a row', size: 100000, make: (r, n) => ({ program: [...range(0, Math.floor(n / 8)).flatMap(() => [`loop ${r.int(1, BILLION)}`, 'step', `loop ${r.int(1, BILLION)}`, 'step', 'step', 'end', 'step', 'end']), ...Array(n % 8).fill('step')] }), breaks: 'Going through the rounds, or a product that loses its last digits. Each of these 12,500 pairs multiplies two long numbers.', catches: ['run-it', 'Multiplies numbers that do not fit'] },
    { name: 'Rounds close to a billion', size: BILLION, make: (r, n) => ({ program: [`loop ${n - 1}`, `loop ${n - 2}`, 'step', 'end', 'step', 'end'] }), breaks: 'Multiplying first and taking the remainder later in a type that is too small. The product has 18 digits.', catches: ['Multiplies numbers that do not fit', 'run-it'] },
    { name: 'Empty loops', size: BILLION, make: (r, n) => ({ program: [`loop ${n}`, `loop ${n}`, 'end', 'end', 'loop 0', 'step', 'end', 'step'] }), breaks: 'Running the rounds one by one. The first two loops hold nothing, and yet there would be a billion billion rounds to go through.', catches: ['run-it'] },
  ],
  random: (r, n = r.int(1, 12)) => ({ program: n > 12 ? script(r, n, { rounds: () => r.int(1, BILLION), leave: 0.04 }) : script(r, n, { rounds: () => r.int(1, 4), stop: 0.15, leave: r.pick([0.1, 0.4]), none: 0.15 }) }),
  worst: (n) => { const h = (n - 1) >> 1; return { program: [...Array(h).fill('loop 1000000000'), 'step', ...Array(h).fill('end'), ...Array(n - 2 * h - 1).fill('step')] } },
  approaches: [{ code: { js: `
const MOD = 1000000007;

// A product of two remainders is too large for a number, so b goes in two halves.
function mul(a, b) {
  return (((a * (b >>> 16)) % MOD) * 65536 + a * (b & 65535)) % MOD;
}

function stepsWalked(program) {
  const rounds = [1];                                  //@ begin
  const steps = [0];                                   //@ begin
  let skip = 0;                                        //@ begin
  for (const line of program) {
    const [word, number] = line.split(" ");
    if (skip) {
      if (word === "loop") skip++;                     //@ skip
      if (word === "end") skip--;                      //@ skip
    } else if (word === "step") {
      steps[steps.length - 1]++;                       //@ step
    } else if (word === "loop") {
      if (Number(number) === 0) {
        skip = 1;                                      //@ none
      } else {
        rounds.push(Number(number));                   //@ open
        steps.push(0);                                 //@ open
      }
    } else if (word === "end") {
      const body = mul(steps.pop() % MOD, rounds.pop());   //@ close
      steps[steps.length - 1] = (steps.at(-1) + body) % MOD;   //@ close
    } else {
      const loops = Math.min(Number(number), steps.length - 1);
      for (let i = 0; i < loops; i++) {
        rounds.pop();                                  //@ leave
        const body = steps.pop();                      //@ leave
        steps[steps.length - 1] = (steps.at(-1) + body) % MOD;   //@ leave
      }
      if (Number(number) > loops) break;               //@ stop
      skip = loops;                                    //@ skipped
    }
  }
  return steps[0] % MOD;                               //@ end
}
` } }],
}
