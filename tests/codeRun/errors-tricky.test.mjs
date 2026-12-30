// Texts that once got through the cleaning, or lost something in it. Written after the forms of
// the real tools; what the sandbox itself has sent stands in errors/sandbox.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readRun } from '../../services/codeRun/runErrors.js';

const L = (...l) => `${l.join('\n')}\n`;
const twice = (s) => s + s;
const NOBIN = "chmod: cannot access 'a.out': No such file or directory";
const NORUST = "chmod: cannot access 'binary': No such file or directory";
const KEEP = 'Sandbox keeper received fatal signal 6\n';
const LEAK = /\/piston|\/box|file0|a\.out|\/tmp\/cc|chmod: cannot|exit status \d|your code:\d/;
const clean = (r) => !LEAK.test(r.text) && !LEAK.test(JSON.stringify(r.problems));
const rustc = (...lines) => twice(L(...lines, '', 'error: aborting due to previous error', '', NORUST));
const gcc = (...lines) => twice(L(...lines, NOBIN));
const ABORTED = '/piston/packages/gcc/10.2.0/run: line 6:     3 Aborted                 (core dumped) ./a.out "$@"';
const GO = '/piston/packages/go/1.16.2/src/';

const cases = [
  // Rust: the wrong label in the message
  { name: 'rust E0061, one argument missing', language: 'rust', stderr: rustc('error[E0061]: this function takes 2 arguments but 1 argument was supplied', ' --> file0.code:4:5', '  |', '4 |     add(1);', '  |     ^^^--- an argument of type `i32` is missing', '  |', 'note: function defined here', ' --> file0.code:1:4', '  |', '1 | fn add(a: i32, b: i32) -> i32 { a + b }', '  |    ^^^ ------  ------'), right: (r) => !/---/.test(r.problems[0].message) },
  { name: 'rust E0061, one argument too many', language: 'rust', stderr: rustc('error[E0061]: this function takes 1 argument but 2 arguments were supplied', ' --> file0.code:4:5', '  |', '4 |     add(1, 2);', '  |     ^^^    - argument of type `{integer}` unexpected'), right: (r) => !/supplied: -/.test(r.problems[0].message) },
  { name: 'rust E0369', language: 'rust', stderr: rustc('error[E0369]: binary operation `==` cannot be applied to type `P`', ' --> file0.code:4:10', '  |', '4 |     if a == b {}', '  |        - ^^ - P', '  |        |', '  |        P'), right: (r) => !/: - P$/.test(r.problems[0].message) },
  // Go: continuation lines
  { name: 'go redeclared', language: 'go', stderr: L('# command-line-arguments', './file0.code.go:9:6: add redeclared in this block', '\tprevious declaration at ./file0.code.go:5:24'), right: clean },
  { name: 'go redeclared with own', language: 'go', own: { offset: 3, lines: 9 }, stderr: L('# command-line-arguments', './file0.code.go:9:6: add redeclared in this block', '\tprevious declaration at ./file0.code.go:5:24'), right: (r) => clean(r) && !/5:24/.test(r.text) },
  { name: 'go duplicate case', language: 'go', stderr: L('# command-line-arguments', './file0.code.go:9:7: duplicate case 1 in switch', '\tprevious case at ./file0.code.go:8:7'), right: clean },
  // Go: a standard package that does not exist
  { name: 'go package not in GOROOT', language: 'go', stderr: L(`file0.code.go:4:2: package maths is not in GOROOT (${GO}maths)`), right: clean },
  // Go: frames with fp, sp and pc
  { name: 'go endless recursion', language: 'go', stderr: L('runtime: goroutine stack exceeds 1000000000-byte limit', 'fatal error: stack overflow', '', 'runtime stack:', 'runtime.throw(0x496ac4, 0xe)', `\t${GO}runtime/panic.go:1117 +0x72`, '', 'goroutine 1 [running]:', 'main.down(0x1, 0x0)', '\t/box/submission/file0.code.go:5 +0x4d fp=0xc0200e03a0 sp=0xc0200e0398 pc=0x45d8ed') + KEEP, right: (r) => clean(r) && r.problems[0].line === 5 },
  { name: 'go concurrent map writes', language: 'go', stderr: L('fatal error: concurrent map writes', '', 'goroutine 19 [running]:', 'runtime.throw(0x4c9d0e, 0x15)', `\t${GO}runtime/panic.go:1117 +0x72 fp=0xc00003c738 sp=0xc00003c708 pc=0x434012`, 'main.main.func1(0xc000100180)', '\t/box/submission/file0.code.go:8 +0x45 fp=0xc00003c7d8 sp=0xc00003c778 pc=0x4970c5', 'created by main.main', '\t/box/submission/file0.code.go:7 +0x5f', 'exit status 2'), right: (r) => clean(r) && r.problems[0].line === 8 },
  // Columns that count bytes
  { name: 'c column after two umlauts', language: 'c', code: '#include <stdio.h>\nint main(void) {\n  printf("größe %d\\n", v);\n}', stderr: gcc("file0.code.c: In function 'main':", "file0.code.c:3:26: error: 'v' undeclared (first use in this function)"), right: (r) => r.problems[0].column === 24 },
  { name: 'go column after two umlauts', language: 'go', code: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("größe ist", v)\n}\n', stderr: L('# command-line-arguments', './file0.code.go:6:29: undefined: v'), right: (r) => r.problems[0].column === 27 },
  // Words without an end of line before the crash
  { name: 'c assert behind words', language: 'c', stderr: L("x is 2a.out: file0.code.c:5: main: Assertion `x > 3' failed.", ABORTED), right: clean },
  { name: 'rust panic behind words', language: 'rust', stderr: L("value 3thread 'main' panicked at 'boom', file0.code:14:5"), right: (r) => clean(r) && r.problems[0]?.line === 14 },
  { name: 'go exit status behind words', language: 'go', stderr: 'bad inputexit status 1\n', right: clean },
  { name: 'java exception behind words', language: 'java', stderr: L('xException in thread "main" java.lang.IllegalStateException: a', '\tat Main.main(file0.code.java:9)'), right: (r) => r.problems[0]?.line === 9 },
  { name: 'go panic behind words', language: 'go', stderr: L('xpanic: boom', '', 'goroutine 1 [running]:', 'main.main()', '\t/box/submission/file0.code.go:5 +0x39', 'exit status 2'), right: (r) => r.problems[0]?.line === 5 },
  // Ends, headings and lines that are not a mistake of their own
  { name: 'go ended by itself after 3 seconds', language: 'go', ms: 3100, stderr: L('bad input', 'exit status 1'), right: (r) => r.ended === 'error' },
  { name: 'rust warning with a gap, then another', language: 'rust', ran: true, stdout: 'x\n', stderr: L('warning: unused `Map` that must be used', ' --> file0.code:3:5', '  |', '3 | /     v.iter().map(|x| {', '4 | |         let y = x + 1;', '... |', '8 | |     });', '  | |_______^', '', 'warning: function `unused` is never used', '  --> file0.code:12:4', '   |', '12 | fn unused() {}', '   |    ^^^^^^', '', 'warning: 2 warnings emitted', ''), right: (r) => clean(r) && r.problems.length === 2 },
  { name: 'c warning, then return 1', language: 'c', stderr: L("file0.code.c: In function 'main':", "file0.code.c:4:13: warning: initialization of 'char *' from 'int' makes pointer from integer without a cast [-Wint-conversion]"), right: (r) => r.note !== '' },
  { name: 'go too many errors', language: 'go', stderr: L('# command-line-arguments', './file0.code.go:14:2: undefined: x9', './file0.code.go:14:2: too many errors'), right: (r) => r.problems.length === 1 },
  { name: 'go not a main package', language: 'go', stderr: 'go run: cannot run non-main package\n', right: (r) => r.ended === 'compile' },
  // C and C++
  { name: 'c assembler', language: 'c', stderr: gcc('file0.code.c: Assembler messages:', "file0.code.c:4: Error: no such instruction: `foo %eax'"), right: (r) => clean(r) && r.ended === 'compile' },
  { name: 'c relocation', language: 'c', stderr: gcc("/tmp/ccXY12ab.o: in function `main':", "file0.code.c:(.text+0x1a): relocation truncated to fit: R_X86_64_PC32 against symbol `b' defined in .bss section in /tmp/ccXY12ab.o", 'collect2: error: ld returned 1 exit status'), right: (r) => clean(r) && r.ended === 'compile' },
  { name: 'c sysmalloc', language: 'c', stderr: L("a.out: malloc.c:2401: sysmalloc: Assertion `(old_top == initial_top (av) && old_size == 0)' failed.", ABORTED), right: clean },
  { name: 'cpp _GLIBCXX_DEBUG', language: 'cpp', stderr: L('/piston/packages/gcc/10.2.0/include/c++/10.2.0/debug/vector:427:', 'In function:', '', 'Error: attempt to subscript container with out-of-bounds index 5, but ', 'container only holds 2 elements.', ABORTED), right: clean },
  { name: 'cpp skipped contexts', language: 'cpp', stderr: gcc("file0.code.cpp: In instantiation of 'constexpr int f() [with int N = -889]':", 'file0.code.cpp:1:46:   [ skipping 890 instantiation contexts, use -ftemplate-backtrace-limit=0 to disable ]', 'file0.code.cpp:3:14:   required from here', 'file0.code.cpp:1:46: error: x'), right: clean },
  // Cut off, hidden or loud
  { name: 'java cut inside a name', language: 'java', stderr: `${L('file0.code.java:3: error: cannot find symbol', '    foo();', '    ^')}file0.co${KEEP}`, right: clean },
  { name: 'rust help of a hidden warning', language: 'rust', ran: true, stdout: 'x\n', own: { offset: 2, lines: 5 }, stderr: L('warning: unused `Result` that must be used', '  --> file0.code:20:5', '   |', '20 |     foo();', '   |     ^^^^^^', 'help: use `let _ = ...` to ignore the resulting value', '   |', '20 |     let _ = foo();', '', 'warning: 1 warning emitted', ''), right: (r) => !/help:/.test(r.text) },
  { name: 'rust too much printed after a warning', language: 'rust', stderr: L('warning: unused variable: `t`', ' --> file0.code:2:9', '  |', '2 |     let t = 3;', '  |         ^', '', 'warning: 1 warning emitted', '') + 'error: bad line\n'.repeat(80) + KEEP, right: (r) => r.ended === 'loud' },
  { name: 'java method with an umlaut', language: 'java', stderr: L('Exception in thread "main" java.lang.IllegalStateException: a', '\tat Main.größe(file0.code.java:4)'), right: clean },
  // Python and JavaScript
  { name: 'python trace cut off', language: 'python', stderr: L('Traceback (most recent call last):', '  File "/box/submission/file0.code", line 5, in load', '    return json.loads(text)', '  File "/piston/packages/python/3.10.0/lib/python3.10/json/__init__.py", line 346, in loads') + KEEP, right: (r) => r.ended === 'error' },
  { name: 'python class inside a function', language: 'python', stderr: L('Traceback (most recent call last):', '  File "/box/submission/file0.code", line 5, in <module>', '    load()', 'load.<locals>.MyError: x'), right: (r) => r.problems[0]?.line === 5 },
  { name: 'python fatal error', language: 'python', stderr: L('Fatal Python error: _Py_CheckRecursiveCall: Cannot recover from stack overflow.', 'Python runtime state: initialized', '', 'Current thread 0x00007f1234567740 (most recent call first):', '  File "/box/submission/file0.code", line 4 in f'), right: clean },
  { name: 'javascript requireStack comes first', language: 'javascript', stderr: '  requireStack: [\n', right: () => true },
  { name: 'python name with an umlaut', language: 'python', stderr: L('Traceback (most recent call last):', '  File "/box/submission/file0.code", line 2, in <module>', '    raise Überlauf("x")', 'Überlauf: x'), right: (r) => r.problems[0]?.line === 2 },
  { name: 'python words behind print_stack', language: 'python', stderr: L('  File "/box/submission/file0.code", line 4, in <module>', '    f()', '  File "/box/submission/file0.code", line 3, in f', '    traceback.print_stack()', 'total: 5'), right: (r) => !r.problems.length },
  { name: 'javascript AggregateError', language: 'javascript', stderr: L('/box/submission/file0.code:1', 'throw new AggregateError([new Error("a"), new TypeError("b")], "many");', '^', '', 'AggregateError: many', '    at Object.<anonymous> (/box/submission/file0.code:1:7)', '    at node:internal/main/run_main_module:33:47 {', '  [errors]: [', '    Error: a', '        at Object.<anonymous> (/box/submission/file0.code:1:27)', '        at node:internal/main/run_main_module:33:47,', '    TypeError: b', '        at Object.<anonymous> (/box/submission/file0.code:1:43)', '        at node:internal/main/run_main_module:33:47', '  ]', '}', '', 'Node.js v26.15.1'), right: (r) => !/node:internal/.test(r.text) },
  { name: 'javascript crash in a line too long to come through', language: 'javascript', stderr: L('/box/submission/file0.code:1') + KEEP, right: (r) => clean(r) && r.ended === 'error' && r.text === 'Line 1' },
  // The algorithm library names the visitor's part inside the program and says nothing more
  { name: 'cpp #line without own', language: 'cpp', code: '#include <vector>\n#line 1 "your-code"\nint f() {\n  return x;\n}\nint main() {}', stderr: gcc("your-code: In function 'int f()':", "your-code:2:10: error: 'x' was not declared in this scope", '    2 |   return x;', '      |          ^'), right: (r) => clean(r) && r.ended === 'compile' && r.problems[0].line === 2 && !/your-code/.test(r.text) && r.text.split('error: ').length === 2 },
  { name: 'cpp #line without own, a mistake in the part around it', language: 'cpp', code: '#include <vector>\n#line 1 "your-code"\nint f(int a) {}\n', stderr: gcc('file0.code.cpp:60:5: error: too few arguments to function', 'your-code:1:5: note: declared here'), right: (r) => clean(r) && r.ended === 'compile' && r.problems[0].line === null },
  { name: 'cpp #line in a comment', language: 'cpp', code: '/*\n#line 1 "abc"\n*/\nint main() { return x; }\n', stderr: gcc("file0.code.cpp: In function 'int main()':", "file0.code.cpp:4:21: error: 'x' was not declared in this scope"), right: (r) => clean(r) && r.ended === 'compile' && r.problems[0].line === 4 },
  // Words of the visitor that are lost or changed
  { name: 'table behind a hidden warning is lost', language: 'cpp', ran: true, stdout: 'x', own: { file: 'your-code', lines: 9 }, stderr: L("file0.code.cpp:61:12: warning: unused variable 'a' [-Wunused-variable]", '  1 | apple'), right: (r) => r.text.includes('1 | apple') },
  { name: 'table behind a warning gets other numbers', language: 'c', ran: true, stdout: 'x', own: { offset: 2, lines: 5 }, stderr: L("file0.code.c:4:7: warning: unused variable 'a' [-Wunused-variable]", '  5 | pear'), right: (r) => r.text.includes('5 | pear') },
  { name: 'rust line of code with `file0`', language: 'rust', stderr: rustc('error: expected `;`', ' --> file0.code:2:5', '  |', '2 |     say("go to `file0`")', '  |                         ^'), right: (r) => r.text.includes('go to `file0`') },
  // The second copy cut inside a line: everything is shown twice
  { name: 'c second copy cut inside a line', language: 'c', stderr: L("file0.code.c:3:5: error: 'v' undeclared", '    3 |     v;', '      |     ^', NOBIN) + "file0.code.c:3:5: error: 'v' undec" + KEEP, right: (r) => r.text.split("error: 'v'").length === 2 },
];

for (const { name, right, ...run } of cases) {
  test(name, () => {
    const r = readRun({ ran: false, stdout: '', ms: 400, ...run });
    assert.ok(right(r), JSON.stringify(r, null, 2));
  });
}
