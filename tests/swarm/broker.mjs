// A tiny in-memory message broker for the tests: durable work queues, prefetch,
// acks, redelivery, dead lettering and per-message expiry. No Docker, no network
// beyond localhost. `fake-amqplib.mjs` is the client side.

import net from 'net';

export function startBroker(port = 0) {
  const queues = new Map();
  const exchanges = new Map();
  const sockets = new Set();
  let tags = 0, cancelMs = 0;

  const queue = (name) => queues.get(name);
  const enqueue = (name, msg, front = false) => {
    const q = queue(name);
    if (!q) return;                                       // unroutable, dropped like a real broker does
    q.messages[front ? 'unshift' : 'push'](msg);
    if (msg.props.expiration) {
      setTimeout(() => {
        const i = q.messages.indexOf(msg);
        if (i !== -1) { q.messages.splice(i, 1); deadLetter(q, msg); }
      }, Number(msg.props.expiration)).unref();
    }
    pump(q);
  };
  const deadLetter = (q, msg) => {
    const props = { ...msg.props };
    delete props.expiration;
    const copy = { ...msg, props, redelivered: false };
    if (q.opts.deadLetterRoutingKey) enqueue(q.opts.deadLetterRoutingKey, copy);
    else for (const target of exchanges.get(q.opts.deadLetterExchange) || []) enqueue(target, copy);
  };
  const pump = (q) => {
    for (let given = true; given && q.messages.length;) {
      given = false;
      for (const c of q.consumers) {
        if (!q.messages.length) break;
        if (!c.noAck && c.unacked.size >= c.prefetch) continue;
        const msg = q.messages.shift();
        const tag = ++tags;
        if (!c.noAck) { c.unacked.set(tag, msg); c.client.unacked.set(tag, { q, c, msg }); }
        c.client.send({ deliver: c.tag, tag, content: msg.content, props: msg.props, redelivered: !!msg.redelivered });
        given = true;
      }
    }
  };
  const settle = (client, tag, how) => {
    const u = client.unacked.get(tag);
    if (!u) return;
    client.unacked.delete(tag); u.c.unacked.delete(tag);
    if (how === 'requeue') enqueue(u.q.name, { ...u.msg, redelivered: true }, true);
    else if (how === 'reject') deadLetter(u.q, u.msg);
    pump(u.q);
  };

  const server = net.createServer((socket) => {
    const client = { unacked: new Map(), send: (o) => socket.write(`${JSON.stringify(o)}\n`), own: [] };
    sockets.add(socket);
    const ops = {
      assertQueue({ name, opts }) {
        if (!queue(name)) { queues.set(name, { name, opts: opts || {}, messages: [], consumers: [] }); if (opts?.exclusive) client.own.push(name); }
        return { queue: name, messageCount: queue(name).messages.length, consumerCount: queue(name).consumers.length };
      },
      checkQueue: ({ name }) => { if (!queue(name)) throw new Error(`no queue ${name}`); return { messageCount: queue(name).messages.length, consumerCount: queue(name).consumers.length }; },
      assertExchange({ name }) { if (!exchanges.has(name)) exchanges.set(name, new Set()); return {}; },
      bindQueue({ name, exchange }) { exchanges.get(exchange).add(name); return {}; },
      consume({ name, tag, noAck, prefetch }) { queue(name).consumers.push({ tag, noAck, prefetch, client, unacked: new Map() }); setImmediate(() => pump(queue(name))); return {}; },
      cancel({ tag }) { for (const q of queues.values()) q.consumers = q.consumers.filter((c) => c.tag !== tag); return {}; },
      send: ({ name, content, props }) => enqueue(name, { content, props }),
      ack: ({ tag }) => settle(client, tag, 'ack'),
      nack: ({ tag, requeue }) => settle(client, tag, requeue ? 'requeue' : 'reject'),
    };
    let buffer = '';
    socket.on('data', (d) => {
      buffer += d;
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        const m = JSON.parse(line);
        if (m.op === 'cancel' && cancelMs) { setTimeout(() => client.send({ id: m.id, result: ops.cancel(m) }), cancelMs); continue; }
        try { const r = ops[m.op](m); if (m.id) client.send({ id: m.id, result: r }); } catch (e) { if (m.id) client.send({ id: m.id, error: e.message }); }
      }
    });
    socket.on('error', () => {});
    socket.on('close', () => {
      sockets.delete(socket);
      for (const q of queues.values()) q.consumers = q.consumers.filter((c) => c.client !== client);
      for (const name of client.own) queues.delete(name);
      for (const tag of [...client.unacked.keys()].reverse()) settle(client, tag, 'requeue');
    });
  });

  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({
    port: server.address().port,
    depth: (name) => queue(name)?.messages.length ?? 0,
    consumers: (name) => queue(name)?.consumers.length ?? 0,
    /** Waiting, or with somebody who hasn't acknowledged them. */
    open: (name) => (queue(name)?.messages.length ?? 0) + (queue(name)?.consumers.reduce((n, c) => n + c.unacked.size, 0) ?? 0),
    names: () => [...queues.keys()],
    messages: (name) => (queue(name)?.messages ?? []).map((m) => JSON.parse(Buffer.from(m.content, 'base64').toString())),
    inject: (name, content) => enqueue(name, { content: Buffer.from(content).toString('base64'), props: {} }),
    /** Who wants no more messages still gets some for so long, as with a broker far away. */
    slowCancel: (ms) => { cancelMs = ms; },
    dropConnections: () => { for (const s of sockets) s.destroy(); },
    close: () => new Promise((r) => { for (const s of sockets) s.destroy(); server.close(r); }),
    /** Gone for a while: the work in the queues stays, as in a broker that writes it to the disk. */
    async away() { const { port: was } = server.address(); await this.close(); return () => new Promise((r) => { server.listen(was, '127.0.0.1', r); }); },
  })));
}
