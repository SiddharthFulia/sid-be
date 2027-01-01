// Stands in for `amqplib` (see preload.mjs) and talks to broker.mjs.
import net from 'net';
import { EventEmitter } from 'events';

class Channel extends EventEmitter {
  constructor(conn) { super(); this.conn = conn; this.limit = 1; }
  prefetch(n) { this.limit = n; return Promise.resolve({}); }
  assertQueue(name, opts) { return this.conn.call('assertQueue', { name, opts }); }
  checkQueue(name) { return this.conn.call('checkQueue', { name }); }
  assertExchange(name) { return this.conn.call('assertExchange', { name }); }
  bindQueue(name, exchange) { return this.conn.call('bindQueue', { name, exchange }); }
  async consume(name, fn, { noAck = false } = {}) {
    const tag = `c${Math.random().toString(36).slice(2)}`;
    this.conn.consumers.set(tag, fn);
    await this.conn.call('consume', { name, tag, noAck, prefetch: this.limit });
    return { consumerTag: tag };
  }
  cancel(tag) { return this.conn.call('cancel', { tag }); }
  sendToQueue(name, buf, props = {}) { this.conn.post('send', { name, content: buf.toString('base64'), props }); return true; }
  ack(msg) { this.conn.post('ack', { tag: msg.fields.deliveryTag }); }
  nack(msg, _all, requeue = true) { this.conn.post('nack', { tag: msg.fields.deliveryTag, requeue }); }
  async close() {}
}

/** The broker says when it has a message. */
class ConfirmChannel extends Channel {
  sendToQueue(name, buf, props = {}, done = () => {}) { if (!this.conn.open) throw new Error('Channel closed'); this.conn.call('send', { name, content: buf.toString('base64'), props }).then(() => done(null), done); return true; }
}

class Connection extends EventEmitter {
  constructor(socket) {
    super();
    Object.assign(this, { socket, consumers: new Map(), pending: new Map(), next: 0, open: true });
    let buffer = '';
    socket.on('data', (d) => {
      buffer += d;
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) this.receive(JSON.parse(line));
    });
    socket.on('error', () => {});
    socket.on('close', () => {
      this.open = false;
      for (const p of this.pending.values()) p.reject(new Error('connection closed'));
      this.emit('close');
    });
  }
  receive(m) {
    if (m.id) { const p = this.pending.get(m.id); this.pending.delete(m.id); return m.error ? p.reject(new Error(m.error)) : p.resolve(m.result); }
    this.consumers.get(m.deliver)?.({ content: Buffer.from(m.content, 'base64'), properties: m.props, fields: { deliveryTag: m.tag, redelivered: m.redelivered } });
  }
  post(op, data) { if (!this.open) throw new Error('Channel closed'); this.socket.write(`${JSON.stringify({ op, ...data })}\n`); }
  call(op, data) { return new Promise((resolve, reject) => { const id = ++this.next; this.pending.set(id, { resolve, reject }); try { this.post(op, { id, ...data }); } catch (e) { reject(e); } }); }
  async createChannel() { return new Channel(this); }
  async createConfirmChannel() { return new ConfirmChannel(this); }
  async close() { this.socket.end(); }
}

export async function connect(url) {
  const { hostname, port } = new URL(url);
  const socket = net.connect(Number(port), hostname);
  await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('error', reject); });
  return new Connection(socket);
}
export default { connect };
