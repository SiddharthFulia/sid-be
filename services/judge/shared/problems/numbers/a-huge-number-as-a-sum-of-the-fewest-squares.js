// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const wholeRoot = (n) => Math.floor(Math.sqrt(n))
const samples = (r, n, one) => ({ atoms: r.list(n < 1e9 ? 4 : 200, one) })
const nextPrime = (n, rest) => { for (; ; n++) { if (n < 3 || n % 4 !== rest) continue; let d = 3; while (d * d <= n && n % d) d += 2; if (d * d > n) return n } }
const twoPrimes = (r, n, rest) => { const s = wholeRoot(n), one = () => nextPrime(r.int(Math.floor(s * 0.88), Math.floor(s * 0.98)), rest); return one() * one() }
const frame = (name) => ({
  python: `
def sheets(atoms):
    answer = []
    for n in atoms:
        size = 1
        while n % 4 == 0:
            n, size = n // 4, size * 2   #@ fours
        four = n % 8 == 7
        if four:
            n -= 1                       #@ seven
        side = isqrt(n)
        sides = [side] if side * side == n else ${name.python}(n)   #@ one
        while not sides:
            sides = ${name.python}(n - side * side)   #@ three
            if sides:
                sides.append(side)
            side -= 1
        if four:
            sides.append(1)
        answer.append(sorted((s * size for s in sides), reverse=True))   #@ end
    return answer
`,
  js: `
function sheets(atoms) {
  return atoms.map((n) => {
    let size = 1;
    for (; n % 4 === 0; n /= 4) size *= 2;   //@ fours
    const four = n % 8 === 7;
    if (four) n--;                       //@ seven
    let side = Math.floor(Math.sqrt(n));
    let sides = side * side === n ? [side] : ${name.js}(n);   //@ one
    for (; !sides.length; side--) {
      sides = ${name.js}(n - side * side);   //@ three
      if (sides.length) sides.push(side);
    }
    if (four) sides.push(1);
    return sides.map((s) => s * size).sort((x, y) => y - x);   //@ end
  });
}
`,
  java: `
  static int[][] sheets(long[] atoms) {
    int[][] answer = new int[atoms.length][];
    for (int i = 0; i < atoms.length; i++) {
      long n = atoms[i];
      int size = 1;
      for (; n % 4 == 0; n /= 4) size *= 2;   //@ fours
      boolean four = n % 8 == 7;
      if (four) n--;                     //@ seven
      long side = (long) Math.sqrt(n);
      List<Integer> sides = new ArrayList<>(List.of((int) side));   //@ one
      if (side * side < n) sides = ${name.js}(n);   //@ one
      for (; sides.isEmpty(); side--) {
        sides = ${name.js}(n - side * side);   //@ three
        if (!sides.isEmpty()) sides.add((int) side);
      }
      if (four) sides.add(1);
      sides.sort(Comparator.reverseOrder());
      int times = size;
      answer[i] = sides.stream().mapToInt(s -> s * times).toArray();   //@ end
    }
    return answer;
  }
}
`,
  cpp: `
vector<vector<int>> sheets(vector<long long> atoms) {
  vector<vector<int>> answer;
  for (long long n : atoms) {
    int size = 1;
    for (; n % 4 == 0; n /= 4) size *= 2;   //@ fours
    bool four = n % 8 == 7;
    if (four) n--;                       //@ seven
    long long side = sqrt((double) n);
    vector<int> sides = {(int) side};    //@ one
    if (side * side < n) sides = ${name.js}(n);   //@ one
    for (; sides.empty(); side--) {
      sides = ${name.js}(n - side * side);   //@ three
      if (!sides.empty()) sides.push_back(side);
    }
    if (four) sides.push_back(1);
    sort(sides.rbegin(), sides.rend());
    for (int& s : sides) s *= size;
    answer.push_back(sides);             //@ end
  }
  return answer;
}
`,
})
const both = (first, second) => Object.fromEntries(Object.keys(first).map((lang) => [lang, `${first[lang]}${second[lang]}`]))
export default {
  level: 'very hard',
  sections: ['number-theory'],
  call: {
    name: 'sheets',
    takes: { atoms: { type: 'long[]', label: 'Atoms in each sample', min: 1, max: MOST, least: 1, upTo: 200, most: 4 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { atoms: [58, 23, 64] }, out: [[7, 3], [3, 3, 2, 1], [8]], why: '49 + 9 = 58. For 23 no three squares are enough, but 9 + 9 + 4 + 1 are. And 64 is a square by itself.' },
    { in: { atoms: [45, 46] }, out: [[6, 3], [6, 3, 1]], why: '36 + 9 = 45. For 46 there is no pair, so it takes three: 36 + 9 + 1.' },
    { in: { atoms: [60] }, out: [[7, 3, 1, 1]], why: '49 + 9 + 1 + 1 = 60. Another right answer is 5, 5, 3, 1.' },
  ],
  same: (got, want, { atoms }) => Array.isArray(got) && got.length === atoms.length && got.every((sides, i) => Array.isArray(sides) && sides.length === want[i].length && sides.every((s, k) => Number.isInteger(s) && s > 0 && s < 4e7 && (!k || s <= sides[k - 1])) && sides.reduce((sum, s) => sum + s * s, 0) === atoms[i]),
  hidden: [
    { name: 'The smallest samples', in: { atoms: [1, 2, 3, 4] }, breaks: 'A search that begins with sides of 0. One atom is one sheet, and no sheet is empty.', catches: ['Does not look for a single square'] },
    { name: 'Seven, and again four times as much', in: { atoms: [7, 28, 112, 448] }, breaks: 'Looking at the remainder by 8 without taking out the fours. All of these need four sheets.', catches: ['Forgets the fours in front of a seven', 'Always lays the largest sheet'] },
    { name: 'Squares that are also two squares', in: { atoms: [25, 169, 4225] }, breaks: 'Looking for two squares first. 25 is 16 + 9, but one sheet of 5 is less.', catches: ['Does not look for a single square'] },
    { name: 'Primes that leave 3, but twice', in: { atoms: [18, 90, 98, 882] }, breaks: 'Turning down 3 and 7 at once. 18 is 9 + 9, because 3 is there twice.', catches: ['Turns down every prime that leaves 3'] },
    { name: 'Two primes that leave 3', in: { atoms: [21, 33, 77, 209] }, breaks: 'Looking at the whole number only. All of these leave 1 by 4, and still two sheets are not enough.' },
    { name: 'Many shapes of small samples', in: { atoms: [999, 1000, 1215, 1792, 2025, 2178, 9800, 9801, 9999] }, breaks: 'One of the rules is missing. All four numbers of sheets occur here.', catches: ['Forgets the fours in front of a seven', 'Turns down every prime that leaves 3', 'Does not look for a single square'] },
    { name: 'Large primes', in: { atoms: [162999929, 5199999977, 60999999941, 373999999993, 984999999941] }, breaks: 'Products beyond 64 bits. Two sheets are enough for each of these primes.', catches: ['Multiplies without room'] },
    { name: 'Two large primes, two sheets', in: { atoms: [14349376033, 66788704133, 519030527033, 101337660797, 993970130297] }, breaks: 'Taking every number without small factors for a prime, or giving up when it is none.', catches: ['Gives up when two large primes are left', 'Multiplies without room'] },
    { name: 'Most samples, up to ten billion', size: 10000000000, make: (r, n) => samples(r, n, (i) => (i % 2 ? r.int(1, n) : 8 * r.int(Math.floor(n / 10), Math.floor(n / 9)) + 7)), breaks: 'Trying all sides for three sheets before four are allowed.', catches: ['one-after-the-other'], near: ['rule-by-eight: python'] },
    { name: 'Most atoms, by chance', size: MOST, make: 'random', breaks: 'Trying all sides up to the root for each sample.', catches: ['one-after-the-other'], near: ['rule-by-eight'] },
    { name: 'Most atoms, one less each time', size: MOST, make: 'worst', breaks: 'The same with the largest numbers of all.', catches: ['one-after-the-other', 'rule-by-eight'] },
    { name: 'Most atoms, all need four sheets', size: MOST, make: (r, n) => samples(r, n, (i) => { const k = 4 ** (i % 2), top = n / 8 / k - 1; return k * (8 * r.int(Math.floor(top * 0.9), Math.floor(top)) + 7) }), breaks: 'Finding out by trying that three sheets are not enough.', catches: ['one-after-the-other', 'rule-by-eight'] },
    { name: 'Two large primes, each leaves 3', size: MOST, make: (r, n) => samples(r, n, (i) => (i % 3 ? n - r.int(0, Math.floor(n / 9)) : twoPrimes(r, n, 3))), breaks: 'Dividing up to the root to find the primes. In every third sample they have 8 digits each.', catches: ['one-after-the-other', 'rule-by-eight'] },
    { name: 'Two large primes, each leaves 1', size: MOST, make: (r, n) => samples(r, n, (i) => (i % 3 ? n - r.int(0, Math.floor(n / 9)) : twoPrimes(r, n, 1))), breaks: 'The same, but here two sheets are enough, and both primes are needed to find them.', catches: ['one-after-the-other', 'Gives up when two large primes are left', 'Multiplies without room'], near: ['rule-by-eight'] },
  ],
  random: (r, size) => (size ? samples(r, size, () => r.int(1, size)) : { atoms: r.list(r.int(1, 4), () => r.int(1, 200)) }),
  worst: (n) => ({ atoms: range(0, n < 1e9 ? 4 : 200).map((i) => n - i) }),
  approaches: [{ code: { js: (both({
        python: `
from math import gcd, isqrt

def root(m):                             # a root of -1, or 0 if m is no prime
    base = 2
    while True:
        x = pow(base, m // 4, m)
        if x * x % m == m - 1:
            return x
        if x * x % m != 1:
            return 0
        base += 1

def divisor_of(n):
    c = 0
    while True:
        c += 1
        post = runner = 2
        product = following = length = 1
        while following > 0:
            for _ in range(length):
                runner = (runner * runner + c) % n
                following = product * abs(runner - post) % n
                if following == 0:
                    break
                product = following
            if gcd(product, n) > 1:
                return gcd(product, n)
            post = runner
            length *= 2

def pair_of(left):
    a, b, primes, d = 1, 0, [], 2
    while d <= 100000 and d * d <= left:
        while left % d == 0:
            primes.append(d)             #@ split
            left //= d
        d += 2 if d > 2 else 1
    s = isqrt(left)
    if s * s == left:
        a = s                            # also when 1 is left
    elif left < 10 ** 10 or left % 4 == 3 or root(left) > 0:
        primes.append(left)
    else:
        d = divisor_of(left)
        primes += [d, left // d]
    while primes:
        p = primes.pop()
        x, y = 1 if p == 2 else p, 0
        if p % 4 < 3:
            y = root(p)                  #@ root
        elif not primes or primes.pop() != p:
            return []                    #@ none
        while y > 0 and x > p // x:
            x, y = y, x % y              #@ euclid
        a, b = abs(a * x - b * y), a * y + b * x   #@ join
    return [a, b]
`,
        js: `
function root(number) {                  // a root of -1, or 0 if it is no prime
  const m = BigInt(number);
  for (let base = 2n; ; base++) {
    let x = 1n, b = base;
    for (let e = m / 4n; e > 0n; e /= 2n) {
      if (e % 2n) x = x * b % m;
      b = b * b % m;
    }
    if (x * x % m === m - 1n) return Number(x);
    if (x * x % m !== 1n) return 0;
  }
}

const common = (a, b) => b ? common(b, a % b) : a;

function divisorOf(number) {
  const n = BigInt(number);
  for (let c = 1n; ; c++) {
    let post = 2n, runner = 2n, product = 1n, next = 1n;
    for (let length = 1; next > 0n; length *= 2) {
      for (let i = 0; i < length && next > 0n; i++) {
        runner = (runner * runner + c) % n;
        next = product * (runner > post ? runner - post : post - runner) % n;
        if (next > 0n) product = next;
      }
      const g = common(product, n);
      if (g > 1n) return Number(g);
      post = runner;
    }
  }
}

function pairOf(left) {
  const primes = [];
  let a = 1, b = 0;
  for (let d = 2; d <= 100000 && d * d <= left; d += d > 2 ? 2 : 1) {
    for (; left % d === 0; left /= d) primes.push(d);   //@ split
  }
  const s = Math.floor(Math.sqrt(left));
  if (s * s === left) a = s;                // also when 1 is left
  else if (left < 1e10 || left % 4 === 3 || root(left) > 0) primes.push(left);
  else {
    const d = divisorOf(left);
    primes.push(d, left / d);
  }
  while (primes.length) {
    const p = primes.pop();
    let x = p === 2 ? 1 : p, y = 0;
    if (p % 4 < 3) y = root(p);          //@ root
    else if (!primes.length || primes.pop() !== p) return [];   //@ none
    while (y > 0 && x > p / x) [x, y] = [y, x % y];   //@ euclid
    [a, b] = [Math.abs(a * x - b * y), a * y + b * x];   //@ join
  }
  return [a, b];
}
`,
        java: `
import java.math.BigInteger;
import java.util.*;

class Solution {
  static long times(long a, long b, long m) {   // the quotient from doubles, then the rest
    long q = (long) ((double) a * b / m), r = a * b - q * m;
    return r < 0 ? r + m : r < m ? r : r - m;
  }

  static long root(long m) {             // a root of -1, or 0 if m is no prime
    BigInteger big = BigInteger.valueOf(m), e = BigInteger.valueOf(m / 4);
    for (long base = 2; ; base++) {
      long x = BigInteger.valueOf(base).modPow(e, big).longValue();
      if (times(x, x, m) == m - 1) return x;
      if (times(x, x, m) != 1) return 0;
    }
  }

  static long divisorOf(long n) {
    for (long c = 1; ; c++) {
      long post = 2, runner = 2, product = 1, next = 1;
      for (int length = 1; next > 0; length *= 2) {
        for (int i = 0; i < length && next > 0; i++) {
          runner = (times(runner, runner, n) + c) % n;
          next = times(product, Math.abs(runner - post), n);
          if (next > 0) product = next;
        }
        long g = BigInteger.valueOf(product).gcd(BigInteger.valueOf(n)).longValue();
        if (g > 1) return g;
        post = runner;
      }
    }
  }

  static List<Integer> pairOf(long left) {
    Deque<Long> primes = new ArrayDeque<>();
    long a = 1, b = 0;
    for (long d = 2; d <= 100000 && d * d <= left; d += d > 2 ? 2 : 1) {
      for (; left % d == 0; left /= d) primes.push(d);   //@ split
    }
    long s = (long) Math.sqrt(left), cut = 1;
    if (s * s == left) a = s;            // also when 1 is left
    else if (left > 10000000000L && left % 4 == 1 && root(left) == 0) cut = divisorOf(left);
    if (cut > 1) primes.push(cut);
    if (s * s < left) primes.push(left / cut);
    while (!primes.isEmpty()) {
      long p = primes.pop(), x = p == 2 ? 1 : p, y = 0, before = a;
      if (p % 4 < 3) y = root(p);        //@ root
      else if (primes.isEmpty() || primes.pop() != p) return new ArrayList<>();   //@ none
      for (long rest; y > 0 && x > p / x; y = rest) {
        rest = x % y;
        x = y;                           //@ euclid
      }
      a = Math.abs(a * x - b * y);       //@ join
      b = before * y + b * x;            //@ join
    }
    return new ArrayList<>(List.of((int) a, (int) b));
  }
`,
        cpp: `
#include <algorithm>
#include <cmath>
#include <vector>
using namespace std;

long long times(long long a, long long b, long long m) {
  return (__int128) a * b % m;
}

long long root(long long m) {            // a root of -1, or 0 if m is no prime
  for (long long base = 2; ; base++) {
    long long x = 1, b = base;
    for (long long e = m / 4; e > 0; e /= 2) {
      if (e % 2) x = times(x, b, m);
      b = times(b, b, m);
    }
    if (times(x, x, m) == m - 1) return x;
    if (times(x, x, m) != 1) return 0;
  }
}

long long divisorOf(long long n) {
  for (long long c = 1; ; c++) {
    long long post = 2, runner = 2, product = 1, next = 1;
    for (int length = 1; next > 0; length *= 2) {
      for (int i = 0; i < length && next > 0; i++) {
        runner = (times(runner, runner, n) + c) % n;
        next = times(product, abs(runner - post), n);
        if (next > 0) product = next;
      }
      long long g = __gcd(product, n);
      if (g > 1) return g;
      post = runner;
    }
  }
}

vector<int> pairOf(long long left) {
  vector<long long> primes;
  long long a = 1, b = 0;
  for (long long d = 2; d <= 100000 && d * d <= left; d += d > 2 ? 2 : 1) {
    for (; left % d == 0; left /= d) primes.push_back(d);   //@ split
  }
  long long s = sqrt((double) left);
  if (s * s == left) a = s;                 // also when 1 is left
  else if (left < 10000000000 || left % 4 == 3 || root(left) > 0) primes.push_back(left);
  else {
    primes.push_back(divisorOf(left));
    primes.push_back(left / primes.back());
  }
  while (!primes.empty()) {
    long long p = primes.back(), x = p == 2 ? 1 : p, y = 0, before = a;
    primes.pop_back();
    if (p % 4 < 3) y = root(p);          //@ root
    else if (primes.empty() || primes.back() != p) return {};   //@ none
    else primes.pop_back();
    while (y > 0 && x > p / x) {
      swap(x, y);                        //@ euclid
      y %= x;                            //@ euclid
    }
    a = abs(a * x - b * y);              //@ join
    b = before * y + b * x;              //@ join
  }
  return {(int) a, (int) b};
}
`,
      }, frame({ python: 'pair_of', js: 'pairOf' }))).js } }],
}
