// The first step of each program that PM2 runs: server.js, consumers/index.js, workers/videoEditor.js and
// workers/judge.js load the rest of themselves through this. It imports nothing, so that nothing of ours can be missing before it works.
//
// PM2 loads a program with import(), and when that fails it only prints why (lib/ProcessContainerFork.js, @pm2/io). The
// process would stay: "online", with nothing in it, and never started again. So until the program says that it is up,
// whatever fails ends it with 1, and PM2 tries again, each time a little later (ecosystem.config.cjs). Once it is up, a
// rejection that nobody caught is written down by PM2 and ends nothing.

let running = false;
const fail = (err) => { console.error('The start failed, this process ends:', err); process.exit(1); };

export async function start(load) {
  process.on('unhandledRejection', fail);
  try { await load(); } catch (err) { if (running) throw err; fail(err); }
}
/** The program says so itself, once what it is there for has begun. */
export function up() { running = true; process.off('unhandledRejection', fail); }
