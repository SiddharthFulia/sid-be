// What POST /api/judge/runs takes, checked before anything is written. Whether a visitor's own inputs fit the task is
// looked at in the judge, which knows the problems. Here it is only known which problems there are.

import crypto from 'node:crypto';
import fs from 'node:fs';
import { LIMITS, PRESS } from './config.js';
import { invalid, otherQuestion } from './errors.js';
import { stateHere } from './questions.js';

const read = (name) => fs.readFileSync(new URL(`shared/${name}`, import.meta.url), 'utf8');
/** With other problems or other tests an old result is no answer any more. */
const EDITION = crypto.createHash('sha256').update(read('shared.json')).digest('hex');

const isText = (v) => typeof v === 'string' && v.isWellFormed();
const isPlain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const size = (v) => Buffer.byteLength(typeof v === 'string' ? v : JSON.stringify(v));
const within = (value, { least, usual, most }, field, unit) => {
  if (value === undefined || value === null) return usual;
  if (!Number.isInteger(value) || value < least || value > most) throw invalid(field, `The ${field} goes from ${least} to ${most.toLocaleString('en-US')} ${unit}.`);
  return value;
};

/** languages: what the judge says it can run. → the order as it stands in the line, with `same`, its hash. */
export function orderIn(body, languages) {
  if (!isPlain(body)) throw invalid('body', 'The order could not be read.');
  const { lang, code, slug, kind, only, own, open, tests, time, memory } = body;

  const language = languages.find((l) => l.id === lang && l.ready);
  if (!language) throw invalid('lang', 'This language does not run here.');
  const version = body.version === undefined || body.version === null ? language.versions.find((v) => v.default) ?? language.versions[0] : language.versions.find((v) => v.id === body.version);
  if (!version) throw invalid('version', `This version of ${language.name} does not run here.`);
  if (!isText(code) || !code.trim()) throw invalid('code', 'There is no code to run.');
  if (size(code) > LIMITS.codeBytes) throw invalid('code', `The code can have up to ${LIMITS.codeBytes / 1024} KB.`);

  const order = { lang, version: version.id, code };
  if (slug !== undefined) {
    if (!isText(slug)) throw invalid('slug', 'The name of the question could not be read.');
    const state = stateHere(slug, lang);
    if (!state || (body.state !== undefined && body.state !== state)) throw otherQuestion();
    if (kind !== 'run' && kind !== 'submit') throw invalid('kind', 'A press is a run or a submit.');
    Object.assign(order, { slug, kind, state });   // it may still wait when this server gets new questions
    if (open === true) order.open = true;
    if (kind === 'submit' && (only !== undefined || own !== undefined)) throw invalid('kind', 'A submit always has all tests.');
    if (only !== undefined) {
      if (!Array.isArray(only) || only.length > 200 || !only.every((n) => isText(n) && n.length <= 200)) throw invalid('only', 'The names of the tests could not be read.');
      order.only = [...new Set(only)];
    }
    if (own !== undefined) {
      if (!Array.isArray(own) || !own.every(isPlain)) throw invalid('own', 'Your inputs could not be read.');
      if (own.length > LIMITS.ownTests) throw invalid('own', `Up to ${LIMITS.ownTests} inputs of your own fit into one run.`);
      if (size(own) > LIMITS.ownBytes) throw invalid('own', `Your own inputs can have up to ${LIMITS.ownBytes / 1024} KB together.`);
      order.own = own;
    }
    if (order.only?.length === 0 && !order.own?.length) throw invalid('only', 'There is no test to run.');
  } else {
    if (!Array.isArray(tests) || !tests.length || !tests.every((t) => isPlain(t) && isText(t.input))) throw invalid('tests', 'A program needs at least one input. It may be empty.');
    if (tests.length > LIMITS.ownTests) throw invalid('tests', `Up to ${LIMITS.ownTests} inputs fit into one run.`);
    if (size(tests) > LIMITS.ownBytes) throw invalid('tests', `The inputs can have up to ${LIMITS.ownBytes / 1024} KB together.`);
    Object.assign(order, { kind: 'program', tests: tests.map(({ input }) => ({ input })), time: within(time, PRESS.timeMs, 'time', 'ms'), memory: within(memory, PRESS.memoryMb, 'memory', 'MB') });
  }
  return { order, same: crypto.createHash('sha256').update(JSON.stringify([EDITION, order])).digest('hex') };
}
