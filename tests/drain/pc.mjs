// A made-up PC with a graphics card: takes the work of every lane from the broker, one at a
// time, is busy with it for a moment, hands the result in and only then says that the message
// is done, as the real worker does. It asks again when the server is away, and it knows what it
// has finished, so the same message twice is not worked on twice.

import fs from 'node:fs';

const sleep = (ms, signal) => new Promise((done, no) => {
  if (signal?.aborted) return no(signal.reason);
  const t = setTimeout(done, ms);
  return signal?.addEventListener('abort', () => { clearTimeout(t); no(signal.reason); }, { once: true });
});

/** amqplib: the real one or the one of the tests. keep: a place for a result, gives its address. */
export function makePc({ base, token, url, amqplib, keep, clip, ms = 1500 }) {
  const shot = fs.readFileSync(clip), glb = Buffer.from(`glTF${'0'.repeat(2000)}`);
  const pc = { did: [], finished: new Set(), on: false, lost: 0 };
  let conn = null, stop = null, loops = [];

  const ask = async (signal, method, path, body, form) => {
    for (let wait = 300; ; wait = Math.min(3000, wait * 1.6)) {
      try {
        const res = await fetch(`${base}/api${path}`, { method, signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]), headers: { authorization: `Bearer ${token}`, 'x-worker-id': 'made-up-pc', ...(body && !form && { 'content-type': 'application/json' }) }, body: form ? form() : body && JSON.stringify(body) });
        const answer = await res.json().catch(() => ({}));
        if (res.status < 500 && res.status !== 429) return { http: res.status, ...answer };
      } catch (err) { if (signal.aborted) throw signal.reason; pc.lost += 1; void err; }
      await sleep(wait, signal);
    }
  };
  /** What each lane says while it works and at the end. */
  const film = (id) => keep(Buffer.concat([shot, Buffer.from(String(id))]), 'made');
  const end = (path, fields) => (signal, id) => ask(signal, 'POST', `/gpu-worker/${path}-complete`, fields(id));
  const lanes = {
    video: { queues: ['video_fast_queue', 'video_quality_queue'], id: 'jobId', tell: 'job-progress', read: (s, id) => ask(s, 'GET', `/ai-video/status/${id}`), done: end('job', (id) => ({ jobId: id, videoUrl: film(id), bytes: shot.length })), http: true },
    picture: { queues: ['image_enhance_queue'], id: 'imageId', tell: 'image-progress', read: (s, id) => ask(s, 'GET', `/image-enhance/status/${id}`), done: end('image', (id) => ({ imageId: id, outputUrl: keep(Buffer.from(`\x89PNG${id}`, 'latin1'), 'picture') })) },
    lipsync: { queues: ['lipsync_queue'], id: 'jobId', tell: 'lipsync-progress', read: (s, id) => ask(s, 'GET', `/lipsync/status/${id}`), done: end('lipsync', (id) => ({ jobId: id, outputUrl: film(id) })) },
    audio: { queues: ['audio_queue'], id: 'jobId', tell: 'audio-progress', read: (s, id) => ask(s, 'GET', `/audio/status/${id}`), done: end('audio', (id) => ({ jobId: id, outputUrl: film(id) })) },
    mesh: { queues: ['mesh_queue'], id: 'jobId', tell: 'mesh-progress', read: (s, id) => ask(s, 'GET', `/gpu-worker/mesh-job/${id}`), done: (s, id) => ask(s, 'POST', '/gpu-worker/mesh-complete-binary', true, () => { const f = new FormData(); f.set('jobId', id); f.set('glb', new Blob([glb]), 'model.glb'); return f; }) },
    deepfake: { queues: ['deepfake_queue'], id: 'jobId', tell: 'deepfake-progress', read: (s, id) => ask(s, 'GET', `/gpu-worker/deepfake-job/${id}`), done: end('deepfake', (id) => ({ jobId: id, outputUrl: keep(Buffer.from(`\x89PNG${id}`, 'latin1'), 'face') })) },
    download: { queues: ['yt_queue'], id: 'jobId', tell: 'yt-progress', read: (s, id) => ask(s, 'GET', `/gpu-worker/yt-job/${id}`), done: (s, id) => ask(s, 'POST', `/gpu-worker/yt-complete/${id}`, true, () => { const f = new FormData(); f.set('title', 'A song'); f.set('file', new Blob([shot], { type: 'video/mp4' }), 'song.mp4'); return f; }) },
    room: { queues: ['room_queue'], id: 'jobId', tell: 'room-progress', read: () => ({ http: 200, data: { status: 'rendering' } }), done: end('room', (id) => ({ jobId: id, mp4Url: film(id) })) },
  };

  /** Gives back what the server said to the result, or null when there was nothing to do. */
  async function work(name, lane, id, signal) {
    const key = `${name}:${id}`;
    if (pc.finished.has(key)) return null;
    const row = await lane.read(signal, id);
    if (row.http === 404 || ['completed', 'failed', 'cancelled'].includes(row.data?.status) || (lane.http && !['queued', 'processing'].includes(row.data?.status))) return null;
    const entry = { lane: name, id: String(id), from: Date.now(), to: null, http: null };
    pc.did.push(entry);
    for (let i = 1; i <= 3; i += 1) { await sleep(ms / 3, signal); await ask(signal, 'POST', `/gpu-worker/${lane.tell}`, { [lane.id]: id, message: `Step ${i}`, step: i, total: 3, percent: 30 * i, logLine: `step ${i}` }); }
    entry.to = Date.now();
    const answer = await lane.done(signal, id);
    entry.http = answer.http;
    pc.finished.add(key);
    return answer;
  }

  pc.start = async () => {
    pc.on = true; stop = new AbortController();
    const { signal } = stop;
    const inbox = Object.fromEntries(Object.keys(lanes).map((l) => [l, []]));
    const join = async () => {
      for (let wait = 200; !signal.aborted; wait = Math.min(2000, wait * 1.5)) {
        try {
          const mine = conn = await amqplib.connect(url);
          mine.on('error', () => {});
          mine.on('close', () => { if (conn === mine) conn = null; for (const list of Object.values(inbox)) list.length = 0; if (!signal.aborted) setTimeout(join, 300); });
          for (const [name, lane] of Object.entries(lanes)) for (const queue of lane.queues) {
            // The server makes the queues; a broker closes the channel of whoever asks too early.
            let ch;
            for (;;) { try { ch = await mine.createChannel(); ch.on('error', () => {}); await ch.checkQueue(queue); break; } catch (err) { if (signal.aborted || conn !== mine) throw err; await sleep(300, signal); } }
            await ch.prefetch(1);
            await ch.consume(queue, (msg) => { if (msg) inbox[name].push({ id: JSON.parse(msg.content.toString())[lane.id], done: () => { try { ch.ack(msg); } catch { /* the line is gone: it comes again */ } } }); });
          }
          return;
        } catch { try { conn?.close(); } catch { /* never opened */ } conn = null; await sleep(wait, signal).catch(() => {}); }
      }
    };
    join();
    loops = Object.entries(lanes).map(async ([name, lane]) => {
      let idle = 0;
      while (!signal.aborted) {
        try {
          const msg = inbox[name].shift();
          if (msg) { idle = 0; await work(name, lane, msg.id, signal); msg.done(); continue; }
          await sleep(60, signal); idle += 60;
          if (lane.http && idle > 2500) {                // nothing in the queue: the old way, over HTTP
            idle = 0;
            const { data } = await ask(signal, 'GET', '/gpu-worker/next-job?role=local&workerId=made-up-pc');
            if (data?.jobId) await work(name, lane, data.jobId, signal);
          }
        } catch (err) { if (signal.aborted) return; await sleep(200, signal).catch(() => {}); void err; }
      }
    });
  };
  /** Pulled out of the wall: nothing is said to anybody, the line to the broker just ends. */
  pc.cut = async () => { pc.on = false; stop?.abort(new Error('cut')); const was = conn; conn = null; was?.socket?.destroy?.(); was?.connection?.stream?.destroy?.(); await Promise.allSettled(loops); };
  /** Jobs that were begun and have not ended, since this moment. */
  pc.busy = (since = 0) => pc.did.filter((d) => d.from >= since && !d.to).length;
  /** How often a job was begun. */
  pc.begun = (id) => pc.did.filter((d) => d.id === String(id)).length;
  /** How often a job was worked on to the end. */
  pc.times = (id) => pc.did.filter((d) => d.id === String(id) && d.to).length;
  return pc;
}
