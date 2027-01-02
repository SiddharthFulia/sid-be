// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const slipsOf = (people) => people.slice(1).map((name, i) => [people[i], name])
const nameOf = (i) => `parcel${[17576, 676, 26, 1].map((k) => String.fromCharCode(97 + (Math.floor(i / k) % 26))).join('')}`
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'parcelHolder',
    takes: { slips: { type: 'string[][]', label: 'Slips: who gave it, who got it', least: 1, upTo: 100000, most: 6, chars: 'abcdefghijklmnopqrstuvwxyz' } },
    gives: 'string',
    valid: ({ slips }) => {
      if (slips.some((slip) => slip.length !== 2)) return 'Each slip needs two names: who gave it and who got it.'
      if (slips.some((slip) => slip.some((name) => !/^[a-z]{1,10}$/.test(name)))) return 'Names have 1 to 10 small letters.'
      const to = new Map(slips), got = new Set(slips.map((slip) => slip[1]))
      if (to.size < slips.length || got.size < slips.length) return 'Nobody gives the parcel away twice, and nobody gets it twice.'
      const starts = slips.filter(([gave]) => !got.has(gave))
      if (starts.length !== 1) return 'The slips have to tell one single way, without a gap and without a circle.'
      let now = starts[0][0], steps = 0
      while (to.has(now)) { now = to.get(now); steps++ }
      return steps === slips.length ? undefined : 'The slips have to tell one single way, without a gap and without a circle.'
    },
  },
  examples: [
    { in: { slips: [['emil', 'ida'], ['tom', 'pia'], ['nora', 'emil'], ['pia', 'ben'], ['ida', 'tom']] }, out: 'ben', why: 'The parcel went from nora to emil, ida, tom, pia and ben. There is no slip on which ben gives it away.' },
    { in: { slips: [['olga', 'max']] }, out: 'max', why: 'The parcel changed hands once, and max still has it.' },
    { in: { slips: [['kim', 'lou'], ['amy', 'kim']] }, out: 'lou', why: 'The second slip comes first in time: amy gave it to kim, and kim gave it to lou.' },
  ],
  hidden: [
    { name: 'The last slip comes first', in: { slips: [['rosa', 'finn'], ['lena', 'rosa']] }, breaks: 'Taking the last slip in the box. It says that rosa got the parcel, but she gave it to finn.', catches: ['Takes the last slip'] },
    { name: 'One slip is answered further up', in: { slips: [['mia', 'leo'], ['jan', 'mia'], ['leo', 'tim']] }, breaks: 'Looking only further down for the slip on which mia gives it away. That slip lies above hers.', catches: ['Only looks at the slips below'] },
    { name: 'Written down in order', in: { slips: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e']] }, breaks: 'Looking for a name that stands on one slip only. That is true for a as well, where the parcel began.', catches: ['Takes a name that stands there once'] },
    { name: 'Written down backwards', in: { slips: [['tim', 'eva'], ['leo', 'tim'], ['mia', 'leo'], ['jan', 'mia']] }, breaks: 'Believing that the newest slip lies at the end. Here the box is in the opposite order.', catches: ['Takes the last slip'] },
    { name: 'The next slip lies further up', in: { slips: [['uwe', 'kai'], ['ina', 'pit'], ['kai', 'ina']] }, breaks: 'Following the parcel in one walk through the slips. After ina her own slip has already gone by.', catches: ['Follows the parcel in one walk only', 'Takes the last slip'] },
    { name: 'One name inside another', in: { slips: [['joanna', 'ann']] }, breaks: 'Searching for ann in one long text of names. The letters stand in joanna, but that is somebody else.', catches: ['Searches in one long text'] },
    { name: 'A short name at the end', in: { slips: [['leonie', 'max'], ['ed', 'leonie'], ['max', 'leo']] }, breaks: 'Searching for letters instead of names. leo is a part of leonie, so nobody seems to have the parcel.', catches: ['Searches in one long text', 'Takes a name that stands there once'] },
    { name: 'The longest name', in: { slips: [['bo', 'maximilian'], ['maximilian', 'max']] }, breaks: 'Searching for letters. The name max is the beginning of maximilian, who did give the parcel away.', catches: ['Searches in one long text'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Searching all slips again for each person who got the parcel.', catches: ['compare-each', 'Takes the last slip', 'Follows the parcel in one walk only'] },
    { name: 'Largest size, in order', size: 100000, make: 'worst', want: ({ slips }) => slips.at(-1)[1], breaks: 'Comparing name by name. Only the very last slip has the answer, and before that there are 5 billion comparisons.', catches: ['compare-each'] },
    { name: 'Largest size, backwards', size: 100000, make: (r, n) => ({ slips: slipsOf(range(0, n + 1).map(nameOf)).reverse() }), want: ({ slips }) => slips[0][1], breaks: 'Reading the box from top to bottom as if time ran that way. The answer stands on the very first slip.', catches: ['Takes the last slip'] },
  ],
  random: (r, n = 0) => {
    if (!n) return { slips: r.shuffle(slipsOf(r.shuffle(['ann', 'anna', 'joanna', 'jo', 'leo', 'leonie', 'max', 'ed', 'fred']).slice(0, r.int(2, 7)))) }
    const way = slipsOf(r.shuffle(range(0, n + 1)).map(nameOf)), last = way.pop()
    const slips = r.shuffle(way)
    slips.splice(r.int((slips.length * 9) / 10 | 0, slips.length), 0, last)
    return { slips }
  },
  worst: (n) => ({ slips: slipsOf(range(0, n + 1).map(nameOf)) }),
  approaches: [{ code: { js: `
function parcelHolder(slips) {
  const givers = new Set();                        //@ begin
  for (const [gave] of slips) givers.add(gave);    //@ collect
  for (const [, got] of slips) {
    if (!givers.has(got)) {                        //@ look
      return got;                                  //@ end
    }
  }
  return "";
}
` } }],
}
