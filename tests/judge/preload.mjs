// Loaded before the server and the judge in tests (`node --import`): the broker is the one of tests/swarm/broker.mjs, in
// the memory of the test, and nothing asks anybody outside.
import { registerHooks } from 'node:module';

const fake = new URL('../swarm/fake-amqplib.mjs', import.meta.url).href;
registerHooks({ resolve: (specifier, context, next) => (specifier === 'amqplib' ? { url: fake, shortCircuit: true } : next(specifier, context)) });
globalThis.fetch = async () => { throw new Error('no network in tests'); };
// Windows can't deliver SIGTERM to a child, so tests ask for a clean shutdown over IPC.
process.on('message', async (m) => {
  if (m === 'shutdown') process.emit('SIGTERM');
  // What deleting an account does, for the owner of this run.
  if (m?.forget) {
    const { runOf } = await import('../../services/judge/store.js'), { forgetOwner } = await import('../../services/judge/index.js');
    forgetOwner(runOf(m.forget).owner);
  }
});
