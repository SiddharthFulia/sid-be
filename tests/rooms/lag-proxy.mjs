// A slow line between a page and a test server on this computer.
//
//   node tests/rooms/lag-proxy.mjs <listen> <server> [there and back, ms] [jitter, ms] [pauses, 0..1]
//   node tests/rooms/lag-proxy.mjs 4183 4182 150 40 0.02
//
// TCP loses nothing, it only comes late: a lost packet holds up everything behind it. So each
// direction keeps its order, takes half the time give or take half the jitter, and stands still at times.
import net from 'node:net';
import { pathToFileURL } from 'node:url';

export function lagProxy({ listen, to, trip = 150, jitter = 40, pauses = 0.02, pause = 200 }) {
  const slow = (from, into) => {
    const queue = [];
    let free = 0, timer = null;
    const send = () => {
      timer = null;
      while (queue.length && queue[0].at <= performance.now()) { const { bytes } = queue.shift(); if (!bytes) into.end(); else if (into.writable) into.write(bytes); }
      if (queue.length) timer = setTimeout(send, queue[0].at - performance.now());
    };
    const put = (bytes) => {
      free = Math.max(free, performance.now() + trip / 2 + (Math.random() - 0.5) * jitter + (Math.random() < pauses ? pause : 0));
      queue.push({ at: free, bytes });
      timer ??= setTimeout(send, free - performance.now());
    };
    from.on('data', put);
    from.on('end', () => put(null));
    from.on('error', () => { clearTimeout(timer); into.destroy(); });
  };
  const server = net.createServer((page) => {
    const line = net.connect(to, '127.0.0.1');
    page.setNoDelay(true);
    line.setNoDelay(true);
    slow(page, line);
    slow(line, page);
  });
  return new Promise((ok, no) => { server.once('error', no); server.listen(listen, '127.0.0.1', () => ok(server)); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [listen, to, trip = 150, jitter = 40, pauses = 0.02] = process.argv.slice(2).map(Number);
  if (!listen || !to) { console.log('node lag-proxy.mjs <listen> <server> [trip ms] [jitter ms] [pauses 0..1]'); process.exit(1); }
  await lagProxy({ listen, to, trip, jitter, pauses });
  console.log(`127.0.0.1:${listen} → ${to}, ${trip} ms there and back, ${jitter} ms jitter, ${pauses * 100} % pauses`);
}
