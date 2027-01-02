// A whole program in Java may call its class as it likes, and a long message keeps both of its ends.
import assert from 'node:assert/strict';
import test from 'node:test';
import '../ownFolder.mjs';
import { javaFiles } from '../../services/judge/java.js';
import { ends } from '../../services/judge/short.js';

const main = (name, body = '', head = 'public static void main(String[] args)') => `public class ${name} {\n  ${head} { ${body} }\n}\n`;
const names = (code) => Object.keys(javaFiles(code).files);

test('a program with the class Main stays as it is', () => {
  const code = `import java.util.*;\n\nclass Node { int v; }\n\n${main('Main').replace('public class', 'class')}`, { files, said } = javaFiles(code);
  assert.deepEqual(files, { 'Main.java': code });
  assert.equal(said('Main.java:3: error: x'), 'Main.java:3: error: x');
  assert.deepEqual(javaFiles('void main() { }').files, { 'Main.java': 'void main() { }' }, 'the newest Java needs no class');
});

test('any other class gets a Main beside it that calls it, and its lines stay where they are', () => {
  const code = `package com.example.app;\n\n/* class Not { static void main(String[] a) {} } */\nclass Node { String s = "class No {"; }\n\n${main('Solution')}`, { files } = javaFiles(code);
  assert.deepEqual(Object.keys(files), ['Main.java', 'Solution.java']);
  assert.match(files['Main.java'], /^class Main \{ public static void main\(String\[\] a\) throws Throwable \{ Solution\.main\(a\); \} \}\n$/);
  const was = code.split('\n'), is = files['Solution.java'].split('\n');
  assert.deepEqual(is.map((l) => l.length), was.map((l) => l.length));
  assert.deepEqual([is[0].trim(), is[5]], ['', `       class Solution {`]);
  assert.deepEqual(is.slice(1, 5), was.slice(1, 5));
});

test('the class with a main is the one that starts, else the first, which then says what is missing', () => {
  assert.deepEqual(names(`class A { void f() {} }\nenum E { X }\n${main('B')}`), ['Main.java', 'B.java']);
  assert.match(javaFiles(main('B', '', 'static void main()')).files['Main.java'], / B\.main\(\); /);
  assert.match(javaFiles(main('B', '', 'void main(String... a)')).files['Main.java'], / new B\(\)\.main\(a\); /);
  assert.match(javaFiles('class A { int f() { return 1; } }\nclass B { }').files['Main.java'], /can't find main\(String\[\]\) method in class: A"/);
});

test('what it says about its file is about Main.java, and the small Main is never seen', () => {
  const { said } = javaFiles(main('Solution'));
  assert.equal(said('./Solution.java:3: error: cannot find symbol\n    x;\n    ^\n1 error'), 'Main.java:3: error: cannot find symbol\n    x;\n    ^\n1 error');
  const trace = 'Exception in thread "main" java.lang.RuntimeException: in Solution.java\n\tat java.base/java.util.Solution.f(Solution.java:9)\n\tat Solution.f(Solution.java:3)\n\tat Solution.main(Solution.java:8)\n\tat Main.main(Main.java:1)\nCaused by: java.lang.Error\n\t... 2 more';
  assert.equal(said(trace), 'Exception in thread "main" java.lang.RuntimeException: in Solution.java\n\tat java.base/java.util.Solution.f(Solution.java:9)\n\tat Solution.f(Main.java:3)\n\tat Solution.main(Main.java:8)\nCaused by: java.lang.Error\n\t... 2 more');
  assert.equal(said('MySolution.java:3: error'), 'MySolution.java:3: error');
});

test('a name that is no plain name of a file shares Main.java', () => {
  for (const name of ['Größe', 'A$b', `A${'b'.repeat(80)}`]) {
    const code = main(name).trimEnd(), { files, said } = javaFiles(code), lines = files['Main.java'].split('\n');
    assert.deepEqual(Object.keys(files), ['Main.java']);
    assert.deepEqual([lines.length, lines[3].startsWith('class Main {'), lines[3].includes(` ${name}.main(a);`)], [5, true, true]);
    assert.equal(said(`x\n\tat ${name}.main(Main.java:2)\n\tat Main.main(Main.java:4)`), `x\n\tat ${name}.main(Main.java:2)`);
  }
});

test('hostile text costs no time', () => {
  for (const code of ['class '.repeat(10_000), 'class A {'.repeat(7000), '}'.repeat(60_000), '"'.repeat(60_000), '/*'.repeat(30_000), 'class A { void main ('.repeat(3000), `class A { ${'static '.repeat(9000)}void main(String[] a) {} }`, `void${' '.repeat(60_000)}`, 'package '.repeat(8000), 'public '.repeat(9000), `class ${'$'.repeat(60_000)} { }`]) {
    const from = performance.now(), { said } = javaFiles(code);
    said('\tat x(Main.java:1)\n'.repeat(800));
    assert.ok(performance.now() - from < 400, `${code.slice(0, 20)}: ${Math.round(performance.now() - from)} ms`);
  }
});

test('a long message keeps its beginning and its end', () => {
  assert.equal(ends('short\n', 2048), 'short\n');
  for (const text of [`First\n${'x\n'.repeat(9000)}Last`, `First\n${'é\t😀'.repeat(3000)}Last`, `First\n${'\0'.repeat(20_000)}Last`]) {
    const is = ends(text, 2048);
    assert.match(is, /^First\n[\s\S]*\n…\n[\s\S]*Last$/);
    assert.ok(Buffer.byteLength(JSON.stringify(is)) <= 2048 && is.isWellFormed() && !is.includes('\0'));
  }
});
test('a long message is cut between two lines', () => {
  const trace = `Exception in thread "main" java.lang.StackOverflowError\n${'\tat Main.f(Main.java:2)\n'.repeat(900)}`, lines = (text) => [...new Set(text.split('\n'))];
  assert.deepEqual(lines(ends(trace, 2048)), ['Exception in thread "main" java.lang.StackOverflowError', '\tat Main.f(Main.java:2)', '…', '']);
  assert.deepEqual(lines(ends(trace.slice(0, -18), 2048, true)), ['Exception in thread "main" java.lang.StackOverflowError', '\tat Main.f(Main.java:2)', '…'], 'the program wrote more than was kept');
  assert.equal(ends('one line that was cut', 2048, true), 'one line that was cut');
});
