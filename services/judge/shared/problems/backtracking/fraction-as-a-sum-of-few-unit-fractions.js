// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function isRight(got, want, a, b) {
  if (!Array.isArray(got) || got.length !== want.length || got.some((x, i) => !Number.isSafeInteger(x) || x < 2 || (i && x <= got[i - 1]))) return false
  if (got.at(-1) !== want.at(-1)) return false
  let p = 0n, q = 1n
  for (const x of got.map(BigInt)) { p = p * x + q; q *= x }
  return p * BigInt(b) === q * BigInt(a)
}
export default {
  level: 'very hard',
  sections: ['numbers', 'number-theory'],
  call: {
    name: 'fewestSpoons',
    takes: {
      a: { type: 'int', label: 'Number above the line', min: 1, max: 299, most: 60 },
      b: { type: 'int', label: 'Number below the line', min: 2, max: 300, most: 60 },
    },
    gives: 'int[]',
    valid: ({ a, b }) => (a >= b ? 'It has to be less than a whole cup, so a has to be smaller than b.' : undefined),
  },
  same: (got, want, { a, b }) => isRight(got, want, a, b),
  examples: [
    { in: { a: 3, b: 7 }, out: [4, 7, 28], why: '1/4 + 1/7 + 1/28 = 12/28 = 3/7. Two spoons cannot do it. 1/3 + 1/11 + 1/231 has three as well, but 1/231 is smaller than 1/28. And 1/7 is there only once.' },
    { in: { a: 3, b: 13 }, out: [6, 26, 39], why: '13 + 3 + 2 = 18 parts out of 78 make 3/13. With three spoons, the smallest cannot be larger than 1/39.' },
    { in: { a: 4, b: 12 }, out: [3], why: '4/12 is 1/3, and there is a spoon for that.' },
  ],
  hidden: [
    { name: 'One spoon', in: { a: 1, b: 2 }, breaks: 'Beginning with two spoons. 1/2 is a spoon of its own.' },
    { name: 'Two ninths', in: { a: 2, b: 9 }, breaks: 'Taking the same spoon twice. 1/9 + 1/9 is not allowed, but 1/6 + 1/18 is as much and needs two spoons as well.', catches: ['Uses a spoon twice'] },
    { name: 'A spoon in disguise', in: { a: 9, b: 36 }, breaks: 'Not shortening the fraction. 9/36 is 1/4, one spoon, and nothing has to be searched.', catches: ['Does not shorten the fraction'] },
    { name: 'The next one is not the largest', in: { a: 17, b: 24 }, breaks: 'Taking the largest spoon that fits. 1/2 + 1/5 + 1/120 works, but 1/3 + 1/4 + 1/8 has a larger smallest spoon.', catches: ['Always takes the largest spoon that fits', 'Begins with the largest spoon that fits', 'Looks one spoon too short'] },
    { name: 'Three of nearly one size', in: { a: 7, b: 15 }, breaks: 'A mark that is too tight. The first spoon may be as small as a third of what is missing, and 1/5 + 1/6 + 1/10 needs nearly all of that.', catches: ['Looks one spoon too short'] },
    { name: 'Three of nearly one size, smaller', in: { a: 11, b: 35 }, breaks: 'The same with 1/7 + 1/10 + 1/14. Whoever begins with at least half of 11/35 finds only ways with a smaller last spoon.', catches: ['Looks one spoon too short', 'Begins with the largest spoon that fits'] },
    { name: 'Two ways with the same first spoon', in: { a: 5, b: 23 }, breaks: 'Being content with the first way of three spoons.', catches: ['Is content with the first way'] },
    { name: 'Five spoons for a small fraction', in: { a: 16, b: 17 }, breaks: 'Stopping after three or four spoons. 16/17 is the first fraction that needs five.', catches: ['Always takes the largest spoon that fits'] },
    { name: 'One tiny spoon is needed', in: { a: 26, b: 53 }, breaks: 'Believing that no number gets above 10,000. With four spoons the smallest one is 1/11,130 at best.', catches: ['Looks only at spoons down to 1/10,000'] },
    { name: 'Just above 10,000', in: { a: 34, b: 53 }, breaks: 'The same with 1/10,494. Whoever stops before it needs a fifth spoon.', catches: ['Looks only at spoons down to 1/10,000'] },
    { name: 'The smallest spoon of all', make: () => ({ a: 195, b: 269 }), want: () => [2, 5, 41, 1935, 42682230], breaks: 'A table of all spoons, or a limit for them. The fifth spoon here is 1/42,682,230, and with five spoons there is no other way.', catches: ['Looks only at spoons down to 1/10,000'] },
    { name: 'The most work for the plain way', make: () => ({ a: 13, b: 281 }), breaks: 'Collecting all sums of four spoons and choosing at the end. That makes 19 million calls here.', catches: ['all-sums: python, js', 'Always takes the largest spoon that fits'], near: ['all-sums: java, cpp'] },
    { name: 'The most work with both marks', make: () => ({ a: 65, b: 269 }), breaks: 'Small wastes in the innermost loop. Of all fractions up to 300 this one takes the most steps, even if both marks are used.', catches: ['Always takes the largest spoon that fits'], near: ['all-sums'] },
    { name: 'Six spoons', make: () => ({ a: 228, b: 257 }), breaks: 'Frames that are too narrow. Here six spoons are needed, and the first five leave only few fractions to look at.', catches: ['Always takes the largest spoon that fits'], near: ['all-sums'] },
    { name: 'The largest fraction', make: () => ({ a: 299, b: 300 }), breaks: 'Taking 1/2, 1/3 and 1/7 and then being left with almost nothing, which only very small spoons can fill.', catches: ['Always takes the largest spoon that fits'] },
  ],
  random: (r) => {
    const b = r.int(3, 32), a = r.int(r.chance(0.8) ? 2 : 1, b - 1)
    return r.chance(0.15) && b <= 20 ? { a: 2 * a, b: 2 * b } : { a, b }
  },
  approaches: [{ code: { js: `
function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

function fewestSpoons(a, b) {
  const g = gcd(a, b);                                    //@ short
  if (a === g) return [b / g];                            //@ single
  let best = [];
  let limit = 0;   // the largest number that would still be better than best

  function lastTwo(p, q, last, taken) {
    let high = Math.floor((2 * q - 1) / p);               //@ two
    if (best.length) high = Math.min(high, limit - 1);
    for (let x = high; x > last; x--) {
      const left = p * x - q, whole = q * x;              //@ two
      if (left <= 0 || (best.length && left * limit < whole)) return;
      if (whole % left === 0) {
        best = [...taken, x, whole / left];               //@ fits
        limit = whole / left - 1;                         //@ fits
        return;
      }
    }
  }

  // p/q is missing, and parts spoons smaller than 1/last have to fill it
  function seek(p, q, last, parts, taken) {
    if (parts === 2) {
      lastTwo(p, q, last, taken);
      return;
    }
    for (let x = Math.floor((parts * q - 1) / p); ; x--) {
      if (best.length) x = Math.min(x, limit - parts + 1);
      const left = p * x - q, whole = q * x;
      if (x <= last || left <= 0) return;                 //@ close
      if (best.length && left * limit < (parts - 1) * whole) return;   //@ close
      const g = gcd(left, whole);                         //@ take
      seek(left / g, whole / g, x, parts - 1, [...taken, x]);   //@ take
    }
  }

  for (let parts = 2; best.length === 0; parts++) {
    seek(a / g, b / g, 1, parts, []);                     //@ grow
  }
  return best;                                            //@ end
}
` } }],
}
