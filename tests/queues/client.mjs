// Takes the place of `amqplib` in the programs under test, and talks to rabbit.mjs. It behaves as version 1 of the real one:
// on a closed channel everything throws, what nobody answered is refused, and a channel can close while the line stays.

import { EventEmitter } from 'node:events';
import net from 'node:net';

const closed = () => Object.assign(new Error('Channel closed'), { name: 'IllegalOperationError' });
const plain = ({ headers = {}, ...p } = {}) => ({ headers, ...p });

class Channel extends EventEmitter {
  constructor(line, n, confirm) { super(); Object.assign(this, { line, n, confirm, open: true, limit: 0, calls: new Map(), unconfirmed: new Map(), consumers: new Map() }); }
  post(op, data) { if (!this.open) throw closed(); this.line.write({ ch: this.n, op, ...data }); }
  call(op, data = {}) { return new Promise((resolve, reject) => { const id = ++this.line.ids; this.post(op, { id, ...data }); this.calls.set(id, { resolve, reject }); }); }
  async prefetch(n) { this.limit = n; return this.call('prefetch'); }
  async assertQueue(name, opts) { return this.call('assertQueue', { name, opts }); }
  async checkQueue(name) { return this.call('checkQueue', { name }); }
  async purgeQueue(name) { return this.call('purgeQueue', { name }); }
  async deleteQueue(name) { return this.call('deleteQueue', { name }); }
  async assertExchange(name) { return this.call('assertExchange', { name }); }
  async bindQueue(name, exchange) { return this.call('bindQueue', { name, exchange }); }
  async consume(name, fn, { noAck = false, consumerTag = `c${Math.random().toString(36).slice(2)}` } = {}) {
    this.consumers.set(consumerTag, fn);
    return this.call('consume', { name, tag: consumerTag, noAck, prefetch: this.limit });
  }
  async cancel(tag) { return this.call('cancel', { tag }); }
  async get(name) { const m = await this.call('get', { name }); return m && { content: Buffer.from(m.content, 'base64'), properties: plain(m.props), fields: m.fields }; }
  sendToQueue(name, content, props = {}, done) {
    if (!this.open) throw closed();
    if (!Buffer.isBuffer(content)) throw new TypeError('content is not a buffer');
    const body = { name, content: content.toString('base64'), props };
    if (!this.confirm) { this.post('send', body); return true; }
    const id = ++this.line.ids;
    this.post('send', { id, ...body });
    this.unconfirmed.set(id, done ?? (() => {}));
    return true;
  }
  publish(exchange, key, content, props, done) { if (exchange) throw new Error('only the default exchange here'); return this.sendToQueue(key, content, props, done); }
  async waitForConfirms() { while (this.open && this.unconfirmed.size) await new Promise((r) => { setTimeout(r, 5); }); if (!this.open) throw closed(); }
  ack(msg) { this.post('ack', { tag: msg.fields.deliveryTag }); }
  nack(msg, _upTo, requeue = true) { this.post('nack', { tag: msg.fields.deliveryTag, requeue }); }
  reject(msg, requeue = true) { this.nack(msg, false, requeue); }
  async close() { await this.call('closeChannel'); this.over(); }
  over(err) {
    if (!this.open) return;
    this.open = false;
    const wrong = new Error(err ? err.message : 'Channel ended, no reply will be forthcoming');
    for (const c of this.calls.values()) c.reject(wrong);
    for (const done of this.unconfirmed.values()) done(new Error('channel closed'));
    this.calls.clear(); this.unconfirmed.clear();
    if (err) this.emit('error', err);
    this.emit('close');
  }
  hear(m) {
    if (m.closed) return this.over(Object.assign(new Error(`Operation failed: ${m.closed} (${m.text})`), { code: m.closed }));
    if (m.cancelled) { this.consumers.get(m.cancelled)?.(null); return null; }
    if (m.deliver) return this.consumers.get(m.deliver)?.({ content: Buffer.from(m.content, 'base64'), properties: plain(m.props), fields: m.fields });
    const call = this.calls.get(m.id), done = this.unconfirmed.get(m.id);
    this.calls.delete(m.id); this.unconfirmed.delete(m.id);
    call?.resolve(m.result); done?.(null);
    return null;
  }
}

class Line extends EventEmitter {
  constructor(socket) {
    super();
    Object.assign(this, { socket, channels: new Map(), ids: 0, n: 0, open: true, connection: { serverProperties: { product: 'stand-in' } } });
    let rest = '';
    socket.setEncoding('utf8');
    socket.on('data', (d) => { const all = (rest + d).split('\n'); rest = all.pop(); for (const t of all) { const m = JSON.parse(t); this.channels.get(m.ch)?.hear(m); } });
    socket.on('error', () => {});
    socket.on('close', () => {
      if (!this.open) return;
      this.open = false;
      for (const ch of this.channels.values()) ch.over();
      if (!this.ending) this.emit('error', new Error('Unexpected close'));
      this.emit('close');
    });
  }
  write(o) { if (!this.open) throw closed(); this.socket.write(`${JSON.stringify(o)}\n`); }
  make(confirm) { if (!this.open) throw Object.assign(new Error('Connection closed'), { name: 'IllegalOperationError' }); const ch = new Channel(this, ++this.n, confirm); this.channels.set(ch.n, ch); return ch; }
  async createChannel() { return this.make(false); }
  async createConfirmChannel() { return this.make(true); }
  async close() { this.ending = true; if (!this.open) throw closed(); await new Promise((r) => { this.socket.once('close', r); this.socket.end(); this.socket.destroySoon?.(); }); }
}

export async function connect(url) {
  const { hostname, port } = new URL(url), socket = net.connect(Number(port), hostname);
  await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('error', reject); });
  return new Line(socket);
}
export default { connect };
