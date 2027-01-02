// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOD = 1000000007
const BILLION = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const big = (x) => Number(x % BigInt(MOD))
const orders = (rows, t) => range(0, t).reduce((p, i) => (p * BigInt(Math.max(0, rows - i))) % BigInt(MOD), 1n)
export default {
  level: 'very hard',
  sections: ['dp-advanced', 'binary-trees'],
  call: {
    name: 'rookWays',
    takes: {
      heights: { type: 'int[]', label: 'Heights of the columns', min: 0, max: BILLION, least: 1, upTo: 200, most: 6 },
      k: { type: 'int', label: 'Rooks', min: 0, max: 200, most: 6 },
    },
    gives: 'int',
    valid: ({ heights, k }) => (k <= heights.length ? undefined : 'There may be no more rooks than columns.'),
  },
  examples: [
    { in: { heights: [3, 1, 2, 2], k: 3 }, out: 8, why: 'The ground row takes one rook at most. So one stands in the upper two squares of the first column, one in the second row of the last two columns, and one on the ground in one of the two columns that are still free: 2 · 2 · 2.' },
    { in: { heights: [2, 0, 2], k: 2 }, out: 4, why: 'Nothing crosses the gap. Each of the two towers takes one rook, on either of its two squares. Two in one tower would attack each other.' },
    { in: { heights: [1, 1, 1, 1], k: 2 }, out: 0, why: 'A single row without a gap has room for one rook only.' },
  ],
  hidden: [
    { name: 'No rook at all', in: { heights: [2, 1], k: 0 }, breaks: 'Returning 0 when nothing has to be placed. The empty board is one way.' },
    { name: 'A single tower', in: { heights: [5], k: 1 }, breaks: 'Comparing each column with the one beside it. Here there is none, and the 5 squares make 5 ways.' },
    { name: 'One rook alone', in: { heights: [3, 5, 2, 4], k: 1 }, breaks: 'Counting the rows of a block from the ground. Then the squares below it are counted once more, and there are more than 14.', catches: ['Counts each block down to the ground'] },
    { name: 'A gap between two squares', in: { heights: [1, 0, 1], k: 2 }, breaks: 'Letting rooks see along the whole row. The gap lies between these two, so there is one way.', catches: ['Lets rooks attack each other across a gap'] },
    { name: 'One step', in: { heights: [1, 2], k: 2 }, breaks: 'Giving the rook on the ground both columns. The upper rook has used up the second one, so only the first is free.', catches: ['Uses a column twice'] },
    { name: 'A full square', in: { heights: [3, 3, 3], k: 3 }, breaks: 'Choosing 3 rows and 3 columns and stopping there. Each column can get any of the rows, and that makes 6 ways.', catches: ['Chooses the rows and forgets who gets which', 'Counts the same squares in every order'] },
    { name: 'A staircase full of rooks', in: { heights: [1, 2, 3, 4, 5], k: 5 }, breaks: 'Using a column twice. From the top down each step leaves exactly one free column, so there is one way.', catches: ['Uses a column twice', 'Counts each block down to the ground'] },
    { name: 'No room for three', in: { heights: [1, 1, 3, 1], k: 3 }, breaks: 'Asking a table for an entry that it does not have. Only two rooks find room here, so the answer is 0.' },
    { name: 'Nothing but gaps', in: { heights: [0, 0, 0], k: 1 }, breaks: 'A table that knows only the case without a rook. There is not one square here, so one rook has 0 ways.' },
    { name: 'A tall tower beside a low house', in: { heights: [2, 20, 0, 9], k: 3 }, breaks: 'Mixing up the height of a block with the height of its column. Of the 20 rows only 18 belong to the tower alone.', catches: ['Counts each block down to the ground', 'Lets rooks attack each other across a gap'] },
    { name: 'Largest size, low houses', size: 200, make: (r, n) => ({ heights: r.ints(n, 1, 1000), k: n >> 1 }), breaks: 'Trying the squares one after the other. The number of ways for 100 rooks has more than 300 digits.', catches: ['column-by-column', 'Lets rooks attack each other across a gap', 'Uses a column twice'] },
    { name: 'Largest size, by chance', size: 200, make: 'random', breaks: 'Going from row to row. The highest column has nearly a billion of them, and most of these rows look alike.', catches: ['column-by-column', 'row-by-row', 'Uses a column twice'] },
    { name: 'Largest size, steps going down', size: 200, make: 'worst', breaks: 'A table for every row. The steps are 3,000,000 rows high, and each of the 200 rooks needs a column of its own.', catches: ['column-by-column', 'row-by-row', 'Counts each block down to the ground'] },
    { name: 'Largest size, one full rectangle', size: 200, make: (r, n) => ({ heights: Array(n).fill(BILLION), k: n }), want: ({ heights, k }) => Number(orders(heights[0], k)), breaks: 'Forgetting who gets which row. The first column has a billion rows to choose from, the next one less, and so on.', catches: ['column-by-column', 'row-by-row', 'Chooses the rows and forgets who gets which'] },
    { name: 'Largest size, towers with gaps', size: 200, make: (r, n) => ({ heights: range(0, n).map((i) => (i % 2 ? 0 : BILLION)), k: n >> 1 }), want: ({ k }) => big(BigInt(BILLION) ** BigInt(k)), breaks: 'Taking a row away from the other towers once a rook stands in it. No tower sees another one, so each has all its rows.', catches: ['column-by-column', 'row-by-row', 'Lets rooks attack each other across a gap'] },
  ],
  random: (r, n = r.int(1, 5)) => (n > 8 ? { heights: r.ints(n, 0, BILLION), k: n >> 1 } : { heights: r.ints(n, 0, r.pick([2, 3, 4])), k: r.int(r.chance(0.8) ? Math.min(2, n) : 0, n) }),
  worst: (n) => ({ heights: range(0, n).map((i) => BILLION - 3000000 * i), k: n }),
  approaches: [{ code: { js: `
const MOD = 1000000007;

// A product of two remainders is too large for a number, so b goes in two halves.
function mul(a, b) {
  return (((a * (b >>> 16)) % MOD) * 65536 + a * (b & 65535)) % MOD;
}

function join(a, b, k) {
  const both = new Array(Math.min(k + 1, a.length + b.length - 1)).fill(0);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length && i + j < both.length; j++) {
      both[i + j] = (both[i + j] + mul(a[i], b[j])) % MOD;
    }
  }
  return both;
}

function fill(ways, wide, rows, k, choose) {
  const orders = [1];
  for (let t = 0; t < Math.min(k, wide, rows); t++) orders.push(mul(orders[t], rows - t));
  const full = new Array(Math.min(k, wide) + 1).fill(0);
  for (let i = 0; i < ways.length; i++) {
    const free = choose[wide - i];
    for (let t = 0; t < orders.length && i + t < full.length; t++) {
      full[i + t] = (full[i + t] + mul(mul(ways[i], free[t]), orders[t])) % MOD;
    }
  }
  return full;
}

function rookWays(heights, k) {
  const choose = [[1]];
  for (let i = 1; i <= heights.length; i++) {
    choose.push(new Array(i + 1).fill(1));
    for (let j = 1; j < i; j++) {
      choose[i][j] = (choose[i - 1][j - 1] + choose[i - 1][j]) % MOD;
    }
  }
  const blocks = [{ high: 0, wide: 0, ways: [1] }];            //@ begin

  function lower(to) {
    while (blocks.at(-1).high > to) {                          //@ close
      const { high, wide, ways } = blocks.pop();               //@ close
      const floor = Math.max(to, blocks.at(-1).high);          //@ close
      const full = fill(ways, wide, high - floor, k, choose);  //@ close
      if (blocks.at(-1).high < floor) {
        blocks.push({ high: floor, wide: 0, ways: [1] });      //@ under
      }
      const below = blocks.at(-1);                             //@ give
      below.wide += wide;                                      //@ give
      below.ways = join(below.ways, full, k);                  //@ give
    }
  }

  for (const height of heights) {
    lower(height);
    if (blocks.at(-1).high < height) {
      blocks.push({ high: height, wide: 0, ways: [1] });       //@ open
    }
    blocks.at(-1).wide++;                                      //@ wider
  }
  lower(0);
  const ways = blocks[0].ways;                                 //@ end
  return k < ways.length ? ways[k] : 0;                        //@ end
}
` } }],
}
