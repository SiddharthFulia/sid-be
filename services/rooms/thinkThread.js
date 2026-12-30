import { parentPort } from 'worker_threads';

parentPort.on('message', async ({ id, url, state, seat, level }) => {
  try {
    const { default: game } = await import(url);
    parentPort.postMessage({ id, move: game.bot(state, seat, level) ?? null });
  } catch (err) { parentPort.postMessage({ id, error: err?.message || String(err) }); }
});
