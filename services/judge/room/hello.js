// One small program for each language, written for its oldest version. Reads whole numbers, one a line, and answers each with its double.
// The setup runs them in every version before it says that the version works, and measures with them what a start costs.
// How fast this server is, in the three things that count: computing, system calls, and lines that are printed one by one.
export const SPEED = `#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <sys/syscall.h>
int main(void) {
  char what[20]; if (scanf("%19s", what) != 1) return 1;
  if (!strcmp(what, "compute")) { unsigned x = 2463534242u, s = 0; for (int i = 0; i < 100000000; i++) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; s += x & 255; } printf("%u\\n", s); }
  if (!strcmp(what, "calls")) { int n = 0; for (int i = 0; i < 100000; i++) n += syscall(SYS_getppid) >= 0; printf("%d\\n", n); }
  if (!strcmp(what, "lines")) for (int i = 0; i < 30000; i++) { printf("%d\\n", i); fflush(stdout); }
}
`
export const HELLO = {
  c: '#include <stdio.h>\nint main(void) { long n; while (scanf("%ld", &n) == 1) { printf("%ld\\n", n * 2); fflush(stdout); } return 0; }\n',
  cpp: '#include <bits/stdc++.h>\nusing namespace std;\nint main() { vector<long long> v; long long n; while (cin >> n) { v.push_back(n * 2); cout << v.back() << endl; } }\n',
  java: 'import java.io.*;\nimport java.util.*;\npublic class Main {\n  public static void main(String[] a) throws IOException {\n    BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n    List<Long> all = new ArrayList<>();\n    for (String s; (s = in.readLine()) != null;) { all.add(Long.parseLong(s.trim()) * 2); System.out.println(all.get(all.size() - 1)); }\n  }\n}\n',
  python: 'import sys\nfor line in sys.stdin:\n    print(int(line) * 2, flush=True)\n',
  js: 'let rest = ""\nprocess.stdin.on("data", (d) => { rest += d; const lines = rest.split("\\n"); rest = lines.pop(); for (const l of lines) process.stdout.write(Number(l) * 2 + "\\n") })\n',
  ts: 'import * as fs from "fs"\nconst b: Buffer = Buffer.alloc(65536)\nlet rest: string = ""\nfor (;;) {\n  let n: number = 0\n  try { n = fs.readSync(0, b, 0, b.length, null) } catch (e) { break }\n  if (!n) break\n  rest += b.toString("utf8", 0, n)\n  const lines: string[] = rest.split("\\n"); rest = lines.pop() as string\n  for (const l of lines) fs.writeSync(1, Number(l) * 2 + "\\n")\n}\n',
  rust: 'use std::io::{self, BufRead, Write};\nfn main() {\n    let out = io::stdout();\n    for line in io::stdin().lock().lines() {\n        let n: i64 = line.unwrap().trim().parse().unwrap();\n        let mut o = out.lock();\n        writeln!(o, "{}", n * 2).unwrap();\n        o.flush().unwrap();\n    }\n}\n',
  go: 'package main\n\nimport (\n\t"bufio"\n\t"fmt"\n\t"os"\n\t"sort"\n)\n\nfunc main() {\n\tin := bufio.NewReader(os.Stdin)\n\tall := []int{}\n\tfor {\n\t\tvar n int\n\t\tif _, err := fmt.Fscan(in, &n); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tall = append(all, n)\n\t\tfmt.Println(n * 2)\n\t}\n\tsort.Ints(all)\n}\n',
  csharp: 'using System;\nusing System.Collections.Generic;\nclass Program {\n  static void Main() {\n    var all = new List<long>();\n    string s;\n    while ((s = Console.ReadLine()) != null) { all.Add(long.Parse(s) * 2); Console.WriteLine(all[all.Count - 1]); }\n  }\n}\n',
  kotlin: 'fun main() {\n    val all = mutableListOf<Long>()\n    while (true) {\n        val s = readLine() ?: break\n        all.add(s.trim().toLong() * 2)\n        println(all.last())\n    }\n}\n',
}
