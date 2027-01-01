// The PC with the graphics card, pretended: it beats, takes the run whose turn it is, asks for its pieces and answers as the real worker does.
// What it "learns" is the list of pieces it was given, so a piece that comes twice or is missing can be seen in the model.
import zlib from 'node:zlib';
import { ask } from './visitor.mjs';
import { sleep } from './stand.mjs';

/** The form for what is large: a head as JSON, and behind it `part` as one gzip. */
export function asBytes(head, part) {
  const text = Buffer.from(JSON.stringify(head)), front = Buffer.alloc(8 + Math.ceil(text.length / 8) * 8); front.write('MLP1'); front.writeUInt32LE(text.length, 4); text.copy(front, 8);
  return Buffer.concat([front, zlib.gzipSync(JSON.stringify(part), { level: 1 })]);
}

export function card(S, { workerId = 'pretended-pc', msPerPiece = 50, msPerRun = 1000, models = ['test-time', 'test-pieces'], token = 'a token of the tests', poll = 300, beatMs = 5000 } = {}) {
  const c = { on: true, workerId, runs: 0, pieces: 0, order: [], log: [], took: null, temperature: 60, silent: false };
  const head = { authorization: `Bearer ${token}` };
  const call = async (method, path, body, o = {}) => {
    for (let n = 0; ; n++) { const a = await ask(S, method, `/api/gpu-worker${path}`, { headers: { ...head, ...(body && { 'content-type': Buffer.isBuffer(body) ? 'application/octet-stream' : 'application/json' }) }, body: Buffer.isBuffer(body) ? body : body && Buffer.from(JSON.stringify(body)), ...o }); if (a.http || n > 40 || !c.on) return a; await sleep(500); }
  };
  c.call = call;
  const beat = () => c.silent || call('POST', '/ml-beat', { workerId, temperature: c.temperature, memoryFree: 9e9, memoryTotal: 12e9, busy: c.took ? 'ml' : null, models });
  const work = async (runId) => {
    const a = await call('GET', `/ml-job/${runId}?workerId=${workerId}`, null, { raw: true });
    if (a.http !== 200) { c.log.push([runId, 'job', a.http]); return; }
    const H = a.bytes.readUInt32LE(4), job = JSON.parse(a.bytes.subarray(8, 8 + H));
    c.took = runId; c.runs += 1; c.order.push(runId);
    const say = (at, more = {}) => call('POST', '/ml-progress', { runId, workerId, phase: 'learn', step: at, of: 10, points: [{ step: at, loss: 1 / (at + 1) }], temperature: c.temperature, memory: 5e8, ...more });
    let state = { log: '', n: 0 }, t = Date.now();
    /** stopped: 'user' when somebody had enough: what it has learned by then still counts. */
    const complete = (stopped) => ({ runId, workerId, result: { slug: job.model, way: job.way, params: job.params, seed: job.seed, stopped, ms: Date.now() - t, scores: { train: {}, test: null }, held: null, seen: null, rows: null }, state, ms: Date.now() - t, temperature: c.temperature, memory: 5e8 });
    if (job.data?.kind === 'file') {
      const { parts, passes, resume } = job.data;
      if (resume) state = structuredClone(resume.keep.state ?? resume.keep); if (resume?.keep.text) c.gotBack = resume.keep.text;
      let k = resume ? resume.at[0] * parts + resume.at[1] : 0;
      while (k < parts * passes && c.on) {
        if (c.silent) { await sleep(200); continue; }
        const pass = Math.floor(k / parts), part = k % parts, p = await call('GET', `/ml-piece/${runId}/${pass}/${part}?workerId=${workerId}`, null, { raw: true });
        if (p.http === 204) continue;
        if (p.http === 410) { c.took = null; return; }
        if (p.http !== 200) { if (p.code !== 'GIVE_BACK' && !/GIVE_BACK/.test(p.bytes ?? '')) c.log.push([runId, 'piece', p.http, p.bytes?.toString().slice(0, 200)]); await call('POST', '/ml-keep', { runId, workerId, at: [pass, part], keep: { state }, release: true }); c.took = null; return; }
        c.pieces += 1; state.log += `${pass}/${part} `; state.n += p.bytes.length; k += 1;
        await sleep(msPerPiece);
        const s = await say(k, { of: parts * passes, pieces: [[pass, part]] });
        if (s.stop ?? s.data?.stop) { c.stopped = await call('POST', '/ml-complete', complete('user')); c.took = null; return; }
        if (s.giveBack ?? s.data?.giveBack) { await call('POST', '/ml-keep', { runId, workerId, at: [Math.floor(k / parts), k % parts], keep: { state }, release: true }); c.took = null; return; }
        if (Date.now() - t > 30_000) { t = Date.now(); await call('POST', '/ml-keep', { runId, workerId, at: [Math.floor(k / parts), k % parts], keep: { state } }); }
      }
    } else for (let i = 0; i < 10 && c.on; i++) { await sleep((job.params?.ms ?? msPerRun) / 10); const s = await say(i); if (s.stop ?? s.data?.stop) { await call('POST', '/ml-stopped', { runId, workerId }); c.took = null; return; } }
    if (!c.on) return;
    const done = await call('POST', '/ml-complete', complete(null));
    if (done.http !== 200) c.log.push([runId, 'complete', done.http, done.message]);
    c.took = null;
  };
  c.ended = (async () => {
    await beat(); let last = Date.now();
    while (c.on) {
      if (Date.now() - last > beatMs) { last = Date.now(); beat(); }
      const next = c.silent ? null : await call('GET', `/ml-next?workerId=${workerId}`), runId = next?.data?.runId ?? next?.runId;
      if (runId) await work(runId); else await sleep(poll);
    }
  })();
  const timer = setInterval(() => { if (c.took) beat(); }, beatMs);
  c.stop = async () => { c.on = false; clearInterval(timer); await c.ended; };
  return c;
}
