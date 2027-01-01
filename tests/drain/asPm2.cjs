// Loads a program as PM2 6.0.14 does: lib/ProcessContainerFork.js with @pm2/io 6.1.0 (features/notify.js) before it.
// That one prints what nobody caught. Only an exception ends the process, and only when nobody else listens for it.
// With the real PM2: the job "What only Linux shows".
const { pathToFileURL } = require('node:url');

process.on('uncaughtException', (err) => { console.error(err); if (process.listeners('uncaughtException').length === 1) process.exit(1); });
process.on('unhandledRejection', (err) => { if (err !== undefined) console.error(err); });
process.on('message', (m) => { if (m === 'reject') Promise.reject(new Error('nobody caught this one')); });      // of the test
import(pathToFileURL(process.env.pm_exec_path));
