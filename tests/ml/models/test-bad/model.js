// Everything a model can do wrong, one way for each.
const spin = (ms) => { for (const end = performance.now() + ms; performance.now() < end;); };
const ways = ['throw', 'nan', 'deafHeap', 'deafBuffers', 'hang', 'heap', 'buffers', 'largeState', 'crash', 'late', 'code', 'read'];
export default {
  slug: 'test-bad', task: 'lesson', needs: null, where: ['browser', 'server', 'gpu'], ways: ways.map((id) => ({ id, label: id, say: '' })),
  params: [{ id: 'mb', label: 'mb', kind: 'whole', min: 1, max: 4000, step: 1, def: 700, say: '' }],
  cost: () => ({ ops: 1e6, bytes: 1e6 }),
  *train({ params, way }) {
    const frame = (step) => ({ phase: 'work', step, of: 10, values: { loss: 1 } });
    yield frame(0);
    if (way === 'throw') throw new Error('row 17 holds 4711');                        // nobody may ever read that
    if (way === 'nan') for (let step = 1; step <= 10; step++) yield { ...frame(step), values: { loss: NaN } };
    if (way === 'hang') for (;;) spin(1000);
    if (way === 'heap') { const all = []; for (let i = 0; i < params.mb * 2; i++) { all.push(Array.from({ length: 65536 }, (_, k) => k + i + 0.5)); if (i % 8 === 0) yield frame(1); } }
    if (way === 'buffers') { const all = []; for (let i = 0; i < params.mb; i += 8) { all.push(new Uint8Array(8 << 20).fill(i + 1)); yield frame(1); } }
    // The same without ever coming up for air: nothing but the watch beside it can end these.
    if (way === 'deafHeap') { const all = []; for (let i = 0; ; i++) all.push(Array.from({ length: 65536 }, (_, k) => k + i + 0.5)); }
    if (way === 'deafBuffers') { const all = []; for (let i = 0; i < 1000; i++) { all.push(new Uint8Array(8 << 20).fill(i + 1)); spin(4); } }
    if (way === 'crash') process.abort();
    if (way === 'late') { setTimeout(() => { throw new Error('later 4711'); }, 20); for (let step = 1; step <= 10; step++) { spin(20); yield frame(step); } }
    if (way === 'code') return { made: new Function('return 4711')() };
    if (way === 'read') return { made: process.getBuiltinModule('fs').readdirSync('..').length };
    return { text: 'x'.repeat(way === 'largeState' ? params.mb << 20 : 1) };
  },
  save: (s) => s, load: (s) => s,
};
