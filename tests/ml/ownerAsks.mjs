// Every way the owner can look at a list, for the tests: each filter alone, with each order, two filters together, and searches.
import { numberOf } from '../../services/ml/ownerPeople.js';

export function LISTS_TO_TRY({ person, account }) {
  const no = numberOf(person), out = [];
  const add = (kind, query, more = {}) => { const { person: _p, ...plain } = query; out.push({ kind, query, what: { limit: 30, q: '', order: kind === 'people' ? 'big' : 'new', person: null, model: null, status: null, where: null, who: null, ...plain, ...more } }); };
  for (const order of ['new', 'old', 'big', 'long']) {
    add('runs', { order }); add('runs', { order, person: no }, { person });
    if (order !== 'long') { add('datasets', { order }); add('datasets', { order, person: no }, { person }); add('models', { order }); add('models', { order, person: no }, { person }); }
  }
  for (const status of ['queued', 'running', 'paused', 'done', 'failed', 'stopped']) add('runs', { status });
  for (const where of ['server', 'gpu']) add('runs', { where });
  add('runs', { model: 'k-means' }); add('models', { model: 'k-means' }); add('models', { model: 'k-means', order: 'old' }); add('models', { model: 'k-means', order: 'big' });
  add('runs', { model: 'k-means', status: 'failed' }); add('runs', { model: 'k-means', status: 'done', where: 'gpu' }); add('runs', { model: 'k-means', where: 'gpu', order: 'big' }); add('runs', { status: 'failed', order: 'long' }); add('runs', { model: 'never-trained', order: 'big' });
  add('runs', { q: 'Trial 99' }); add('runs', { q: 'trial', status: 'failed' }); add('runs', { q: 'nobody called it this' }); add('datasets', { q: 'table 5' }); add('models', { q: 'TRIAL 1' });
  for (const order of ['big', 'many']) { add('people', { order }); for (const who of ['account', 'guest']) add('people', { order, who }); }
  for (const q of ['person 1', 'Person', 'person-10', account.slice(2), numberOf(person).slice(1, 7), `Guest ${numberOf(person).slice(1, 7)}`, 'nobody at all']) add('people', { q });
  return out;
}
