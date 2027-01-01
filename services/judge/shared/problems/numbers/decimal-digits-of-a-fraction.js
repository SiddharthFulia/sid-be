// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const period = (b) => { let rest = 10 % b, k = 1; while (rest !== 1 && k < b) { rest = (rest * 10) % b; k++ } return k }
const longest = (n) => { for (let b = n; b > 6; b--) if (b % 2 && b % 5 && period(b) === b - 1) return b; return n }
export default {
  level: 'medium',
  call: {
    name: 'asDecimal',
    takes: {
      top: { type: 'int', label: 'Number above the line', min: 0, max: 100000, most: 99 },
      bottom: { type: 'int', label: 'Number below the line', min: 1, max: 100000, most: 99 },
    },
    gives: 'string',
  },
  examples: [
    { in: { top: 5, bottom: 22 }, out: '0.2(27)', why: 'The digits are 0.2272727 and so on. The first 2 comes only once, then 27 repeats.' },
    { in: { top: 3, bottom: 8 }, out: '0.375', why: 'After three digits nothing is left over, so this one ends.' },
    { in: { top: 12, bottom: 4 }, out: '3', why: 'A whole number, so there is no point.' },
    { in: { top: 1, bottom: 81 }, out: '0.(012345679)', why: 'The nine digits repeat right from the start. Look closely: the 8 is missing.' },
  ],
  cases: [
    { name: 'Zero above the line', in: { top: 0, bottom: 7 } },
    { name: 'Divided by one', in: { top: 41, bottom: 1 } },
    { name: 'Larger than one', in: { top: 22, bottom: 7 } },
    { name: 'The same digit twice at the start', in: { top: 1, bottom: 90 } },
    { name: 'Can be shortened', in: { top: 6, bottom: 12 } },
    { name: 'Two digits in front', in: { top: 1, bottom: 28 } },
    { name: 'Ninety-six digits repeat', in: { top: 1, bottom: 97 } },
    { name: 'Zeros inside the bracket', in: { top: 100000, bottom: 99999 } },
    { name: 'Five digits, then the end', in: { top: 99999, bottom: 100000 } },
    { name: 'More fives than twos', in: { top: 1, bottom: 75 } },
  ],
  large: [2000, 100000],
  random: (r, n) => (n ? { top: r.int(1, n), bottom: r.int(Math.ceil(n * 0.9), n) } : { top: r.int(1, 99), bottom: r.int(2, 60) }),
  worst: (n) => ({ top: 1, bottom: longest(n) }),
  approaches: [{ code: { js: `
function asDecimal(top, bottom) {
  let rest = top % bottom;                   //@ begin
  let text = String(Math.floor(top / bottom));   //@ begin
  if (rest === 0) return text;
  let [a, b] = [bottom, rest];
  while (b > 0) [a, b] = [b, a % b];
  rest /= a;
  bottom /= a;
  let other = bottom, twos = 0, fives = 0;
  while (other % 2 === 0) { other /= 2; twos++; }   //@ take
  while (other % 5 === 0) { other /= 5; fives++; }   //@ take
  text += ".";
  const ahead = Math.max(twos, fives);       //@ ahead
  for (let i = 0; i < ahead; i++) {
    text += Math.floor((rest * 10) / bottom);   //@ front
    rest = (rest * 10) % bottom;             //@ front
  }
  if (other === 1) return text;              //@ end
  const first = rest;                        //@ open
  text += "(";                               //@ open
  do {
    text += Math.floor((rest * 10) / bottom);   //@ round
    rest = (rest * 10) % bottom;             //@ round
  } while (rest !== first);
  return text + ")";                         //@ end
}
` } }],
}
