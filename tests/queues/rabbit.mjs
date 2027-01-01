// A stand-in for RabbitMQ that is as strict as the real one where programs go wrong: a mistake closes the channel and not
// the line, a confirmation for a message it doesn't know closes the channel too, what a closed channel held comes back,
// and a consumer whose queue is gone is told so. client.mjs is the other side. A test says what goes wrong and when:
//
//   broker.on('send', (m) => m.name === 'x' && 'drop')
//      'before'   the line breaks, nothing was done
//      'drop'     it is done, and the line breaks before the answer
//      'swallow'  it is done, and the answer never comes
//      'later'    it is done 400 ms later, and what comes meanwhile goes before it

import net from 'node:net';

const same = (a = {}, b = {}) => ['durable', 'deadLetterExchange', 'deadLetterRoutingKey', 'messageTtl', 'maxPriority'].every((k) => (a[k] ?? null) === (b[k] ?? null)) && JSON.stringify(a.arguments ?? {}) === JSON.stringify(b.arguments ?? {});

export async function startRabbit(port = 0) {
  const queues = new Map(), exchanges = new Map(), lines = new Set(), hooks = [];
  const seen = [];                                    // every message that was ever sent, for counting
  const fail = (code, text) => Object.assign(new Error(text), { code });
  const need = (name) => queues.get(name) ?? (() => { throw fail(404, `NOT_FOUND - no queue '${name}' in vhost '/'`); })();

  function enqueue(name, msg, front = false) {
    const q = queues.get(name);
    if (!q) return false;
    q.messages[front ? 'unshift' : 'push'](msg);
    if (msg.props.expiration && !front) setTimeout(() => { const i = q.messages.indexOf(msg); if (i >= 0) { q.messages.splice(i, 1); dead(q, msg); } }, Number(msg.props.expiration)).unref();
    pump(q);
    return true;
  }
  function dead(q, msg) {
    const { expiration, ...props } = msg.props, copy = { ...msg, props, redelivered: false };
    if (q.opts.deadLetterRoutingKey) enqueue(q.opts.deadLetterRoutingKey, copy);
    else for (const to of exchanges.get(q.opts.deadLetterExchange) ?? []) enqueue(to, copy);
  }
  function give(ch, q, msg, tag, noAck) {
    const at = ++ch.tags;
    if (!noAck) ch.unacked.set(at, { q, msg, tag });
    return { content: msg.content, props: msg.props, fields: { deliveryTag: at, redelivered: !!msg.redelivered, consumerTag: tag, exchange: '', routingKey: q.name } };
  }
  const holds = (c) => [...c.ch.unacked.values()].filter((u) => u.tag === c.tag).length;
  function pump(q) {
    for (let given = true; given && q.messages.length;) {
      given = false;
      for (const c of q.consumers) {
        if (!q.messages.length) break;
        if (!c.noAck && c.prefetch && holds(c) >= c.prefetch) continue;
        c.ch.say({ deliver: c.tag, ...give(c.ch, q, q.messages.shift(), c.tag, c.noAck) });
        given = true;
      }
    }
  }
  function settle(ch, tag, how) {
    const u = ch.unacked.get(tag);
    if (!u) throw fail(406, `PRECONDITION_FAILED - unknown delivery tag ${tag}`);
    ch.unacked.delete(tag);
    if (how === 'back') enqueue(u.q.name, { ...u.msg, redelivered: true }, true); else if (how === 'dead') dead(u.q, u.msg);
    if (how === 'ack') u.q.acked = (u.q.acked ?? 0) + 1;
    pump(u.q);
  }
  function close(ch) {
    if (!ch.open) return;
    ch.open = false;
    for (const q of queues.values()) q.consumers = q.consumers.filter((c) => c.ch !== ch);
    const held = [...ch.unacked.values()].reverse();
    ch.unacked.clear();
    for (const { q, msg } of held) enqueue(q.name, { ...msg, redelivered: true }, true);
  }
  function remove(name) {
    const q = queues.get(name);
    queues.delete(name);
    for (const c of q?.consumers ?? []) c.ch.say({ cancelled: c.tag });
  }

  const ops = {
    assertQueue(ch, { name, opts = {} }) {
      const q = queues.get(name);
      if (q && !same(q.opts, opts)) throw fail(406, `PRECONDITION_FAILED - inequivalent arg for queue '${name}'`);
      if (!q) { queues.set(name, { name, opts, messages: [], consumers: [] }); if (opts.exclusive) ch.line.own.push(name); }
      return ops.checkQueue(ch, { name });
    },
    checkQueue: (_ch, { name }) => { const q = need(name); return { queue: name, messageCount: q.messages.length, consumerCount: q.consumers.length }; },
    assertExchange: (_ch, { name }) => { if (!exchanges.has(name)) exchanges.set(name, new Set()); return { exchange: name }; },
    bindQueue: (_ch, { name, exchange }) => { need(name); (exchanges.get(exchange) ?? (() => { throw fail(404, 'NOT_FOUND - no exchange'); })()).add(name); return {}; },
    prefetch: () => ({}),
    consume(ch, { name, tag, noAck, prefetch }) { const q = need(name); q.consumers.push({ tag, noAck, prefetch, ch }); setImmediate(pump, q); return { consumerTag: tag }; },
    cancel(ch, { tag }) { for (const q of queues.values()) q.consumers = q.consumers.filter((c) => c.tag !== tag); return { consumerTag: tag }; },
    get(ch, { name }) { const q = need(name), msg = q.messages.shift(); return msg ? give(ch, q, msg, null, false) : false; },
    send(_ch, { name, content, props = {} }) { const msg = { content, props }; seen.push({ name, ...msg }); enqueue(name, msg); return {}; },
    purgeQueue(_ch, { name }) { const q = need(name), n = q.messages.length; q.messages = []; return { messageCount: n }; },
    deleteQueue(_ch, { name }) { remove(name); return {}; },
    ack: (ch, { tag }) => settle(ch, tag, 'ack'),
    nack: (ch, { tag, requeue }) => settle(ch, tag, requeue ? 'back' : 'dead'),
    closeChannel(ch) { close(ch); return {}; },
  };

  const server = net.createServer((socket) => {
    const line = { socket, channels: new Map(), own: [] };
    lines.add(line);
    const write = (o) => { if (!socket.destroyed) socket.write(`${JSON.stringify(o)}\n`); };
    let rest = '';
    socket.setEncoding('utf8');
    socket.on('data', (d) => {
      const all = (rest + d).split('\n');
      rest = all.pop();
      for (const text of all) {
        if (socket.destroyed) return;
        const m = JSON.parse(text);
        let ch = line.channels.get(m.ch);
        if (!ch) line.channels.set(m.ch, ch = { line, tags: 0, unacked: new Map(), open: true, say: (o) => write({ ch: m.ch, ...o }) });
        if (!ch.open) continue;
        const wrong = hooks.map((h) => (h.op === m.op || h.op === '*') && h.fn(m)).find(Boolean);
        if (wrong === 'before') { socket.destroy(); return; }
        const act = () => {
          try {
            const result = ops[m.op](ch, m);
            if (wrong === 'drop') { socket.destroy(); return; }
            if (m.id && wrong !== 'swallow') ch.say({ id: m.id, result: result ?? {} });
          } catch (err) { if (!err.code) throw err; close(ch); ch.say({ closed: err.code, text: err.message }); }
        };
        if (wrong === 'later') setTimeout(act, 400); else act();
      }
    });
    socket.on('error', () => {});
    socket.on('close', () => { lines.delete(line); for (const ch of line.channels.values()) close(ch); for (const name of line.own) remove(name); });
  });
  const listen = (on) => new Promise((resolve, reject) => { server.once('error', reject); server.listen(on, '127.0.0.1', resolve); });
  await listen(port);
  const mine = server.address().port;
  const text = (m) => { const s = Buffer.from(m.content, 'base64').toString(); try { return JSON.parse(s); } catch { return s; } };
  const broker = {
    url: `amqp://127.0.0.1:${mine}`, port: mine, queues, seen,
    on(op, fn) { const h = { op, fn }; hooks.push(h); return () => hooks.splice(hooks.indexOf(h), 1); },
    /** The next one like this, once. */
    once(op, fits, wrong) { let done = false; const off = broker.on(op, (m) => { if (done || !fits(m)) return null; done = true; off(); return wrong; }); return () => done; },
    depth: (name) => queues.get(name)?.messages.length ?? 0,
    held: (name) => [...lines].flatMap((l) => [...l.channels.values()]).flatMap((c) => [...c.unacked.values()]).filter((u) => u.q.name === name).length,
    consumers: (name) => queues.get(name)?.consumers.length ?? 0,
    lines: () => lines.size,
    waiting: (name) => (queues.get(name)?.messages ?? []).map(text),
    sent: (name) => seen.filter((m) => m.name === name).map(text),
    inject: (name, body, { props = {}, redelivered = false } = {}) => enqueue(name, { content: Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)).toString('base64'), props, redelivered }),
    breakLines: () => { for (const l of lines) l.socket.destroy(); },
    deleteQueue: remove,
    /** Every message that is there is forgotten, as after a broken disk. */
    empty: () => { for (const q of queues.values()) q.messages = []; },
    async away() { broker.breakLines(); await new Promise((r) => { server.close(r); }); return () => listen(mine); },
    close: () => new Promise((r) => { broker.breakLines(); if (server.listening) server.close(r); else r(); }),
  };
  return broker;
}
