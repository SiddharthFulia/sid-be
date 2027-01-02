// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const DIGITS = [...'123456']
const CODES = DIGITS.flatMap((a) => DIGITS.flatMap((b) => DIGITS.flatMap((c) => DIGITS.map((d) => a + b + c + d))))
function lamps(code, attempt) {
  const greens = upTo(4).filter((i) => code[i] === attempt[i]), left = upTo(4).filter((i) => code[i] !== attempt[i]).map((i) => code[i]), yellows = []
  for (const i of upTo(4)) if (!greens.includes(i) && left.includes(attempt[i])) { left.splice(left.indexOf(attempt[i]), 1); yellows.push(i) }
  return { greens, yellows, green: greens.length, yellow: yellows.length }
}
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'possibleCodes',
    takes: {
      tries: { type: 'string[]', label: 'Codes you have tried', letters: '1-6', lettersSay: 'only digits from 1 to 6', least: 1, upTo: 10, most: 4 },
      green: { type: 'int[]', label: 'Green lamps for each try', min: 0, max: 4, least: 1, upTo: 10, most: 4 },
      yellow: { type: 'int[]', label: 'Yellow lamps for each try', min: 0, max: 4, least: 1, upTo: 10, most: 4 },
    },
    gives: 'string[]',
    valid: ({ tries, green, yellow }) => (tries.some((t) => t.length !== 4) ? 'Every code needs four digits.' : tries.length !== green.length || tries.length !== yellow.length ? 'Each try needs its number of green and of yellow lamps.' : green.some((g, i) => g + yellow[i] > 4) ? 'There are never more than four lamps for a try.' : undefined),
  },
  examples: [
    { in: { tries: ['4551', '2114', '5156'], green: [1, 2, 0], yellow: [2, 0, 3] }, out: ['2515', '6514'], why: 'Take 2515 and the second try, 2114. The 2 and one of the 1s are on the right wheel. The other 1 finds no partner, because 2515 has no second 1. So 2 green lamps and no yellow one.' },
    { in: { tries: ['5543'], green: [2], yellow: [2] }, out: ['3545', '4553', '5345', '5453', '5534'], why: 'All four digits are right, and two of them have changed places. Changing the two 5s would change nothing.' },
    { in: { tries: ['1122', '3344'], green: [0, 0], yellow: [4, 1] }, out: [], why: 'After the first try only 2211 is possible. But this code has neither a 3 nor a 4, so the yellow lamp of the second try cannot be true.' },
  ],
  hidden: [
    { name: 'The code itself', in: { tries: ['3625'], green: [4], yellow: [0] }, breaks: 'Leaving out codes that were tried already. With four green lamps the try is the secret code.', catches: ['Counts the green ones among the yellow again'] },
    { name: 'No lamp at all', in: { tries: ['1234'], green: [0], yellow: [0] }, breaks: 'Taking a try without lamps for one that says nothing. It leaves only codes made of 5 and 6.', catches: ['Accepts codes with more lamps as well', 'Leaves out codes with equal digits'] },
    { name: 'Four yellow lamps', in: { tries: ['1234'], green: [0], yellow: [4] }, breaks: 'Forgetting that no digit may stay on its wheel. Of the 24 orders only 9 move all four.', catches: ['Looks at the green lamps only'] },
    { name: 'Three green and a yellow one', in: { tries: ['2465'], green: [3], yellow: [1] }, breaks: 'Believing that every answer is possible. If three wheels are right, the last digit has no other wheel to be on.', catches: ['Looks at the green lamps only'] },
    { name: 'The same digit three times', in: { tries: ['1112', '3331'], green: [0, 0], yellow: [1, 1] }, breaks: 'Lighting a yellow lamp for each of the three. A single 1 in the code can be found only once.', catches: ['Lights a lamp for every equal digit'] },
    { name: 'The right wheel comes last', in: { tries: ['2242', '5525'], green: [1, 1], yellow: [0, 0] }, breaks: 'Pairing digits from left to right before the right wheels are known. Then an early 2 uses up the one that belongs to a green lamp.', catches: ['Pairs off before all green ones are known'] },
    { name: 'Four equal digits', in: { tries: ['1234', '5566', '5656'], green: [0, 2, 2], yellow: [0, 0, 0] }, breaks: 'Assuming that the digits of a code are all different. 5555 and 6666 fit as well.', catches: ['Leaves out codes with equal digits'] },
    { name: 'The same try twice', in: { tries: ['6121', '6121'], green: [2, 2], yellow: [1, 1] }, breaks: 'Mixing up the tries when one occurs again. It says nothing new and changes nothing.' },
    { name: 'The same try, other lamps', in: { tries: ['6121', '6121'], green: [2, 1], yellow: [1, 2] }, breaks: 'Joining the codes that fit one of the tries. A code has to fit all of them, and here none does.', catches: ['Accepts codes that fit one of the tries'] },
    { name: 'The last try decides', in: { tries: ['1123', '4156', '4213'], green: [1, 1, 3], yellow: [1, 1, 0] }, breaks: 'Stopping after the first tries, or joining the lists. After two tries there are many codes left, after three only a few.', catches: ['Accepts codes that fit one of the tries'] },
    { name: 'Ten tries', size: 10, make: 'random', breaks: 'Small slips that only some pairs of codes show. Ten answers usually leave one code or none.' },
    { name: 'Ten tries that say little', size: 10, make: 'worst', breaks: 'Sorting or joining the codes in a wrong order. All tries are nearly the same, so many codes stay possible.' },
  ],
  random: (r, n = r.int(1, 4)) => {
    const code = () => r.pick(CODES), secret = r.chance(0.3) ? r.pick(['1', '3', '6']).repeat(2) + r.int(1, 6) + r.int(1, 6) : code(), m = Math.min(n, 10)
    const tries = upTo(m).map(() => (r.chance(0.3) ? r.shuffle([...secret]).join('') : code())), all = tries.map((t) => lamps(secret, t)), out = { tries, green: all.map((l) => l.green), yellow: all.map((l) => l.yellow) }
    if (r.chance(0.1) && out.yellow[0] > 0) out.yellow[0]--
    return out
  },
  worst: (n) => { const tries = upTo(Math.min(n, 10)).map((i) => '1'.repeat(i % 4) + '2' + '1'.repeat(3 - (i % 4))); return { tries, green: tries.map(() => 0), yellow: tries.map(() => 0) } },
  approaches: [{ code: { js: `
function sameLamps(code, attempt, green, yellow) {
  const inCode = Array(7).fill(0), inAttempt = Array(7).fill(0);              //@ count
  let right = 0, pairs = 0;                                                   //@ count
  for (let i = 0; i < 4; i++) {                                               //@ count
    if (code[i] === attempt[i]) right++;                                      //@ count
    inCode[code[i]]++;                                                        //@ count
    inAttempt[attempt[i]]++;                                                  //@ count
  }
  for (let d = 1; d <= 6; d++) pairs += Math.min(inCode[d], inAttempt[d]);    //@ count
  return right === green && pairs - right === yellow;                         //@ count
}

function possibleCodes(tries, green, yellow) {
  let codes = [];                                                             //@ begin
  for (const a of '123456') {                                                 //@ begin
    for (const b of '123456') {                                               //@ begin
      for (const c of '123456') {                                             //@ begin
        for (const d of '123456') codes.push(a + b + c + d);                  //@ begin
      }
    }
  }
  for (let i = 0; i < tries.length; i++) {
    codes = codes.filter((code) => sameLamps(code, tries[i], green[i], yellow[i]));   //@ sieve
  }
  return codes;                                                               //@ end
}
` } }],
}
