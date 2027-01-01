// Counts to `steps` and takes `ms` for each, so that a test can look at a run while it works. The way `deaf` doesn't breathe in between.
const spin = (ms) => { for (const end = performance.now() + ms; performance.now() < end;); };
const whole = (id, min, max, def) => ({ id, label: id, kind: 'whole', min, max, step: 1, def, say: 'For the tests.' });
export default {
  slug: 'test-slow', task: 'lesson', needs: null, where: ['browser', 'server', 'gpu'],
  params: [whole('steps', 1, 1e6, 20), whole('ms', 0, 1000, 20)], ways: [{ id: 'usual', label: 'Usual', say: '' }, { id: 'pictures', label: 'Pictures', say: '' }],
  cost: ({ params }) => ({ ops: params.steps * params.ms * 1e6, bytes: 1e6 }),
  *train({ params, way, look }) {
    for (let step = 1; step <= params.steps; step++) {
      spin(params.ms);
      yield { phase: 'count', step, of: params.steps, say: `Step ${step}`, values: { loss: 1 / step }, ...(look && way === 'pictures' && { views: { scatter: { points: { x: Float64Array.of(step, 2), y: Float64Array.of(3, 4) } } } }) };
    }
    return { steps: params.steps };
  },
  save: (s) => s, load: (s) => s,
};
