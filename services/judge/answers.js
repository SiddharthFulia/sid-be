// The right answers: our own last approach in JavaScript, which has passed all tests before it was published. It is the
// only program that runs without a room, because it is ours. What it gets may come from a visitor, so it has a time limit.

import vm from 'node:vm';
import { withoutMarks } from './shared/code/languages.js';
import js from './shared/code/langs/js.js';

const CALL = new vm.Script('globalThis.__answer()');
/** Does something that takes as long as a visitor's input makes it take. Throws when that is more than `ms`. */
export function within(ms, does) {
  globalThis.__answer = does;
  try { return CALL.runInThisContext({ timeout: Math.max(1, Math.ceil(ms)) }); } finally { delete globalThis.__answer; }
}

/**
 * The input as a room gets it: read from its line (stdinOf), never the object it was made as. JSON writes -0 as 0, and
 * Math.atan2(-0, -5) is another angle than Math.atan2(0, -5). Then a right program would be told that it is wrong.
 */
export function readBack({ call }, line) {
  const data = JSON.parse(line), takes = Object.entries(call.takes), calls = takes.find(([, t]) => t.type === 'calls');
  const input = takes.filter((one) => one !== calls).map(([key, t], i) => [key, t.type === 'ring' ? { cells: data[i][0], back: data[i][1] } : data[i]]);
  return Object.fromEntries(calls ? [...input, [calls[0], data.at(-1)]] : input);
}

/** input → the answer as JSON. Throws when it takes longer than `ms`, or when it can't be done. */
export function answerer(problem) {
  const { call } = problem, takes = Object.entries(call.takes), calls = takes.find(([, t]) => t.type === 'calls')?.[0];
  const source = `"use strict";
${Object.values(js.parts).join('\n')}
${withoutMarks(problem.approaches.at(-1).code.js).text}
return { it: ${call.name}, plain, treeOf, listOf, ringOf }`;
  const { it: Theirs, plain, treeOf, listOf, ringOf } = new Function(source)();
  const given = (type, v) => {
    const base = type.replace(/(\[\])+$/, '');
    if (!['tree', 'list', 'ring'].includes(base)) return v;
    if (type !== base) return v.map((x) => given(type.slice(0, -2), x));
    return base === 'ring' ? ringOf(v.cells, v.back) : base === 'tree' ? treeOf(v) : listOf(v);
  };
  const work = (input) => {
    const args = takes.filter(([, t]) => t.type !== 'calls').map(([key, t]) => given(t.type, input[key]));
    if (!calls) return JSON.stringify(plain(Theirs(...args)));
    const one = new Theirs(...args);
    return JSON.stringify(input[calls].map(([verb, ...rest]) => plain(one[verb](...rest))));
  };
  return (input, ms) => within(ms, () => work(input)) ?? 'null';
}

const WHOLE = new Set(['int', 'long']);
/** Is a value from outside what this type stands for? */
export function fits(type, v) {
  if (type.endsWith('[]')) return Array.isArray(v) && v.every((x) => fits(type.slice(0, -2), x));
  if (WHOLE.has(type)) return Number.isSafeInteger(v);
  if (type === 'double') return Number.isFinite(v);
  if (type === 'bool') return typeof v === 'boolean';
  if (type === 'string') return typeof v === 'string' && v.isWellFormed();
  if (type === 'char') return typeof v === 'string' && v.length === 1;
  if (type === 'list') return fits('int[]', v);
  if (type === 'tree') return Array.isArray(v) && v.every((x) => x === null || Number.isSafeInteger(x)) && (v.length === 0 || v[0] !== null);
  if (type === 'ring') return !!v && typeof v === 'object' && fits('int[]', v.cells) && (v.back === null || (Number.isInteger(v.back) && v.back >= 0 && v.back < v.cells.length));
  return false;
}
/** Every argument is there and is what the task says, and nothing else is there. */
export function hasShape(call, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  const takes = Object.entries(call.takes);
  if (Object.keys(input).some((key) => !Object.hasOwn(call.takes, key))) return false;
  return takes.every(([key, { type }]) => {
    if (!Object.hasOwn(input, key)) return false;
    if (type !== 'calls') return fits(type, input[key]);
    return Array.isArray(input[key]) && input[key].every((c) => {
      if (!Array.isArray(c) || typeof c[0] !== 'string' || !Object.hasOwn(call.does, c[0])) return false;
      const wants = Object.values(call.does[c[0]].takes ?? {});
      return wants.length === c.length - 1 && wants.every((t, i) => fits(t, c[i + 1]));
    });
  });
}
