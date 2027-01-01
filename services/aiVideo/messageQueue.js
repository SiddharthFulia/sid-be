// RabbitMQ (CloudAMQP/LavinMQ) publisher for video generation jobs.
//
// Design notes:
//  • RabbitMQ delivers the *trigger*; the job rows in SQLite are the single
//    source of truth for job state. Publishing failures degrade gracefully —
//    the video worker keeps polling /api/gpu-worker/next-job over HTTP.
//  • Video has two work queues: fast (5090 Optimized) and quality (5090 Beast).
//    The other lanes have one each. Every lane dead-letters to an exchange and
//    a failed queue; both video queues share `video.dlx` → `video_failed_queue`.
//  • Lazy connection: we connect on first publish, not on BE boot. Boots
//    survive even when the broker is down; the cost shifts to first publish.
//  • One connection per process; one channel per connection. No pooling —
//    publish rate is way under amqplib's single-channel ceiling.

import amqplib from 'amqplib';
import logger from '../../helpers/logger.js';
import { forget, order, sendAgain, sendWith } from '../queues/send.js';

const RABBITMQ_URL = process.env.RABBITMQ_URL || '';
const QUEUE_FAST = 'video_fast_queue';
const QUEUE_QUALITY = 'video_quality_queue';
const QUEUE_FAILED = 'video_failed_queue';
const QUEUE_IMAGE = 'image_enhance_queue';
const QUEUE_IMAGE_FAILED = 'image_failed_queue';
const QUEUE_LIPSYNC = 'lipsync_queue';
const QUEUE_AUDIO   = 'audio_queue';
const QUEUE_MESH    = 'mesh_queue';
const QUEUE_DEEPFAKE = 'deepfake_queue';
const QUEUE_YT      = 'yt_queue';
const QUEUE_ROOM    = 'room_queue';
const QUEUE_ML      = 'ml_queue';
const EXCHANGE_DLX = 'video.dlx';
const EXCHANGE_IMAGE_DLX = 'image.dlx';
const EXCHANGE_LIPSYNC_DLX = 'lipsync.dlx';
const EXCHANGE_AUDIO_DLX   = 'audio.dlx';
const EXCHANGE_MESH_DLX = 'mesh.dlx';
const EXCHANGE_DEEPFAKE_DLX = 'deepfake.dlx';
const EXCHANGE_YT_DLX       = 'yt.dlx';
const EXCHANGE_ROOM_DLX     = 'room.dlx';
const EXCHANGE_ML_DLX       = 'ml.dlx';

let connection = null;
let channel = null;
let connecting = null;   // promise-of-current-connect, prevents thundering-herd
let shuttingDown = false;   // set true on SIGTERM/SIGINT so reconnects don't fight a clean exit

// Auto-reconnect state. When the connection drops (heartbeat timeout, broker
// restart, network partition), `scheduleReconnect()` retries with exponential
// backoff: 1s → 2s → 4s → 8s → … capped at 30s. The counter resets to 0 on
// every successful connect so transient blips don't permanently slow us down.
let reconnectTimer = null;
let reconnectAttempt = 0;
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 30000;

// Per-publish retry budget. amqplib's `sendToQueue` is sync once the channel
// is open, so retries here cover network blips at the channel level + the
// "channel was just closed" race when CloudAMQP recycles connections.
const PUBLISH_MAX_ATTEMPTS = 3;
const PUBLISH_RETRY_BASE_MS = 200;

function isConfigured() {
  return !!RABBITMQ_URL;
}

function scheduleReconnect() {
  if (!isConfigured() || shuttingDown) return;
  if (reconnectTimer) return;   // one timer at a time
  const delay = Math.min(
    RECONNECT_BASE_MS * Math.pow(2, reconnectAttempt),
    RECONNECT_MAX_MS,
  );
  reconnectAttempt += 1;
  logger.warn(`RabbitMQ disconnected — reconnect attempt ${reconnectAttempt} in ${delay}ms`);
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    const ch = await ensureChannel();
    if (ch) {
      logger.info(`RabbitMQ reconnected on attempt ${reconnectAttempt}`);
      reconnectAttempt = 0;
    } else {
      scheduleReconnect();   // try again with bigger delay
    }
  }, delay);
}

async function ensureChannel() {
  if (!isConfigured()) return null;
  // Before the queues are there nobody gets the channel: what is sent to a queue that isn't there is confirmed and lost.
  if (connecting) return connecting;
  if (channel) return channel;

  connecting = (async () => {
    let line = null;
    try {
      line = await amqplib.connect(RABBITMQ_URL, { heartbeat: 30, timeout: 15_000 });      // a broker that takes the call and says nothing
      connection = line;
      connection.on('error', (err) => logger.error('RabbitMQ connection error', err.message));
      connection.on('close', () => {
        // Heartbeat timeout, broker restart, or remote close. Clear our
        // cached refs and schedule a reconnect with backoff. Skipped if
        // we're already shutting down (graceful exit cleanup runs once).
        if (connection !== line) return;              // one that was given up below
        connection = null;
        channel = null;
        if (!shuttingDown) {
          logger.warn('RabbitMQ connection closed unexpectedly');
          scheduleReconnect();
        }
      });

      const made = await line.createConfirmChannel();         // the broker says when it has a message
      channel = made;
      channel.on('error', (err) => logger.error('RabbitMQ channel error', err.message));
      // A broker-side channel error closes only the channel. Drop the whole
      // connection then, so the reconnect path above hands out a working one.
      channel.on('close', () => {
        if (channel === made) channel = null;
        if (!shuttingDown) line.close().catch(() => {});
      });
      // assertExchange / assertQueue are idempotent: they create on first use,
      // verify on subsequent calls. Safe to run on every BE boot.

      // Video DLX
      await channel.assertExchange(EXCHANGE_DLX, 'fanout', { durable: true });
      await channel.assertQueue(QUEUE_FAILED, { durable: true });
      await channel.bindQueue(QUEUE_FAILED, EXCHANGE_DLX, '');
      // Image DLX (separate so the FE Failures tab can show image vs video distinctly)
      await channel.assertExchange(EXCHANGE_IMAGE_DLX, 'fanout', { durable: true });
      await channel.assertQueue(QUEUE_IMAGE_FAILED, { durable: true });
      await channel.bindQueue(QUEUE_IMAGE_FAILED, EXCHANGE_IMAGE_DLX, '');

      // Video work queues
      await channel.assertQueue(QUEUE_FAST,    { durable: true, deadLetterExchange: EXCHANGE_DLX });
      await channel.assertQueue(QUEUE_QUALITY, { durable: true, deadLetterExchange: EXCHANGE_DLX });
      // Image work queue (single queue, type/engine fields on the message dispatch)
      await channel.assertQueue(QUEUE_IMAGE,   { durable: true, deadLetterExchange: EXCHANGE_IMAGE_DLX });

      // Lip Sync DLX + queue (Tier 3, added 2026-05)
      await channel.assertExchange(EXCHANGE_LIPSYNC_DLX, 'fanout', { durable: true });
      await channel.assertQueue('lipsync_failed_queue', { durable: true });
      await channel.bindQueue('lipsync_failed_queue', EXCHANGE_LIPSYNC_DLX, '');
      await channel.assertQueue(QUEUE_LIPSYNC, { durable: true, deadLetterExchange: EXCHANGE_LIPSYNC_DLX });

      // Audio DLX + queue (Tier 3, added 2026-05)
      await channel.assertExchange(EXCHANGE_AUDIO_DLX, 'fanout', { durable: true });
      await channel.assertQueue('audio_failed_queue', { durable: true });
      await channel.bindQueue('audio_failed_queue', EXCHANGE_AUDIO_DLX, '');
      await channel.assertQueue(QUEUE_AUDIO, { durable: true, deadLetterExchange: EXCHANGE_AUDIO_DLX });

      // Mesh DLX + queue (text→3D on 5090, added 2026-05-21)
      await channel.assertExchange(EXCHANGE_MESH_DLX, 'fanout', { durable: true });
      await channel.assertQueue('mesh_failed_queue', { durable: true });
      await channel.bindQueue('mesh_failed_queue', EXCHANGE_MESH_DLX, '');
      await channel.assertQueue(QUEUE_MESH, { durable: true, deadLetterExchange: EXCHANGE_MESH_DLX });

      // Deepfake DLX + queue (face-swap + voice-clone-of-anyone, Vault-gated).
      await channel.assertExchange(EXCHANGE_DEEPFAKE_DLX, 'fanout', { durable: true });
      await channel.assertQueue('deepfake_failed_queue', { durable: true });
      await channel.bindQueue('deepfake_failed_queue', EXCHANGE_DEEPFAKE_DLX, '');
      await channel.assertQueue(QUEUE_DEEPFAKE, { durable: true, deadLetterExchange: EXCHANGE_DEEPFAKE_DLX });

      // YouTube downloader DLX + queue (5090 worker lane — residential IP
      // bypasses YouTube's datacenter-IP anti-bot. Online lane is Cobalt,
      // doesn't touch RabbitMQ at all.)
      await channel.assertExchange(EXCHANGE_YT_DLX, 'fanout', { durable: true });
      await channel.assertQueue('yt_failed_queue', { durable: true });
      await channel.bindQueue('yt_failed_queue', EXCHANGE_YT_DLX, '');
      await channel.assertQueue(QUEUE_YT, { durable: true, deadLetterExchange: EXCHANGE_YT_DLX });

      // Room Designer render lane (V2.1, added 2026-05-29).
      await channel.assertExchange(EXCHANGE_ROOM_DLX, 'fanout', { durable: true });
      await channel.assertQueue('room_failed_queue', { durable: true });
      await channel.bindQueue('room_failed_queue', EXCHANGE_ROOM_DLX, '');
      await channel.assertQueue(QUEUE_ROOM, { durable: true, deadLetterExchange: EXCHANGE_ROOM_DLX });

      // Training on the graphics card (services/ml). Only ever holds the one run whose turn it is.
      await channel.assertExchange(EXCHANGE_ML_DLX, 'fanout', { durable: true });
      await channel.assertQueue('ml_failed_queue', { durable: true });
      await channel.bindQueue('ml_failed_queue', EXCHANGE_ML_DLX, '');
      await channel.assertQueue(QUEUE_ML, { durable: true, deadLetterExchange: EXCHANGE_ML_DLX });

      // Videos that are watched (services/sentinel). Another program takes them, and declares it like this.
      await channel.assertQueue('live.process', { durable: true });

      // The check of the night, for our own consumer (consumers/keepAlive.js).
      await channel.assertExchange('keep_alive.dlx', 'fanout', { durable: true });
      await channel.assertQueue('keep_alive_failed_queue', { durable: true });
      await channel.bindQueue('keep_alive_failed_queue', 'keep_alive.dlx', '');
      await channel.assertQueue('keep_alive', { durable: true, deadLetterExchange: 'keep_alive.dlx' });

      logger.info('RabbitMQ ready — video/image/lipsync/audio/mesh/deepfake/yt/room/ml queues connected');
      setImmediate(sendAgain);                                 // what could not be sent while it was away
      return channel;
    } catch (err) {
      logger.error('RabbitMQ connect failed (workers will fall back to HTTP polling)', err.message);
      connection = null;
      channel = null;
      line?.close().catch(() => {});                          // or each try leaves an open one behind, and the broker allows only so many
      scheduleReconnect();
      return null;
    } finally {
      connecting = null;
    }
  })();
  return connecting;
}

/**
 * Return the currently-open channel (or null if the broker isn't wired up).
 * Callers that want to assert their own queues + publish/consume without
 * needing to duplicate the connection state machine live here.
 *
 * The returned channel is the single per-process channel — do NOT close it
 * from the caller side; disconnect() owns lifecycle.
 */
export async function getChannel() {
  return ensureChannel();
}

/**
 * Close channel + connection cleanly, so PM2 restarts don't leak connections
 * (CloudAMQP free tier caps at 40 — leaks would lock us out within a day).
 * Called by server.js from the SIGTERM/SIGINT handler. Idempotent.
 */
export async function disconnect() {
  if (shuttingDown) return;
  shuttingDown = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  try {
    if (channel) {
      await channel.close();
      channel = null;
    }
  } catch (err) {
    logger.warn(`RabbitMQ channel close error (ignoring): ${err.message}`);
  }
  try {
    if (connection) {
      await connection.close();
      connection = null;
    }
  } catch (err) {
    logger.warn(`RabbitMQ connection close error (ignoring): ${err.message}`);
  }
  logger.info('RabbitMQ disconnected cleanly');
}

// Shutdown handlers live in server.js now — HTTP server needs to close
// FIRST (stop accepting new requests) before we tear down the RMQ channel
// (so in-flight publishes still land). server.js calls disconnect() in the
// right order; that also stops the reconnect loop.

// ── Eager connect on module load ──────────────────────────────────────
// `ensureChannel()` is normally lazy — first publish opens the connection.
// We kick it off at boot so the user sees a clear "RabbitMQ ready" log line
// alongside "Server running on port 4001" instead of waiting for the first
// job. Fire-and-forget; failures already log + the BE keeps running because
// the worker's HTTP polling path still works without the broker.
if (isConfigured()) {
  ensureChannel()
    // ensureChannel() logs success and failure itself, so the promise is
    // just swallowed here.
    .then(() => {})
    .catch(() => {});
} else {
  logger.info('RabbitMQ disabled (RABBITMQ_URL not set) — workers will use HTTP polling');
}

// Map a worker role / FE provider to the queue it belongs in.
function queueFor({ provider, role }) {
  if (provider === 'optimized') return QUEUE_FAST;
  if (provider === 'local' || role === 'local') return QUEUE_QUALITY;
  return null;   // 'worker' (Lightning) keeps its existing HTTP-poll path
}

/**
 * Sends one message. Tries up to 3 times, with a new channel when the old one just died.
 * True when it is on its way, and then done(err) says later whether the broker has it (err is null).
 */
async function send(queue, message, done = () => {}) {
  if (!isConfigured()) return false;
  const body = Buffer.from(JSON.stringify({ enqueuedAt: Date.now(), ...message }));
  let wrong = 'broker unavailable';
  for (let attempt = 1; attempt <= PUBLISH_MAX_ATTEMPTS; attempt++) {
    const ch = await ensureChannel();
    if (!ch) break;                                  // it connects again by itself in the background
    try {
      // false only says that there is a lot on the line. The message is on its way all the same.
      ch.sendToQueue(queue, body, { persistent: true, contentType: 'application/json' }, done);
      return true;
    } catch (err) { wrong = err.message; channel = null; }
    if (attempt < PUBLISH_MAX_ATTEMPTS) await new Promise(r => setTimeout(r, PUBLISH_RETRY_BASE_MS * Math.pow(2, attempt - 1)));
  }
  logger.error(`RabbitMQ: nothing could be sent to ${queue}: ${wrong}`);
  return false;
}
const asks = (fn) => async (queue) => { const ch = await ensureChannel(); return ch ? (await fn(ch, queue)).messageCount : null; };
sendWith(send, asks((ch, queue) => ch.checkQueue(queue)), asks((ch, queue) => ch.purgeQueue(queue)));

// What only comes to the PC this way (services/queues). Resolves to true when it was sent. When not, it is sent later.
// Without a broker in the settings there is no PC that listens.
const toPc = (lane, id, message) => (isConfigured() ? order(lane, id, message) : Promise.resolve(false));

export const publishImageJob = ({ imageId, type, engine, presetId }) => toPc('image', imageId, { imageId, type, engine, presetId });
/** The worker pulls the full row of each of these over HTTP. */
export const publishLipsyncJob = ({ jobId, model }) => toPc('lipsync', jobId, { jobId, model });
export const publishAudioJob = ({ jobId, kind, model }) => toPc('audio', jobId, { jobId, kind, model });
export const publishMeshJob = ({ jobId, model }) => toPc('mesh', jobId, { jobId, model });
/** A video that is watched for people (services/sentinel). */
export const publishLiveJob = (payload) => toPc('live', payload.sessionId, payload);
/** Vault-gated lane; only the password-holder reaches this code path. */
export const publishDeepfakeJob = ({ jobId, kind, model }) => toPc('deepfake', jobId, { jobId, kind, model });
export const publishRoomJob = ({ jobId, kind = 'room-render' }) => toPc('room', jobId, { jobId, kind });
/** Here the visitor is told at once when it can't be sent, so it isn't sent later. */
export async function publishYtJob({ jobId }) {
  const sent = await toPc('download', jobId, { jobId });
  if (!sent) forget('download', jobId);
  return sent;
}

/** A check of the queue (services/keepAlive). `later`: also when the broker is away now. */
export async function publishCheck(body, { later }) {
  const sent = await toPc('keepalive', body.requestId, body);
  if (!sent && !later) forget('keepalive', body.requestId);
  return sent;
}

/**
 * Tells the PC that it is the turn of a training run. It fetches the run over HTTP, and asks
 * there by itself when no message comes, so a message that gets lost costs seconds.
 */
export const publishMlJob = ({ runId }) => send(QUEUE_ML, { runId });
/** The same for videos: a message that gets lost costs the time until the PC asks over HTTP. */
export async function publishJob({ provider, role, jobId, videoId }) {
  const target = queueFor({ provider, role });
  return target ? toPc('video', videoId || jobId, { jobId: jobId || videoId, videoId: videoId || jobId, provider, role }) : false;
}
