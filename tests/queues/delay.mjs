// Loaded into every program of the measurement (measure.mjs): each second, how late its event loop is and how much processor it uses.
import fs from 'node:fs';
import path from 'node:path';
import { monitorEventLoopDelay } from 'node:perf_hooks';

const who = path.basename(process.argv[1] ?? '') === 'server.js' ? 'api' : 'consumer', late = monitorEventLoopDelay({ resolution: 5 });
late.enable();
let cpu = process.cpuUsage(), at = performance.now();
setInterval(() => {
  const used = process.cpuUsage(cpu), now = performance.now();
  cpu = process.cpuUsage();
  fs.appendFileSync(path.join(process.cwd(), 'delay.jsonl'), `${JSON.stringify({ who, at: Date.now(), p99: late.percentile(99) / 1e6, max: late.max / 1e6, cpu: (used.user + used.system) / 1000 / (now - at) })}\n`);
  late.reset(); at = now;
}, 1000).unref();
