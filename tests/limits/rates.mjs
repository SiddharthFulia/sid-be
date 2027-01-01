// The API counts its limits in memory (services/swarm/rateLimit.js). A test that wants to read or change the table of a
// whole server asks for it here: everything is written down first, and afterwards the server reads the table anew.

/** In the server: part of what is loaded before it (preload.mjs). */
export function listen() {
  process.on('message', async (m) => {
    if (!m?.limits) return;
    const { flushRates, inMemory } = await import('../../services/swarm/rateLimit.js');
    await flushRates();
    inMemory();
    process.send(m);
  });
}

/** In the test, before it looks at `swarm_rate` of this server. */
export const inTable = (child) => new Promise((done) => {
  const hear = (m) => { if (m?.limits) { child.off('message', hear); done(); } };
  child.on('message', hear); child.send({ limits: true });
});
