// One program for each language that does what its first line says, written for the oldest version we have:
//   hello · compute <rounds> · sum (then many numbers) · loop · memory · hold <MB> · output · crash
export const PROGRAMS = {
  c: `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
int main(void) {
  char what[32]; if (scanf("%31s", what) != 1) return 9;
  if (!strcmp(what, "hello")) puts("hello");
  else if (!strcmp(what, "compute")) { long n; scanf("%ld", &n); unsigned x = 2463534242u, sum = 0; while (n--) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; sum += x & 255; } printf("%u\\n", sum); }
  else if (!strcmp(what, "sum")) { long long s = 0, v; while (scanf("%lld", &v) == 1) s += v; printf("%lld\\n", s); }
  else if (!strcmp(what, "loop")) { volatile unsigned i = 0; for (;;) i++; }
  else if (!strcmp(what, "memory")) for (;;) { char *p = malloc(1 << 20); if (!p) return 7; memset(p, 1, 1 << 20); }
  else if (!strcmp(what, "output")) for (;;) puts("more and more and more of it");
  else if (!strcmp(what, "hold")) { int n, i; scanf("%d", &n); char **all = malloc(n * sizeof *all); for (i = 0; i < n; i++) { all[i] = malloc(1 << 20); if (!all[i]) return 7; memset(all[i], 1, 1 << 20); } for (i = 0; i < n; i++) if (!all[i][5]) return 8; printf("%d\\n", n); }
  else if (!strcmp(what, "crash")) { volatile int *p = 0; *p = 1; }
  return 0;
}
`,
  cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
  ios::sync_with_stdio(false); cin.tie(nullptr);
  string what; cin >> what;
  if (what == "hello") cout << "hello" << endl;
  else if (what == "compute") { long n; cin >> n; unsigned x = 2463534242u, sum = 0; while (n--) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; sum += x & 255; } cout << sum << endl; }
  else if (what == "sum") { long long s = 0, v; while (cin >> v) s += v; cout << s << endl; }
  else if (what == "loop") { volatile unsigned i = 0; for (;;) i++; }
  else if (what == "memory") { vector<vector<char>> all; for (;;) all.emplace_back(1 << 20, 1); }
  else if (what == "output") for (;;) cout << "more and more and more of it\\n";
  else if (what == "hold") { int n; cin >> n; vector<vector<char>> all; for (int i = 0; i < n; i++) all.emplace_back(1 << 20, 1); int s = 0; for (auto &v : all) s += v[5]; cout << s << endl; }
  else if (what == "crash") { vector<int> v(3); cout << v.at(5) << endl; }
}
`,
  java: `import java.io.*;
import java.util.*;
public class Main {
  public static void main(String[] a) throws IOException {
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
    String[] w = in.readLine().trim().split(" ");
    switch (w[0]) {
      case "hello": System.out.println("hello"); break;
      case "compute": { long n = Long.parseLong(w[1]); int x = (int) 2463534242L, sum = 0; while (n-- > 0) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; sum += x & 255; } System.out.println(sum & 0xffffffffL); break; }
      case "sum": { long s = 0; for (String l; (l = in.readLine()) != null;) { StringTokenizer t = new StringTokenizer(l); while (t.hasMoreTokens()) s += Long.parseLong(t.nextToken()); } System.out.println(s); break; }
      case "loop": for (int i = 0; ; i++) if (i == -1) Thread.yield();
      case "memory": { List<byte[]> all = new ArrayList<>(); for (;;) all.add(new byte[1 << 20]); }
      case "output": { PrintStream o = new PrintStream(new FileOutputStream(FileDescriptor.out), false); for (;;) o.println("more and more and more of it"); }
      case "hold": { List<byte[]> all = new ArrayList<>(); int n = Integer.parseInt(w[1]); for (int i = 0; i < n; i++) { byte[] b = new byte[1 << 20]; Arrays.fill(b, (byte) 1); all.add(b); } System.out.println(all.size()); break; }
      case "crash": { int[] v = new int[3]; System.out.println(v[w.length + 5]); }
    }
  }
}
`,
  python: `import sys
def main():
    w = sys.stdin.readline().split()
    if w[0] == "hello": print("hello")
    elif w[0] == "compute":
        x, s = 2463534242, 0
        for _ in range(int(w[1])):
            x ^= (x << 13) & 0xffffffff; x ^= x >> 17; x ^= (x << 5) & 0xffffffff; s += x & 255
        print(s & 0xffffffff)
    elif w[0] == "sum": print(sum(map(int, sys.stdin.read().split())))
    elif w[0] == "loop":
        while True: pass
    elif w[0] == "memory":
        a = []
        while True: a.append(bytearray(b"1") * (1 << 20))
    elif w[0] == "output":
        while True: print("more and more and more of it")
    elif w[0] == "hold":
        a = [bytearray(b"1") * (1 << 20) for _ in range(int(w[1]))]; print(len(a))
    elif w[0] == "crash": print([1, 2, 3][5])
main()
`,
  js: `const fs = require("fs")
const text = fs.readFileSync(0, "utf8"), first = text.slice(0, (text + "\\n").indexOf("\\n")), w = first.trim().split(" ")
if (w[0] === "hello") console.log("hello")
else if (w[0] === "compute") { let x = 2463534242 | 0, s = 0; for (let n = Number(w[1]); n > 0; n--) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; s = (s + (x & 255)) | 0 } console.log(s >>> 0) }
else if (w[0] === "sum") { let s = 0; for (const v of text.slice(first.length).split(/\\s+/)) s += Number(v); console.log(String(s)) }
else if (w[0] === "loop") for (;;) {}
else if (w[0] === "memory") { const all = []; for (;;) all.push(new Array(131072).fill(1.5)) }
else if (w[0] === "output") for (;;) fs.writeSync(1, "more and more and more of it\\n".repeat(100))
else if (w[0] === "hold") { const all = []; for (let i = 0; i < Number(w[1]); i++) all.push(new Array(131072).fill(1.5)); console.log(String(all.length)) }
else if (w[0] === "crash") console.log(null.x)
`,
  ts: `import * as fs from "fs"
const text: string = fs.readFileSync(0, "utf8"), first: string = text.slice(0, (text + "\\n").indexOf("\\n")), w: string[] = first.trim().split(" ")
if (w[0] === "hello") console.log("hello")
else if (w[0] === "compute") { let x: number = 2463534242 | 0, s: number = 0; for (let n = Number(w[1]); n > 0; n--) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; s = (s + (x & 255)) | 0 } console.log(s >>> 0) }
else if (w[0] === "sum") { let s: number = 0; for (const v of text.slice(first.length).split(/\\s+/)) s += Number(v); console.log(String(s)) }
else if (w[0] === "loop") for (;;) {}
else if (w[0] === "memory") { const all: number[][] = []; for (;;) all.push(new Array(131072).fill(1.5)) }
else if (w[0] === "output") for (;;) fs.writeSync(1, "more and more and more of it\\n".repeat(100))
else if (w[0] === "hold") { const all: number[][] = []; for (let i = 0; i < Number(w[1]); i++) all.push(new Array(131072).fill(1.5)); console.log(String(all.length)) }
else if (w[0] === "crash") console.log((null as any).x)
`,
  rust: `use std::io::{self, Read, Write};
fn main() {
    let mut text = String::new();
    io::stdin().read_to_string(&mut text).unwrap();
    let mut w = text.split_ascii_whitespace();
    match w.next().unwrap() {
        "hello" => println!("hello"),
        "compute" => { let n: u64 = w.next().unwrap().parse().unwrap(); let (mut x, mut s) = (2463534242u32, 0u32); for _ in 0..n { x ^= x << 13; x ^= x >> 17; x ^= x << 5; s = s.wrapping_add(x & 255); } println!("{}", s) }
        "sum" => { let s: i64 = w.map(|v| v.parse::<i64>().unwrap()).sum(); println!("{}", s) }
        "loop" => { let mut i = 0u32; loop { i = std::hint::black_box(i.wrapping_add(1)); } }
        "memory" => { let mut all: Vec<Vec<u8>> = Vec::new(); loop { all.push(vec![1u8; 1 << 20]); } }
        "output" => { let o = io::stdout(); let mut o = io::BufWriter::new(o.lock()); loop { o.write_all(b"more and more and more of it\\n").unwrap(); } }
        "hold" => { let n: usize = w.next().unwrap().parse().unwrap(); let all: Vec<Vec<u8>> = (0..n).map(|_| vec![1u8; 1 << 20]).collect(); println!("{}", all.iter().map(|v| v[5] as usize).sum::<usize>()) }
        "crash" => { let v = vec![1, 2, 3]; let i = text.len(); println!("{}", v[i]) }
        _ => {}
    }
}
`,
  go: `package main

import (
	"bufio"
	"fmt"
	"os"
)

func main() {
	in := bufio.NewReaderSize(os.Stdin, 1<<20)
	out := bufio.NewWriter(os.Stdout)
	defer out.Flush()
	var what string
	fmt.Fscan(in, &what)
	switch what {
	case "hello":
		fmt.Fprintln(out, "hello")
	case "compute":
		var n int
		fmt.Fscan(in, &n)
		x, s := uint32(2463534242), uint32(0)
		for ; n > 0; n-- {
			x ^= x << 13
			x ^= x >> 17
			x ^= x << 5
			s += x & 255
		}
		fmt.Fprintln(out, s)
	case "sum":
		s, v, any := 0, 0, false
		for {
			c, err := in.ReadByte()
			if err == nil && c >= '0' && c <= '9' {
				v = v*10 + int(c-'0')
				any = true
			} else {
				if any {
					s += v
				}
				v, any = 0, false
				if err != nil {
					break
				}
			}
		}
		fmt.Fprintln(out, s)
	case "loop":
		for i := 0; ; i++ {
			if i < 0 {
				fmt.Fprintln(out, i)
			}
		}
	case "memory":
		all := [][]byte{}
		for {
			b := make([]byte, 1<<20)
			for i := range b {
				b[i] = 1
			}
			all = append(all, b)
		}
	case "output":
		for {
			fmt.Fprintln(out, "more and more and more of it")
		}
	case "hold":
		var n int
		fmt.Fscan(in, &n)
		all := [][]byte{}
		for i := 0; i < n; i++ {
			b := make([]byte, 1<<20)
			for k := range b {
				b[k] = 1
			}
			all = append(all, b)
		}
		fmt.Fprintln(out, len(all))
	case "crash":
		v := []int{1, 2, 3}
		i := 5
		fmt.Fprintln(out, v[i])
	}
}
`,
  csharp: `using System;
using System.Collections.Generic;
using System.IO;
class Program {
  static void Main() {
    var all = new StreamReader(Console.OpenStandardInput(), System.Text.Encoding.ASCII, false, 1 << 16);
    var w = all.ReadLine().Trim().Split(' ');
    switch (w[0]) {
      case "hello": Console.WriteLine("hello"); break;
      case "compute": { long n = long.Parse(w[1]); uint x = 2463534242u, s = 0; while (n-- > 0) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; s += x & 255; } Console.WriteLine(s); break; }
      case "sum": { long s = 0; string l; while ((l = all.ReadLine()) != null) foreach (var v in l.Split(' ', StringSplitOptions.RemoveEmptyEntries)) s += long.Parse(v); Console.WriteLine(s); break; }
      case "loop": for (uint i = 0; ; i++) if (i == uint.MaxValue) i = 0;
      case "memory": { var keep = new List<byte[]>(); for (;;) { var b = new byte[1 << 20]; Array.Fill(b, (byte)1); keep.Add(b); } }
      case "output": for (;;) Console.WriteLine("more and more and more of it");
      case "hold": { var keep = new List<byte[]>(); var n = int.Parse(w[1]); for (var i = 0; i < n; i++) { var b = new byte[1 << 20]; Array.Fill(b, (byte)1); keep.Add(b); } Console.WriteLine(keep.Count); break; }
      case "crash": { var v = new int[3]; var i = w.Length + 5; Console.WriteLine(v[i]); break; }
    }
  }
}
`,
  kotlin: `import java.io.*
import java.util.*
fun main() {
    val input = BufferedReader(InputStreamReader(System.\`in\`))
    val w = input.readLine().trim().split(" ")
    when (w[0]) {
        "hello" -> println("hello")
        "compute" -> { var n = w[1].toLong(); var x = 2463534242L.toInt(); var s = 0; while (n-- > 0) { x = x xor (x shl 13); x = x xor (x ushr 17); x = x xor (x shl 5); s += x and 255 }; println(s.toLong() and 0xffffffffL) }
        "sum" -> { var s = 0L; while (true) { val l = input.readLine() ?: break; val t = StringTokenizer(l); while (t.hasMoreTokens()) s += t.nextToken().toLong() }; println(s) }
        "loop" -> { var i = 0; while (true) { i++; if (i == -1) Thread.yield() } }
        "memory" -> { val all = ArrayList<ByteArray>(); while (true) all.add(ByteArray(1 shl 20)) }
        "output" -> { while (true) println("more and more and more of it") }
        "hold" -> { val all = ArrayList<ByteArray>(); repeat(w[1].toInt()) { all.add(ByteArray(1 shl 20) { 1 }) }; println(all.size) }
        "crash" -> { val v = intArrayOf(1, 2, 3); println(v[w.size + 5]) }
    }
}
`,
}

/** How many rounds of "compute" a language gets, so that each takes some tenths of a second. */
export const ROUNDS = { c: 200e6, cpp: 200e6, java: 200e6, python: 1e6, js: 100e6, ts: 100e6, rust: 200e6, go: 200e6, csharp: 200e6, kotlin: 200e6, pypy: 50e6 }

/** What "compute" has to say after so many rounds. */
export function checksum(n) { let x = 2463534242 | 0, s = 0; for (; n > 0; n--) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; s = (s + (x & 255)) | 0 } return String(s >>> 0) }
