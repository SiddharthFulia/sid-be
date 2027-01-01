// A server in a process of its own, in a folder that stays, for the tests that kill it (stand.mjs, second()).
import crypto from 'node:crypto';

process.chdir(process.argv[2]);
process.env.DOTENV_CONFIG_PATH = 'none.env';
const scrypt = crypto.scrypt;
crypto.scrypt = (password, salt, length, options, done) => scrypt(password, salt, length, { ...options, N: 16, p: 1 }, done);
const { default: app } = await import('../../app.js');
const { db } = await import('../../services/aiVideo/db.js');
const ml = await import('../../services/ml/index.js'), { lanes } = await import('../../services/ml/line.js'), { tables } = await import('../../services/ml/schema.js'), window = await import('../../services/ml/window.js');
const { closeStreams } = await import('../../controllers/ml/index.js');
ml.prepareMl();
const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
ml.startMl();
process.on('message', async ({ code, stop }) => {
  if (stop) { closeStreams(); await ml.stopMl(); process.exit(); }
  let value; try { value = await new Function('db', 'lanes', 'ml', 'tables', 'window', code)(db, lanes, ml, tables, window); } catch (err) { value = { error: err.message }; }
  process.send({ value });
});
process.on('disconnect', () => process.exit());
process.send({ base: `http://127.0.0.1:${server.address().port}/api` });
