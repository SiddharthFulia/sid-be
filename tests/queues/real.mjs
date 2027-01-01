// A real RabbitMQ behind the same words as the stand-in (rabbit.mjs), for RABBITMQ_REAL. Each stand gets a virtual host of its
// own, so nothing is left over from the one before. It can't be told to fail at a chosen moment, so on() and once() are missing
// here: those tests are for the stand-in. rabbitmqctl needs sudo without a password, as on GitHub's machines. CHECK_CTL and
// CHECK_CLIENT put something else in the place of rabbitmqctl and amqplib, so that this file can be tried without a real one.

import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { MessageChannel, Worker, isMainThread, receiveMessageOnPort, workerData } from 'node:worker_threads';

const text = (m) => { const s = Buffer.from(m.content, 'base64').toString(); try { return JSON.parse(s); } catch { return s; } };
function ctl(...args) {
  const [program, ...first] = (process.env.CHECK_CTL ?? 'sudo rabbitmqctl').split(' '), r = spawnSync(program, [...first, '-q', ...args], { encoding: 'utf8', timeout: 90_000, windowsHide: true });
  if (r.status !== 0) throw new Error(`rabbitmqctl ${args.join(' ')}: ${r.stderr || r.error || r.stdout}`);
  return r.stdout.split('\n').map((l) => l.trim().split(/\s+/));
}

let made = 0;
export async function startReal(url, version) {
  const host = `t${process.pid}-${made += 1}`, mine = `${url.replace(/\/$/, '')}/${host}`, { username } = new URL(url), at = ['-p', host];
  ctl('add_vhost', host); ctl('set_permissions', ...at, username || 'guest', '.*', '.*', '.*'); ctl('trace_on', ...at);

  // The tests ask and go on at once, so the questions go to a thread and this one waits for the answer.
  const flag = new Int32Array(new SharedArrayBuffer(4)), { port1, port2 } = new MessageChannel();
  const worker = new Worker(new URL(import.meta.url), { workerData: { url: mine, version, flag, port: port2 }, transferList: [port2] });
  const ask = (what, ...args) => {
    Atomics.store(flag, 0, 0); port1.postMessage({ what, args });
    if (Atomics.wait(flag, 0, 0, 45_000) === 'timed-out') throw new Error(`the broker says nothing: ${what} ${args[0] ?? ''}`);
    const { result, wrong } = receiveMessageOnPort(port1).message;
    if (wrong) throw new Error(`${what} ${args[0] ?? ''}: ${wrong}`);
    return result;
  };
  ask('ready');
  const names = () => ctl('list_queues', ...at, 'name', 'messages').filter((l) => /^\d+$/.test(l[1])).map((l) => l[0]).filter((n) => n !== 'seen-by-the-tests' && !n.startsWith('agent_replies.'));       // those belong to the connection of their API alone
  const only = () => { throw new Error('only the stand-in can be told to fail (rabbit.mjs)'); };
  return {
    url: mine, on: only, once: only,
    get seen() { return ask('seen'); },
    queues: { has: (name) => ask('look', name) !== null, get: (name) => ({ messages: ask('waiting', name) }) },
    depth: (name) => ask('look', name)?.messageCount ?? 0,
    consumers: (name) => ask('look', name)?.consumerCount ?? 0,
    held: (name) => Number(ctl('list_queues', ...at, 'name', 'messages_unacknowledged').find((l) => l[0] === name)?.[1] ?? 0),
    waiting: (name) => ask('waiting', name).map(text),
    sent: (name) => ask('seen').filter((m) => m.name === name).map(text),
    /** Whether it came before is for the broker alone to say, so `redelivered` can't be chosen here. */
    inject: (name, body, { props = {} } = {}) => ask('inject', name, typeof body === 'string' ? body : JSON.stringify(body), props),
    breakLines: () => { ctl('close_all_connections', ...at, 'a test'); },
    empty: () => { for (const name of names()) ask('purge', name); },
    async away() { ctl('stop_app'); return async () => { ctl('start_app'); ctl('trace_on', ...at); }; },
    async close() { await worker.terminate(); port1.close(); ctl('delete_vhost', host); },
  };
}

if (!isMainThread && workerData?.flag) {
  const { url, version, flag, port } = workerData, wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const amqp = process.env.CHECK_CLIENT ? await import(process.env.CHECK_CLIENT) : createRequire(path.join(version, 'package.json'))('amqplib');
  const seen = [], pack = (m) => ({ content: m.content.toString('base64'), props: m.properties });
  let line = null;
  /** The line, called anew when the broker was away or has closed it. */
  async function connected() {
    for (const end = Date.now() + 40_000; !line;) {
      try {
        const c = await (amqp.connect ?? amqp.default.connect)(url); c.on('error', () => {}); c.on('close', () => { if (line === c) line = null; });
        // What is sent to any queue comes here as well (the broker's trace). The queue stays when this line breaks.
        const ch = await c.createChannel(); ch.on('error', () => {});
        await ch.assertQueue('seen-by-the-tests', { durable: true });
        if (!process.env.CHECK_CLIENT) await ch.bindQueue('seen-by-the-tests', 'amq.rabbitmq.trace', 'publish.#');
        await ch.consume('seen-by-the-tests', (m) => { if (m) seen.push({ name: String(m.properties.headers?.routing_keys?.[0]), ...pack(m) }); }, { noAck: true });
        line = c;
      } catch (err) { if (Date.now() > end) throw err; await wait(200); }
    }
    return line;
  }
  async function onChannel(fn) {
    for (let n = 0; ; n++) {
      let ch = null;
      try { ch = await (await connected()).createChannel(); ch.on('error', () => {}); const r = await fn(ch); await ch.close(); return r; } catch (err) { if (/404|NOT_FOUND|NOT-FOUND/.test(err.message)) return null; if (n >= 3) throw err; await wait(200); }
    }
  }
  const does = {
    ready: () => connected().then(() => true),
    look: (name) => onChannel((ch) => ch.checkQueue(name)),
    /** All that wait there, in their order. They are taken and given back in one go. */
    waiting: (name) => onChannel(async (ch) => { const all = []; for (let m; (m = await ch.get(name));) all.push(m); const list = all.map(pack); for (const m of all.reverse()) ch.nack(m, false, true); await ch.checkQueue(name); return list; }).then((r) => r ?? []),
    inject: (name, body, props) => onChannel(async (ch) => { ch.sendToQueue(name, Buffer.from(body), { persistent: true, ...props }); await ch.checkQueue(name); return true; }),
    purge: (name) => onChannel((ch) => ch.purgeQueue(name).then(() => true)),
    /** The trace comes a moment after the message itself. */
    seen: async () => { await connected(); for (let n = -1; n !== seen.length;) { n = seen.length; await wait(60); } return seen; },
  };
  port.on('message', async ({ what, args }) => {
    let answer; try { answer = { result: await does[what](...args) }; } catch (err) { answer = { wrong: err.message }; }
    port.postMessage(answer); Atomics.store(flag, 0, 1); Atomics.notify(flag, 0);
  });
}
