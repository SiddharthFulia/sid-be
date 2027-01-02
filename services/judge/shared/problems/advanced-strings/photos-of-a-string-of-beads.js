// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function someMoves(r, n, letters, on, off) {
  const moves = []
  let beads = 0
  while (moves.length < n - 1) {
    const roll = r.int(1, 100)
    if (!beads || roll <= on) { moves.push(r.word(1, letters)); beads++ } else if (roll <= on + off) { moves.push('-'); beads-- } else moves.push('*')
  }
  if (beads) moves.push('*')
  else if (moves.length) { moves.pop(); moves.push('*') } else moves.push('a', '*')
  return moves.join('')
}
const countShots = (moves) => moves.split('*').length - 1
const someQuestions = (r, moves, q) => { const last = countShots(moves) - 1; return Array.from({ length: q }, () => [r.int(0, last), r.int(0, last)]) }
function oneLong(r, n) {
  const short = Math.max(1, Math.min(6, n >> 3)), front = range(0, short).map((i) => `${'rb'[i % 2]}*`).join('')
  const rest = range(short, n - 1 - short).map((i) => 'rb'[i % 2]).join('')
  return { moves: `${front}${rest}*`, questions: Array.from({ length: n }, () => [r.int(0, short - 1), short]) }
}
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'offline-methods'],
  call: {
    name: 'countInPhotos',
    takes: {
      moves: { type: 'string', label: 'Moves', least: 2, upTo: 100000, most: 13, letters: 'a-z*-', lettersSay: 'only small letters, - to take a bead off and * for a photo' },
      questions: { type: 'int[][]', label: 'Questions', min: 0, max: 99998, least: 1, upTo: 100000, most: 4 },
    },
    gives: 'int[]',
    valid({ moves, questions }) {
      let beads = 0, shots = 0
      for (const move of moves) {
        if (move !== '-' && move !== '*') { beads++; continue }
        if (!beads) return `Moves: there is no bead on the string when ${move === '-' ? 'one is taken off' : 'a photo is taken'}.`
        if (move === '-') beads--
        else shots++
      }
      if (!shots) return 'Moves: at least one photo has to be taken, with *.'
      if (questions.some((q) => q.length !== 2)) return 'Questions: each needs the numbers of two photos, such as [0, 1].'
      if (questions.some((q) => Math.max(...q) >= shots)) return `Questions: the last photo is number ${shots - 1}.`
    },
  },
  examples: [
    { in: { moves: 'la*la*----al*', questions: [[2, 1], [0, 1], [1, 0]] }, out: [1, 2, 0], why: 'The photos show “la”, “lala” and “al”. “al” occurs once in “lala”, in the middle, and “la” twice. “lala” is longer than “la”.' },
    { in: { moves: 'bb*b*', questions: [[0, 1], [0, 0]] }, out: [2, 1], why: '“bb” occurs twice in “bbb”, because the places may overlap. Each string occurs once in itself.' },
    { in: { moves: 'ok*-*', questions: [[1, 0], [0, 1], [1, 0]] }, out: [1, 0, 1], why: 'After the k is taken off, the second photo shows only “o”. The same question may come twice.' },
  ],
  hidden: [
    { name: 'One bead, one photo', in: { moves: 'g*', questions: [[0, 0]] }, breaks: 'Code that leaves out a string when it is compared with itself. It occurs once.' },
    { name: 'The photo stays on the string', in: { moves: 'r*o*', questions: [[0, 1]] }, breaks: 'Starting a new string after each photo. The second one shows “ro”, so “r” is in it.', catches: ['Begins a new string after each photo'] },
    { name: 'Beads that are off again', in: { moves: 'ss--st*-*', questions: [[1, 0], [0, 0]] }, breaks: 'Counting beads that were taken off. Two beads s hung there before, but photo 0 shows “st” with one of them.', catches: ['Leaves the lamps on when beads are taken off'] },
    { name: 'Two photos of the same string', in: { moves: 'dudu*--*du*', questions: [[1, 0], [1, 2], [0, 2], [2, 0]] }, breaks: 'Keeping only one question for each photo or each string. Photos 0 and 2 show the same, and two questions are about photo 2.', catches: ['Keeps one question for each large photo'] },
    { name: 'Only in the middle', in: { moves: 'inn*---pinns*', questions: [[0, 1]] }, breaks: 'Looking only at the beginning or only at the end of the large string. “inn” lies in the middle of “pinns”.', catches: ['Counts in the tree of beads', 'Looks only at the end of the large string'] },
    { name: 'Places that overlap', in: { moves: 'ene*ne*', questions: [[0, 1]] }, breaks: 'Going on behind an occurrence. The second “ene” begins with the last bead of the first one.', catches: ['Does not let the places overlap'] },
    { name: 'The small one comes later', in: { moves: 'momo*---*o*', questions: [[1, 0], [2, 0], [0, 2]] }, breaks: 'Answering when the small photo is taken, or mixing up the two numbers of a question.', catches: ['Mixes up the two photos of a question'] },
    { name: '300 moves with two colours', size: 300, make: (r, n) => { const moves = someMoves(r, n, 'ab', 45, 25); return { moves, questions: someQuestions(r, moves, n) } }, breaks: 'Links that lead to the wrong dot. With two colours, short strings occur everywhere in the long ones.', catches: ['Leaves the lamps on when beads are taken off', 'Keeps one question for each large photo', 'Looks only at the end of the large string'] },
    { name: 'Largest size, many short strings', size: 100000, make: (r, n) => { const long = Math.min(12, (n - 2) >> 1), one = 2 * long + 2, moves = range(0, Math.max(1, Math.floor(n / one))).map(() => { const cut = r.int(1, long); return `${r.word(cut, 'ab')}*${long > cut ? r.word(long - cut, 'ab') : ''}*${'-'.repeat(long)}` }).join(''); return { moves, questions: someQuestions(r, moves, n) } }, breaks: 'Looking in the tree of beads. Nearly 4,000 strings begin anew at the knot, and a short one occurs in most of them somewhere.', catches: ['Counts in the tree of beads'] },
    { name: 'Largest size, one long string', size: 100000, make: oneLong, want: ({ moves, questions }) => { const beads = moves.replaceAll('*', '').length; return questions.map(([small]) => ((beads - small - 1) >> 1) + 1) }, breaks: 'Going along the large string for each question. It has 99,993 beads, and all 100,000 questions are about it.', catches: ['write-out-and-compare', 'along-the-large-string'] },
    { name: 'Largest size, one colour', size: 100000, make: (r, n) => { const shots = Math.max(1, n >> 3), moves = 'a'.repeat(n - 2 * shots) + '*-'.repeat(shots); return { moves, questions: someQuestions(r, moves, n) } }, want: ({ moves, questions }) => { const beads = moves.indexOf('*'); return questions.map(([small, large]) => Math.max(0, small - large + 1)).map((x) => Math.min(x, beads)) }, breaks: 'Keeping a copy of the string for every photo. There are 12,500 photos with more than 62,000 beads each.', catches: ['write-out-and-compare', 'along-the-large-string'] },
    { name: 'Largest size, moves by chance', size: 100000, make: (r, n) => { const moves = someMoves(r, n, 'abc', 34, 35); return { moves, questions: someQuestions(r, moves, n) } }, breaks: 'Answers that get lost or land in the wrong place. There are about 30,000 photos, and most of them are asked for several times.', catches: ['Keeps one question for each large photo', 'Leaves the lamps on when beads are taken off'] },
    { name: 'Largest size, nothing but photos', size: 100000, make: (r, n) => ({ moves: `g${'*'.repeat(n - 1)}`, questions: range(0, n).map((i) => [i % (n - 1), n - 2 - (i % (n - 1))]) }), want: ({ questions }) => questions.map(() => 1), breaks: 'Keeping one photo number for each dot. All 99,999 photos show the same single bead.' },
  ],
  random(r, n = r.int(2, 13)) {
    const moves = n > 20 ? someMoves(r, n, 'ab', 50, 20) : someMoves(r, n, r.pick(['a', 'ab', 'ab', 'abc']), 60, 15)
    return { moves, questions: someQuestions(r, moves, n > 20 ? n : r.int(1, 4)) }
  },
  worst: (n) => ({ moves: `a*${'a'.repeat(Math.max(1, n - 3))}*`, questions: Array.from({ length: n }, () => [0, 1]) }),
  approaches: [{ code: { js: `
function countInPhotos(moves, questions) {
  const most = moves.length + 1, ways = new Int32Array(26 * most);  //@ tree
  const parent = new Int32Array(most), shots = [];        //@ tree
  let n = 1, now = 0, shot = 0;                           //@ tree
  for (const move of moves) {                             //@ tree
    if (move === '*') shots.push(now);
    else if (move === '-') now = parent[now];
    else {
      const way = 26 * now + move.charCodeAt(0) - 97;
      if (!ways[way]) {
        parent[n] = now;
        ways[way] = n++;
      }
      now = ways[way];
    }
  }
  const link = new Int32Array(n), order = [0];            //@ link
  for (const dot of order) {                              //@ link
    for (let c = 0; c < 26; c++) {                        //@ link
      const kid = ways[26 * dot + c], known = dot ? ways[26 * link[dot] + c] : 0;  //@ link
      if (kid) {                                          //@ link
        link[kid] = known;                                //@ link
        order.push(kid);                                  //@ link
      } else ways[26 * dot + c] = known;                  //@ link
    }
  }
  const size = new Int32Array(n).fill(1), first = new Int32Array(n);  //@ number
  const free = new Int32Array(n).fill(1);                 //@ number
  for (let i = n - 1; i; i--) size[link[order[i]]] += size[order[i]];  //@ number
  for (let i = 1; i < n; i++) {                           //@ number
    const dot = order[i];                                 //@ number
    first[dot] = free[link[dot]];                         //@ number
    free[link[dot]] += size[dot];                         //@ number
    free[dot] = first[dot] + 1;                           //@ number
  }
  const asked = shots.map(() => []);                      //@ sort
  questions.forEach(([small, large], q) => asked[large].push([q, shots[small]]));  //@ sort
  const lamps = new Int32Array(n + 1), answer = Array(questions.length).fill(0);  //@ sort
  const turn = (dot, by) => {
    for (let p = first[dot] + 1; p <= n; p += p & -p) lamps[p] += by;
  };
  const lit = (end) => {
    let count = 0;
    for (; end; end &= end - 1) count += lamps[end];
    return count;
  };
  now = 0;                                                //@ sort
  for (const move of moves) {
    if (move === '*') {
      for (const [q, dot] of asked[shot]) {               //@ photo
        answer[q] = lit(first[dot] + size[dot]) - lit(first[dot]);  //@ photo
      }
      shot++;                                             //@ photo
    } else if (move === '-') {
      turn(now, -1);                                      //@ off
      now = parent[now];                                  //@ off
    } else {
      now = ways[26 * now + move.charCodeAt(0) - 97];     //@ on
      turn(now, 1);                                       //@ on
    }
  }
  return answer;                                          //@ end
}
` } }],
}
