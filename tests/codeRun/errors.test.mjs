// What a visitor reads when their program fails. sandbox.json holds answers of the real
// sandbox from 31 December 2026, local.json those of Node, Python and tsc on a PC with the
// paths of the sandbox, expected.json what becomes of both. The rest is written here.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { signOf } from '../../services/codeRun/own.js';
import { crashSaid } from '../../services/judge/shared/code/mistakes.js';
import { readRun, withNote, withoutKeeper } from '../../services/codeRun/runErrors.js';

const read = (name) => JSON.parse(fs.readFileSync(new URL(`errors/${name}.json`, import.meta.url), 'utf8'));
const real = read('sandbox'), all = { ...real, ...read('local') }, expected = read('expected');
const NOT_FOR_VISITORS = /\/piston|\/box|file0|a\.out|\/tmp|\/home|\/usr|node:internal|chmod|Sandbox keeper|emkc|sid-be|command-line-arguments/;
const OWN_WORDS = {      // printed by the program itself, so it stays
  'c-assert': 'a.out: my own words', 'python-tells-tales': "/piston/jobs/mine\nchmod: cannot access 'a.out': No such file or directory",
  'python-exit-words': 'nothing to do in /tmp/work', 'js-own-stack': '    my own (/box/of/chocolates:3:4)',
};
const L = (...lines) => `${lines.join('\n')}\n`;
const short = (r) => r.problems.map((p) => `${p.kind[0]} ${p.line ?? '-'}:${p.column ?? '-'} ${p.message}`);
const fail = (language, stderr, more = {}) => readRun({ language, ran: false, stdout: '', stderr, ms: 400, ...more });

for (const [name, run] of Object.entries(all)) test(`${name}: what is shown`, () => {
  const r = readRun(run), want = expected[name];
  assert.deepEqual([r.ended, r.note, r.problems.map((p) => `${p.kind} ${p.line ?? '-'}:${p.column ?? '-'} ${p.message}`), r.text.split('\n')], [want.ended, want.note, want.problems, want.text]);
  const own = OWN_WORDS[name] ?? '';
  assert.ok(r.text.includes(own));
  assert.doesNotMatch(JSON.stringify([withNote(r.text, r.note).replace(own, ''), r.problems]), NOT_FOR_VISITORS);
  assert.equal(readRun({ ...run, ran: true, stderr: '' }).ended, 'ok');
  const code = run.code.split('\n');
  for (const p of r.problems) if (p.line) assert.ok(p.line <= code.length && (p.column ?? 1) <= code[p.line - 1].length + 1, 'the place exists');
  // Only the C# compiler writes where the program writes
  assert.equal(r.stdout, name.startsWith('csharp') ? (name === 'csharp-throw' ? 'start\n' : '') : name === 'ts-types' ? '' : run.stdout);
});

test('the example of the owner: a typing mistake in C', () => {
  const said = "file0.code.c: In function 'main':\nfile0.code.c:18:17: error: unknown type name 'fdsfds'\n   18 | int main(void) {fdsfds\n      |                 ^~~~~~\nfile0.code.c:19:9: error: expected '=', ',', ';', 'asm' or '__attribute__' before 'v'\n   19 |     int v = 3;\n      |         ^\nchmod: cannot access 'a.out': No such file or directory\n";
  const r = fail('c', said + said);
  assert.equal(r.text, "In function 'main':\nLine 18, column 17: error: unknown type name 'fdsfds'\n   18 | int main(void) {fdsfds\n      |                 ^~~~~~\nLine 19, column 9: error: expected '=', ',', ';', 'asm' or '__attribute__' before 'v'\n   19 |     int v = 3;\n      |         ^");
  assert.deepEqual([r.ended, r.note], ['compile', '']);
  assert.deepEqual(r.problems, [
    { line: 18, column: 17, kind: 'error', message: "unknown type name 'fdsfds'" },
    { line: 19, column: 9, kind: 'error', message: "expected '=', ',', ';', 'asm' or '__attribute__' before 'v'" },
  ]);
});

test('C and C++: what else gcc, the linker and the system say', () => {
  const noMain = L("/usr/bin/ld: /usr/lib/x86_64-linux-gnu/crt1.o: in function `_start':", "(.text+0x24): undefined reference to `main'", 'collect2: error: ld returned 1 exit status', "chmod: cannot access 'a.out': No such file or directory");
  assert.deepEqual([fail('c', noMain + noMain).text, short(fail('c', noMain))], ["undefined reference to `main'", ["e -:- undefined reference to `main'"]]);

  const gets = L("/usr/bin/ld: /tmp/ccAb12.o: in function `main':", "file0.code.c:(.text+0x1c): warning: the `gets' function is dangerous and should not be used.", 'words of my own');
  const ran = readRun({ language: 'c', ran: true, stdout: 'x\n', stderr: gets });
  assert.deepEqual([ran.ended, ran.text], ['ok', "In function `main':\nwarning: the `gets' function is dangerous and should not be used.\nwords of my own\n"]);

  const twice = L("/usr/bin/ld: /tmp/ccAb12.o:(.data+0x0): multiple definition of `x'; /tmp/ccCd34.o:(.data+0x0): first defined here", 'collect2: error: ld returned 1 exit status', "chmod: cannot access 'a.out': No such file or directory");
  assert.equal(fail('c', twice).text, "multiple definition of `x'");

  const crash = readRun({ language: 'c', ran: false, stdout: '', ms: 400, stderr: 'no end of line/piston/packages/gcc/10.2.0/run: line 6:     3 Floating point exception(core dumped) ./a.out "$@"\n' });
  assert.deepEqual([crash.ended, crash.text, short(crash)], ['error', 'no end of line\nFloating point exception (core dumped)\n', ['e -:- Floating point exception']]);

  const killed = L('/piston/packages/gcc/10.2.0/run: line 6:     3 Killed                  ./a.out "$@"');
  assert.deepEqual([fail('c', killed, { ms: 3400 }).ended, fail('c', killed, { ms: 3400 }).text], ['slow', '']);
  assert.deepEqual([fail('c', killed, { ms: 900 }).ended, fail('c', killed, { ms: 900 }).text], ['error', 'Killed\n'], 'too early to say that it took too long');

  const heap = L('free(): invalid pointer', '/piston/packages/gcc/10.2.0/run: line 6:     3 Aborted                 (core dumped) ./a.out "$@"');
  assert.deepEqual([fail('cpp', heap).text, short(fail('cpp', heap))], ['free(): invalid pointer\n', ['e -:- free(): invalid pointer']]);

  const cut = L('In file included from /piston/packages/gcc/10.2.0/include/c++/10.2.0/map:60,', '                 from file0.code.cpp:1:', '/piston/packages/gcc/10.2.0/include/c++/10.2.0/bits/stl_function.h: In instantiation of \'constexpr bool std::less<_Tp>::operator()(const _Tp&, const _Tp&) const [with _Tp = Point]\':', 'file0.code.cpp:9:12:   required from here') + 'Sandbox keeper received fatal signal 6\n';
  const early = fail('cpp', cut + cut);
  assert.deepEqual([early.ended, early.text.split('\n').at(-1), /rest of the message is missing/.test(early.note)], ['compile', 'Line 9, column 12: required from here', true], 'cut off before the word error: still no program that printed too much');
});

test('Java: a trace through the library, notes of the compiler, a printed exception', () => {
  const deep = fail('java', L('Exception in thread "main" java.util.ConcurrentModificationException', '\tat java.base/java.util.ArrayList$Itr.checkForComodification(ArrayList.java:1012)', '\tat java.base/java.util.ArrayList$Itr.next(ArrayList.java:966)', '\tat Main.lambda$main$0(file0.code.java:7)', '\tat Main.main(file0.code.java:12)'));
  assert.deepEqual([deep.text, short(deep)], ['Exception in thread "main" java.util.ConcurrentModificationException\n\tat Main.lambda$main$0 (line 7)\n\tat Main.main (line 12)\n', ['e 7:- java.util.ConcurrentModificationException']]);
  const note = readRun({ language: 'java', ran: true, stdout: '3\n', stderr: L('Note: file0.code.java uses unchecked or unsafe operations.', 'Note: Recompile with -Xlint:unchecked for details.', 'java.lang.Error: seen', '\tat Main.main(file0.code.java:3)', '\tat java.base/java.lang.reflect.Method.invoke(Method.java:564)') });
  assert.deepEqual([note.ended, note.text, short(note)], ['ok', 'This program uses unchecked or unsafe operations.\njava.lang.Error: seen\n\tat Main.main (line 3)\n', ['w -:- This program uses unchecked or unsafe operations.']]);
  const lines = fail('java', L('Exception in thread "main" java.lang.RuntimeException: one', 'two', '\tat Main.main(file0.code.java:4)'));
  assert.deepEqual([lines.text, short(lines)], ['Exception in thread "main" java.lang.RuntimeException: one\ntwo\n\tat Main.main (line 4)\n', ['e 4:- java.lang.RuntimeException: one']]);
});

test('Go: several mistakes, a missing package, a deadlock, an exit code', () => {
  const many = fail('go', L('# command-line-arguments', './file0.code.go:9:12: not enough arguments in call to add', '\thave (number)', '\twant (int, int)', './file0.code.go:12:2: undefined: fmt', './file0.code.go:12:2: too many errors'));
  assert.deepEqual([many.ended, many.text], ['compile', 'Line 9, column 12: not enough arguments in call to add\n\thave (number)\n\twant (int, int)\nLine 12, column 2: undefined: fmt\ntoo many errors']);
  const missing = fail('go', L('file0.code.go:5:2: cannot find package "github.com/x/y" in any of:', '\t/piston/packages/go/1.16.2/src/github.com/x/y (from $GOROOT)', '\t/tmp/go/src/github.com/x/y (from $GOPATH)'));
  assert.deepEqual([missing.text, short(missing)], ['Line 5, column 2: cannot find package "github.com/x/y"', ['e 5:2 cannot find package "github.com/x/y"']]);
  const stuck = fail('go', L('fatal error: all goroutines are asleep - deadlock!', '', 'goroutine 1 [chan receive]:', 'main.main()', '\t/box/submission/file0.code.go:7 +0x57', '', 'goroutine 4 [select]:', 'runtime.gopark(0x1)', '\t/piston/packages/go/1.16.2/src/runtime/proc.go:337 +0xe5', 'exit status 2'));
  assert.deepEqual([stuck.text, short(stuck)], ['fatal error: all goroutines are asleep - deadlock!\n\ngoroutine 1 [chan receive]:\nmain.main()\n\tline 7\n', ['e 7:- fatal error: all goroutines are asleep - deadlock!']]);
  const code = fail('go', 'exit status 3\n', { stdout: 'x\n' });
  assert.deepEqual([code.ended, code.text, code.note], ['error', '', 'The program ended with an error code and left no message.']);
});

test('Rust: no main, a comparison over three lines, a full stack', () => {
  const none = L('error[E0601]: `main` function not found in crate `file0`', ' --> file0.code:1:15', '  |', '1 | fn helper() {}', '  |               ^ consider adding a `main` function to `file0.code`', '', 'error: aborting due to previous error', '', 'For more information about this error, try `rustc --explain E0601`.', "chmod: cannot access 'binary': No such file or directory");
  assert.equal(fail('rust', none + none).text, 'error[E0601]: `main` function not found\n --> line 1, column 15\n  |\n1 | fn helper() {}\n  |               ^ consider adding a `main` function\n');
  const equal = fail('rust', L("thread 'main' panicked at 'assertion failed: `(left == right)`", '  left: `1`,', " right: `2`', file0.code:3:5", 'note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace'));
  assert.deepEqual([equal.text, short(equal)], ["thread 'main' panicked at 'assertion failed: `(left == right)`\n  left: `1`,\n right: `2`', line 3, column 5\n", ['e 3:5 assertion failed: `(left == right)` left: `1`, right: `2`']]);
  const newer = fail('rust', L("thread 'main' panicked at file0.code:4:20:", 'called `Option::unwrap()` on a `None` value', 'note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace'));
  assert.deepEqual([newer.text, short(newer)], ["thread 'main' panicked at line 4, column 20:\ncalled `Option::unwrap()` on a `None` value\n", ['e 4:20 called `Option::unwrap()` on a `None` value']]);
  const full = fail('rust', L('', "thread 'main' has overflowed its stack", 'fatal runtime error: stack overflow', '/piston/packages/rust/1.68.2/run: line 4:     3 Aborted                 (core dumped) ./binary "$@"'));
  assert.deepEqual([full.text, short(full)], ["\nthread 'main' has overflowed its stack\nfatal runtime error: stack overflow\n", ["e -:- thread 'main' has overflowed its stack"]]);
});

test('the words of our own judge: its files are main.* and Main.java, and it knows whether it was compiled and what ended it', () => {
  const judge = (language, stderr, more) => readRun({ language, ran: false, stdout: '', stderr, ms: 9, code: 'x\n'.repeat(20), limits: { seconds: 3, letters: 9000 }, compiled: true, ...more });
  const rust = judge('rust', L('', "thread 'main' (12) panicked at main.rs:4:20:", 'index out of bounds: the len is 2 but the index is 5', 'note: run with `RUST_BACKTRACE=1` environment variable to display a backtrace'));
  assert.deepEqual([rust.ended, rust.text, short(rust)], ['error', "\nthread 'main' panicked at line 4, column 20:\nindex out of bounds: the len is 2 but the index is 5\n", ['e 4:20 index out of bounds: the len is 2 but the index is 5']]);
  assert.deepEqual(short(judge('rust', L('', "thread 'main' (7) has overflowed its stack", 'fatal runtime error: stack overflow, aborting'), { signal: 'Aborted' })), ["e -:- thread 'main' has overflowed its stack"]);

  const c = judge('c', L('main.c: In function \u2018main\u2019:', 'main.c:3:3: error: \u2018y\u2019 undeclared (first use in this function)', '    3 |   y = 1;', '      |   ^'), { compiled: false });
  assert.deepEqual([c.ended, short(c)[0].slice(0, 20)], ['compile', 'e 3:3 ‘y’ undeclared']);
  const link = judge('cpp', L('/lang/gcc/aarch64-linux-gnu-ld.bfd: /tmp/ccXk2.o: in function `main\':', 'main.cpp:(.text.startup+0x8): undefined reference to `work(int)\'', 'collect2: error: ld returned 1 exit status'), { compiled: false });
  assert.deepEqual([link.ended, /undefined reference to `work\(int\)'/.test(link.text), /lang|tmp|aarch64/.test(link.text)], ['compile', true, false]);

  const java = judge('java', L('Exception in thread "main" java.lang.IndexOutOfBoundsException: Index 4', '\tat java.base/java.util.Objects.checkIndex(Objects.java:385)', '\tat Solution.main(Main.java:7)'));
  assert.deepEqual([java.ended, java.problems[0].line], ['error', 7]);
  const cut = judge('c', '', { signal: 'Segmentation fault' });
  assert.deepEqual([cut.ended, short(cut)], ['error', ['e -:- Segmentation fault']]);
  assert.equal(judge('python', 'error: this is what the program says', { ran: true }).ended, 'ok', 'it was compiled, so these are its own words');
});

test('JavaScript: a trace that was printed and the names of the visitor', () => {
  const r = fail('javascript', L('/box/submission/file0.code:2', '  at.home()', '     ^', '', 'TypeError: at.home is not a function', '    at new Tree (/box/submission/file0.code:2:6)', '    at Tree.at [as home] (/box/submission/file0.code:5:3)', '    at async Promise.all (index 0)', '    at async /box/submission/file0.code:9:1', '    at node:internal/main/run_main_module:23:47', '', 'Node.js v18.15.0'));
  assert.equal(r.text, 'Line 2\n  at.home()\n     ^\n\nTypeError: at.home is not a function\n    at new Tree (line 2, column 6)\n    at Tree.at [as home] (line 5, column 3)\n    at async (line 9, column 1)');
});

// ── What the program printed itself ────────────────────────────

const TALES = [
  'file0.code.c', '/tmp/x', '/piston/packages', 'a.out', "chmod: cannot access 'a.out': No such file or directory", 'exit status 2', 'Killed', '  indented', '\tat lunch', '12 | table', 'warning', 'error: bad input',
  'error: aborting', 'file0.code.c is a name', 'see /box/submission/file0.code.c', 'Sandbox keeper', 'line 3:', '    at the table (seat 4)', 'collect2', '# command-line-arguments', 'Require stack:', '^', '...', '    ', 'Note: file0.code.java', 'foo.c:3:1: error: from a list of mine', 'Error: 3',
];
test('words of the program stay letter by letter, in every language, whether it ended well or not', () => {
  const text = L(...TALES);
  for (const language of ['c', 'cpp', 'python', 'java', 'rust', 'go', 'javascript', 'csharp', 'typescript', 'bash']) {
    for (const ran of [true, false]) {
      const last = language === 'go' && !ran ? 'exit status 1\n' : '';      // go run adds that to every program that fails
      const r = readRun({ language, ran, stdout: text, stderr: text + last, ms: 300 });
      assert.equal(r.stdout, text, language);
      assert.equal(r.text, text, `${language} ${ran}`);
      assert.deepEqual([r.ended, r.problems, r.note], [ran ? 'ok' : 'error', [], '']);
      for (const line of TALES) assert.equal(readRun({ language, ran, stdout: '', stderr: `${line}\n${line}\n${last}`, ms: 300 }).text, line.trim() ? `${line}\n${line}\n` : '', `${language}: ${line}`);
    }
  }
});

test('words before a crash stay, and what the runtime adds is cleaned', () => {
  for (const name of ['c-segfault', 'cpp-throw', 'java-exception', 'go-panic', 'rust-panic', 'python-three-deep', 'js-type']) {
    const run = all[name], before = L(...TALES.filter((l) => l !== 'Require stack:'));
    const r = readRun({ ...run, stderr: before + run.stderr }), alone = readRun(run);
    assert.equal(r.text, before + alone.text, name);
    assert.deepEqual([r.ended, r.problems], [alone.ended, alone.problems], name);
  }
});

test('a program that prints the message of a compiler and ends with an error did start', () => {
  const r = readRun({ language: 'c', ran: false, stdout: 'x', stderr: 'file0.code.c:3:1: error: mine\nfile0.code.c:3:1: error: mine\n', ms: 300 });
  assert.deepEqual([r.ended, r.text], ['error', 'file0.code.c:3:1: error: mine\nfile0.code.c:3:1: error: mine\n']);
});

// ── Code inside a larger program ───────────────────────────────

test('only the part of the visitor counts: the name of #line, or an offset', () => {
  const cpp = L('your-code: In function \'int solve(int)\':', "your-code:4:3: error: 'x' was not declared in this scope", "file0.code.cpp: In function 'int page::run0()':", "file0.code.cpp:61:12: error: too many arguments to function 'int solve(int)'", '   61 |   return solve(1, 2);', '      |          ~~~~~^~~~~~', "your-code:2:5: note: declared here", "your-code:40:9: warning: unused variable 'secret' [-Wunused-variable]", "chmod: cannot access 'a.out': No such file or directory");
  const named = fail('cpp', cpp + cpp, { own: { file: 'your-code', lines: 9 } });
  assert.deepEqual([named.ended, named.text], ['compile', "In function 'int solve(int)':\nLine 4, column 3: error: 'x' was not declared in this scope\nerror: too many arguments to function 'int solve(int)'\nLine 2, column 5: note: declared here"]);
  assert.deepEqual(short(named), ["e 4:3 'x' was not declared in this scope", "e -:- too many arguments to function 'int solve(int)'"]);

  const warned = readRun({ language: 'cpp', ran: true, stdout: 'x', own: { file: 'your-code', lines: 9 }, stderr: L("file0.code.cpp: In function 'int page::run0()':", "file0.code.cpp:61:12: warning: unused variable 'secret' [-Wunused-variable]", '   61 |   int secret = 1;', '      |       ^~~~~~', "your-code:4:3: warning: unused variable 'x' [-Wunused-variable]", 'my own words') });
  assert.equal(warned.text, "Line 4, column 3: warning: unused variable 'x' [-Wunused-variable]\nmy own words\n");

  const java = fail('java', all['java-symbol'].stderr, { own: { offset: 5, lines: 2 } });
  assert.deepEqual(short(java), ['e 1:9 cannot find symbol: method push(int)', 'e 2:13 incompatible types: String cannot be converted to int', 'e -:- cannot find symbol: variable count']);
  assert.match(java.text, /^Line 1: error: cannot find symbol\n {4}list\.push\(3\);\n/);
  assert.doesNotMatch(java.text, /println/);

  const c = fail('c', all['c-syntax'].stderr, { own: { offset: 10, lines: 9 } });
  assert.match(c.text, /^In function 'main':\nLine 8, column 17: error: 'fdsfds' undeclared \(first use in this function\)\n {4}8 \| int main/);
  assert.doesNotMatch(c.text, /printf/);

  const rust = fail('rust', all['rust-type'].stderr, { own: { offset: 1, lines: 2 } });
  assert.match(rust.text, / --> line 1, column 18\n {2}\|\n1 \| {5}let n/);

  const python = fail('python', all['python-three-deep'].stderr, { own: { offset: 1, lines: 8 } });
  assert.equal(python.text, 'Traceback (most recent call last):\n  Line 7, in outer\n    return middle({"here": 1})\n  Line 4, in middle\n    return inner(d) + 1\n  Line 1, in inner\n    return d["missing"]\nKeyError: \'missing\'\n');
  assert.deepEqual(short(python), ["e 1:- KeyError: 'missing'"]);
});

test('Python in the browser calls the file <user>', () => {
  const r = fail('python', L('  File "<user>", line 2', '    if x', '        ^', "SyntaxError: expected ':'"), { code: 'x = 1\nif x\n', own: { file: '<user>' } });
  assert.deepEqual([r.ended, r.text, short(r)], ['compile', "  Line 2\n    if x\n        ^\nSyntaxError: expected ':'\n", ["e 2:5 SyntaxError: expected ':'"]]);
});

// ── Sizes ──────────────────────────────────────────────────────

test('at most 20 problems, errors before warnings, each once', () => {
  const one = (i, kind) => `file0.code.c:${i}:1: ${kind}: number ${i}\n`;
  const text = `${Array.from({ length: 30 }, (_, i) => one(i + 1, 'warning')).join('')}${one(31, 'error')}${one(31, 'error')}${one(32, 'error')}chmod: cannot access 'a.out': No such file or directory\n`;
  const r = fail('c', text + text);
  assert.equal(r.problems.length, 20);
  assert.deepEqual(short(r).slice(0, 3), ['e 31:1 number 31', 'e 32:1 number 32', 'w 1:1 number 1']);
});

test('hostile text costs no time', () => {
  const long = [
    'a'.repeat(200_000), ' '.repeat(200_000), `${' '.repeat(100_000)}^`, `File "${'/'.repeat(100_000)}`, `  at ${'a('.repeat(60_000)}`, `  at ${'a.b '.repeat(50_000)}(x:1:1)`, 'x\n'.repeat(100_000), 'file0.code.c:1:1: error: x\n'.repeat(7_000),
    `thread 'main' panicked at '${"', ".repeat(60_000)}`, `/piston/packages/${'a/run: line '.repeat(18_000)}`, `/usr/bin/ld: /${'a.o: '.repeat(40_000)}`, `Exception in thread "${'"'.repeat(100_000)}`, '\n'.repeat(200_000), `${'x\n'.repeat(100_000)}y\n`, `/box/submission/${'node:a:'.repeat(28_000)}1`,
    `a.out: ${'x:1: '.repeat(40_000)}`, 'a.out: f:1: x: Assertion `'.repeat(7_700), "thread 'a' panicked at 'b', ".repeat(7_000), `/usr/bin/ld: ${';'.repeat(200_000)}`, `${'\n'.repeat(200_000)}x\nexit status 1\n`, `error: x\n --> file0.code:1:1\n  |\n  | ${'^'.repeat(200_000)}x\n`, '/piston/packages/'.repeat(12_000), `x: ${' (/piston/'.repeat(20_000)}`, `    at x (eval at ${'(eval at '.repeat(20_000)}`, `In file included from ${':1'.repeat(90_000)}`, `(.${'a'.repeat(100_000)}`, '^'.repeat(100_000), `  | ${'- '.repeat(90_000)}`, `(node:1) ${'[a] '.repeat(50_000)}`, 'Sandbox keeper received fatal signal 6\n'.repeat(5_000),
  ];
  for (const language of ['c', 'rust', 'java', 'go', 'python', 'javascript', 'typescript', 'csharp', 'bash']) for (const [i, text] of long.entries()) for (const ran of [true, false]) {
    const from = performance.now();
    readRun({ language, ran, stdout: language === 'csharp' ? text : '', stderr: text, ms: 100, code: 'x' });
    assert.ok(performance.now() - from < 700, `${language} ${i} ${ran}: ${Math.round(performance.now() - from)} ms`);
  }
  // The sandbox module looks for the second copy itself, in up to a megabyte.
  const word = 'Sandbox keeper received fatal signal 6\n', from = performance.now();
  for (const text of [`${'x\n'.repeat(190_000)}y\n${word}${word}`, `x\n${word}`.repeat(25_000)]) withoutKeeper(text);
  assert.ok(performance.now() - from < 700, `the second copy: ${Math.round(performance.now() - from)} ms`);
});

// ── The website has the same file ──────────────────────────────

const site = path.resolve(process.env.PORTFOLIO_DIR || fileURLToPath(new URL('../../../portfolio', import.meta.url))), copy = path.join(site, 'src/lib/runErrors.js');
test('the website cleans in the same way', { skip: fs.existsSync(copy) ? false : 'no website folder with this file here' }, () => {
  const text = (file) => fs.readFileSync(file, 'utf8').replaceAll('\r', '');
  assert.equal(text(copy), text(fileURLToPath(new URL('../../services/codeRun/runErrors.js', import.meta.url))));
});

test('a program that ended by a signal: a full stack in Rust, and in C and C++ both that can be meant', () => {
  const both = 'Segmentation fault. It used memory that is not its own, or it calls itself without end.', full = 'Segmentation fault. Its stack is full, so it probably calls itself without end.';
  const falls = 'fn f(n: u64) -> u64 { 1 + f(n + 1) }\nfn main() { println!("{}", f(0)); }\n';
  assert.deepEqual([signOf('rust', 'SIGSEGV', falls), signOf('rust', 'SIGSEGV', `unsafe ${falls}`), signOf('c', 'SIGSEGV', ''), signOf('cpp', 'SIGSEGV', '')], [full, both, both, both]);
  assert.deepEqual([signOf('c', 'SIGABRT', ''), signOf('c', 'SIGFPE', ''), signOf('c', undefined, '')], ['Aborted', 'Division by zero', null]);
  const seen = readRun({ language: 'rust', code: falls, compiled: true, ran: false, signal: full });
  assert.deepEqual([seen.ended, short(seen)], ['error', [`e -:- ${full}`]]);
  // The same in a question, where a full stack has a sentence of its own.
  const ended = (lang, code, text = '') => { const { fault, text: words } = crashSaid(lang, { exit: null, signal: 'SIGSEGV', text, ready: true }, code); return [fault, words]; };
  assert.deepEqual(ended('rust', falls), ['deep', '']);
  assert.deepEqual([ended('rust', `unsafe ${falls}`), ended('c', '')], Array(2).fill(['error', 'It used memory that is not its own, or it calls itself without end.']));
});
