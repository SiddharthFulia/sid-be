// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'moveTower',
    takes: { n: { type: 'int', label: 'Number of disks', min: 1, max: 12, most: 4 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { n: 3 }, out: [[0, 2], [0, 1], [2, 1], [0, 2], [1, 0], [1, 2], [0, 2]], why: 'Three moves bring the two small disks to peg 1. Then the largest one goes to peg 2, and three more moves bring the small ones onto it.' },
    { in: { n: 2 }, out: [[0, 1], [0, 2], [1, 2]], why: 'The small disk waits on peg 1 while the large one is moved.' },
    { in: { n: 1 }, out: [[0, 2]], why: 'A single disk goes straight to peg 2.' },
  ],
  hidden: [
    { name: 'Four disks, 15 moves', in: { n: 4 }, breaks: 'Code that sends the smallest disk the same way round for every n.', catches: ['Always parks the smaller tower on peg 1', 'Puts all small disks on peg 1, one after the other', 'Forgets to bring the smaller tower back on top', 'Sends the smallest disk the same way round for every n'] },
    { name: 'Five disks, 31 moves', in: { n: 5 }, breaks: 'Code that always parks the smaller tower on peg 1.', catches: ['Always parks the smaller tower on peg 1', 'Puts all small disks on peg 1, one after the other', 'Forgets to bring the smaller tower back on top'] },
    { name: 'Six disks, 63 moves', in: { n: 6 }, breaks: 'Code that puts all small disks on peg 1, one after the other.', catches: ['Always parks the smaller tower on peg 1', 'Puts all small disks on peg 1, one after the other', 'Forgets to bring the smaller tower back on top', 'Sends the smallest disk the same way round for every n'] },
    { name: 'Eight disks, 255 moves', in: { n: 8 }, breaks: 'Code that forgets to bring the smaller tower back on top.', catches: ['Always parks the smaller tower on peg 1', 'Puts all small disks on peg 1, one after the other', 'Forgets to bring the smaller tower back on top', 'Sends the smallest disk the same way round for every n'] },
    { name: 'Eleven disks, 2,047 moves', in: { n: 11 }, breaks: 'Code that always parks the smaller tower on peg 1.', catches: ['Always parks the smaller tower on peg 1', 'Puts all small disks on peg 1, one after the other', 'Forgets to bring the smaller tower back on top'] },
    { name: 'Twelve disks, 4,095 moves', in: { n: 12 }, breaks: 'Code that sends the smallest disk the same way round for every n.', catches: ['Always parks the smaller tower on peg 1', 'Puts all small disks on peg 1, one after the other', 'Forgets to bring the smaller tower back on top', 'Sends the smallest disk the same way round for every n'] },
  ],
  random: (r) => ({ n: r.int(1, 4) }),
  approaches: [{ code: { js: `
function moveTower(n) {
  const pegs = [[], [], []];
  for (let disk = n; disk > 0; disk--) pegs[0].push(disk);
  const top = (peg) => pegs[peg][pegs[peg].length - 1] ?? n + 1;
  const step = n % 2 === 1 ? 2 : 1;                  //@ way
  let small = 0;
  const moves = [];
  for (let number = 1; number < 2 ** n; number++) {
    let from = small, to = (small + step) % 3;
    if (number % 2 === 1) {
      small = to;                                    //@ small
    } else {
      from = (small + 1) % 3;
      to = (small + 2) % 3;
      if (top(to) < top(from)) [from, to] = [to, from];   //@ other
    }
    pegs[to].push(pegs[from].pop());                 //@ small other
    moves.push([from, to]);
  }
  return moves;                                      //@ end
}
` } }],
}
