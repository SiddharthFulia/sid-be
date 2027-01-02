// Small programs and what the page has to say of them: how it ended, the line of the first mistake in the visitor's own code
// and a piece of its words. tests/codeRun/real.mjs runs them with the real compilers.
const c = (body, head = '') => `#include <stdio.h>\n#include <stdlib.h>\n${head}int main(void) {\n${body}\n  return 0;\n}\n`;
const java = (body, name = 'Main') => `import java.util.*;\n\npublic class ${name} {\n  public static void main(String[] args) {\n${body}\n  }\n}\n`;
const go = (body, head = 'import "fmt"\n') => `package main\n\n${head}\nfunc main() {\n${body}\n}\n`;
const TAKES = (piece) => `  long sum = 0;\n  for (int n = 1; ; n++) {\n    volatile char *p = ${piece};\n    for (int i = 0; i < 1 << 20; i += 512) { p[i] = 1; sum += p[i]; }\n    if (n % 64 == 0) printf("%ld\\n", sum);\n  }`;

/** name: [language, code, { ended, line, words, out, stdin }] */
export const MISTAKES = {
  'c: it reads and prints': ['c', c('  int a, b;\n  scanf("%d %d", &a, &b);\n  printf("%d\\n", a + b);'), { ended: 'ok', out: '12\n', stdin: '5 7' }],
  'c: a sign is missing': ['c', c('  int x = 5\n  printf("%d\\n", x);'), { ended: 'compile', line: 5, words: /expected/ }],
  'c: a name that is not there': ['c', c('  int x = 5;\n  y = x;'), { ended: 'compile', line: 5, words: /undeclared/ }],
  'c: a function that nobody wrote': ['c', c('  work(3);', 'void work(int n);\n'), { ended: 'compile', words: /undefined reference to/ }],
  'c: nothing of it is a program': ['c', 'int add(int a, int b) { return a + b; }\n', { ended: 'compile', words: /main/ }],
  'c: a pointer to nowhere': ['c', c('  int *p = NULL;\n  printf("%d\\n", p[atoi("3")]);'), { ended: 'error', words: /Segmentation fault/ }],
  'c: a division by zero': ['c', c('  int z = atoi("0");\n  printf("before\\n");\n  fflush(stdout);\n  printf("%d\\n", 7 / z);'), { ended: 'error', words: /Division by zero/, out: 'before\n' }],
  'c: something that had to be true': ['c', c('  int n = atoi("2");\n  assert(n == 3);', '#include <assert.h>\n'), { ended: 'error', line: 6, words: /Assertion/ }],
  'c: an end with a number': ['c', c('  exit(3);'), { ended: 'error', words: /error code and left no message/ }],
  'c: it never ends': ['c', c('  volatile int n = 0;\n  for (;;) n++;'), { ended: 'slow', words: /not done after 3 seconds/ }],
  'c: it prints without end': ['c', c('  for (;;) puts("again and again");'), { ended: 'loud', words: /more than 64 KB/ }],
  // It reads its memory again and prints the sum: what nobody reads is never asked for, and then an empty loop is left.
  'c: it takes all memory': ['c', c(TAKES('malloc(1 << 20)')), { ended: 'error', words: /more than 256 MB of memory/ }],
  'c: it calls itself without end': ['c', c('  printf("%d\\n", fall(1));', 'int fall(int n) { volatile char a[1000]; a[n % 1000] = 1; return fall(n + 1) + a[0]; }\n'), { ended: 'error', words: /calls itself without end|256 MB/ }],

  'cpp: it prints': ['cpp', '#include <bits/stdc++.h>\nusing namespace std;\nint main() { vector<int> v{3, 1, 2}; sort(v.begin(), v.end()); for (int x : v) cout << x << " "; cout << "\\n"; }\n', { ended: 'ok', out: '1 2 3 \n' }],
  'cpp: a header is missing': ['cpp', '#include <iostream>\nint main() {\n  std::map<int, int> m;\n  std::cout << m.size();\n}\n', { ended: 'compile', line: 3, words: /map/ }],
  'cpp: a wrong kind in a template': ['cpp', '#include <algorithm>\n#include <list>\nint main() {\n  std::list<int> l{3, 1};\n  std::sort(l.begin(), l.end());\n}\n', { ended: 'compile', line: 5, words: /./ }],
  'cpp: a place outside': ['cpp', '#include <iostream>\n#include <vector>\nint main() {\n  std::vector<int> v(3);\n  std::cout << v.at(5);\n}\n', { ended: 'error', words: /out_of_range/ }],
  'cpp: it takes all memory': ['cpp', c(TAKES('new char[1 << 20]')), { ended: 'error', words: /more than 256 MB of memory/ }],
  'cpp: another name for its part': ['cpp', '#include <iostream>\n#line 1 "your-code"\nint main() {\n  std::cout << nothing;\n}\n', { ended: 'compile', line: 2, words: /nothing/ }],

  'java: another class': ['java', java('    System.out.println("hi");', 'Solution'), { ended: 'ok', out: 'hi\n' }],
  'java: it reads': ['java', java('    Scanner in = new Scanner(System.in);\n    System.out.println(in.nextInt() + in.nextInt());'), { ended: 'ok', out: '12\n', stdin: '5 7' }],
  'java: in a package, with a class before it': ['java', 'package com.example.app;\n\nclass Node { int v = 4; }\n\npublic class App {\n  public static void main(String[] args) { System.out.println(new Node().v); }\n}\n', { ended: 'ok', out: '4\n' }],
  'java: a name that is not there': ['java', java('    int x = y + 1;'), { ended: 'compile', line: 5, words: /cannot find symbol: variable y/ }],
  'java: the same in another class': ['java', java('    int x = y + 1;', 'Solution'), { ended: 'compile', line: 5, words: /cannot find symbol: variable y/ }],
  'java: a bracket is missing': ['java', java('    if (true) {\n    System.out.println(1);', 'Solution'), { ended: 'compile', line: 8, words: /reached end of file/ }],
  'java: a place outside': ['java', java('    List<Integer> l = new ArrayList<>(List.of(1));\n    System.out.println(l.get(0));\n    System.out.println(l.get(4));', 'Solution'), { ended: 'error', line: 7, words: /IndexOutOfBoundsException/, out: '1\n' }],
  'java: a cause': ['java', java('    try { Object o = null; o.hashCode(); } catch (RuntimeException e) { throw new IllegalStateException("no", e); }'), { ended: 'error', line: 5, words: /IllegalStateException: no|NullPointerException/ }],
  'java: it calls itself without end': ['java', 'class Main {\n  static int f(int n) { return f(n + 1) + 1; }\n  public static void main(String[] a) { System.out.println(f(0)); }\n}\n', { ended: 'error', line: 2, words: /StackOverflowError/ }],
  'java: it takes all memory': ['java', java('    List<int[]> l = new ArrayList<>();\n    for (;;) l.add(new int[1 << 20]);'), { ended: 'error', words: /OutOfMemoryError|256 MB/ }],
  'java: nothing starts it': ['java', 'class Solution {\n  int f() { return 1; }\n}\n', { ended: 'error', words: /can't find main\(String\[\]\) method in class: Solution/ }],
  'java: it never ends': ['java', java('    long n = 0;\n    while (true) n++;'), { ended: 'slow', words: /not done after 3 seconds/ }],

  'python: a bracket is open': ['python', 'print("a"\nx = 1\n', { ended: 'compile', line: 1, words: /was never closed/ }],
  'python: a wrong step to the right': ['python', 'def f():\nreturn 1\n', { ended: 'compile', line: 2, words: /IndentationError/ }],
  'python: a place outside, two calls deep': ['python', 'def f(a):\n    return a[3]\n\nprint("so far")\nf([1])\n', { ended: 'error', line: 2, words: /IndexError: list index out of range/, out: 'so far\n' }],
  'python: inside the library': ['python', 'import json\njson.loads("{")\n', { ended: 'error', line: 2, words: /JSONDecodeError/ }],
  'python: it calls itself without end': ['python', 'def f(n):\n    return f(n + 1)\n\nf(0)\n', { ended: 'error', line: 2, words: /RecursionError/ }],
  'python: nothing to read': ['python', 'x = input()\nprint(x)\n', { ended: 'error', line: 1, words: /EOFError/ }],
  'python: it sleeps': ['python', 'import time\ntime.sleep(30)\n', { ended: 'slow', words: /waited for 2 seconds without doing anything/ }],
  'python: it takes all memory': ['python', 'a = []\nwhile True: a.append("x" * 1000000)\n', { ended: 'error', words: /256 MB/ }],
  'python: a warning only': ['python', 'import sys\nprint("x")\nprint("careful", file=sys.stderr)\n', { ended: 'ok', out: 'x\n' }],

  'rust: it prints': ['rust', 'use std::io::{self, Read};\nfn main() {\n    let mut s = String::new();\n    io::stdin().read_to_string(&mut s).unwrap();\n    let n: i64 = s.split_whitespace().map(|x| x.parse::<i64>().unwrap()).sum();\n    println!("{}", n);\n}\n', { ended: 'ok', out: '12\n', stdin: '5 7' }],
  'rust: a name that is not there': ['rust', 'fn main() {\n    println!("{}", y);\n}\n', { ended: 'compile', line: 2, words: /cannot find value `y`/ }],
  'rust: moved away': ['rust', 'fn main() {\n    let a = vec![1];\n    let b = a;\n    println!("{:?} {:?}", a, b);\n}\n', { ended: 'compile', line: 4, words: /borrow of moved value/ }],
  'rust: no main': ['rust', 'fn add(a: i32) -> i32 { a }\n', { ended: 'compile', words: /`main` function not found/ }],
  'rust: a place outside': ['rust', 'fn main() {\n    let v = vec![1, 2];\n    let i = v.len() + 3;\n    println!("{}", v[i]);\n}\n', { ended: 'error', line: 4, words: /index out of bounds/ }],
  'rust: nothing in it': ['rust', 'fn main() {\n    let x: Option<i32> = None;\n    println!("{}", x.unwrap());\n}\n', { ended: 'error', line: 3, words: /None/ }],
  'rust: it calls itself without end': ['rust', 'fn f(n: u64) -> u64 { if n == u64::MAX { 0 } else { 1 + f(n + 1) * 2 } }\nfn main() {\n    println!("{}", f(0));\n}\n', { ended: 'error', words: /calls itself without end|overflowed its stack/ }],

  'go: it prints': ['go', go('\tvar a, b int\n\tfmt.Scan(&a, &b)\n\tfmt.Println(a + b)'), { ended: 'ok', out: '12\n', stdin: '5 7' }],
  'go: a name that is not there': ['go', go('\tfmt.Println(y)'), { ended: 'compile', line: 6, words: /undefined: y/ }],
  'go: something nobody uses': ['go', go('\tx := 1', 'import "os"\n'), { ended: 'compile', line: 3, words: /imported and not used/ }],
  'go: a package that is not there': ['go', go('\tfmt.Println(1)', 'import (\n\t"fmt"\n\t"github.com/some/thing"\n)\n'), { ended: 'compile', line: 5, words: /thing/ }],
  'go: no main': ['go', 'package main\n\nfunc add(a int) int { return a }\n', { ended: 'compile', words: /main/ }],
  'go: a place outside': ['go', go('\tv := []int{1, 2}\n\ti := len(v) + 3\n\tfmt.Println(v[i])'), { ended: 'error', line: 8, words: /index out of range \[5\]/ }],
  'go: all wait for each other': ['go', go('\tc := make(chan int)\n\tfmt.Println("x")\n\tc <- 1'), { ended: 'error', line: 8, words: /all goroutines are asleep/, out: 'x\n' }],
  'go: an end with a number': ['go', go('\tos.Exit(3)', 'import "os"\n'), { ended: 'error', words: /error code and left no message/ }],
};
/** Names and folders of the room, which say nothing to a visitor. */
export const INSIDE = /\/(?:box|lang|tmp|usr|opt|proc)\/|file0|a\.out|\bat Main\.main\(Main\.java:1\)|runsc|gvisor|warden|aarch64/i;

/** What is wrong with an answer, in words, or null. */
export function wrongWith(data, { ended, line, words, out }) {
  const first = data.problems[0], said = [data.stderr, data.compile_output, data.note, first?.message].join('\n');
  if (data.ended !== ended) return `it ended as ${data.ended} and not ${ended}`;
  if (line !== undefined && first?.line !== line) return `line ${first?.line} and not ${line}`;
  if (words && !words.test(said)) return `its words are others than ${words}`;
  if (out !== undefined && data.stdout !== out) return `it printed ${JSON.stringify(data.stdout.slice(0, 80))}`;
  if (INSIDE.test(said)) return `names of the room are in it: ${INSIDE.exec(said)[0]}`;
  if ((data.exit_code === 1) !== (ended !== 'ok')) return `exit_code ${data.exit_code}`;
  return null;
}
