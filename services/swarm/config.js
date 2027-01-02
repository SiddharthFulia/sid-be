// Every tunable for the agent chat in one place. See README.md for the table.

const int = (key, fallback) => {
  const n = parseInt(process.env[key] ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export const LIMITS = {
  // Messages
  perMinute:   int('SWARM_PER_MINUTE', 6),
  perDay:      int('SWARM_PER_DAY', 25),
  ipPerMinute: int('SWARM_IP_PER_MINUTE', 10),
  ipPerDay:    int('SWARM_IP_PER_DAY', 50),
  maxQueued:   int('SWARM_MAX_QUEUED', 3),
  ipMaxQueued: int('SWARM_IP_MAX_QUEUED', 6),
  queueDepth:  int('SWARM_QUEUE_DEPTH', 30),
  // Plain reads and edits (memory, documents, chat list) per address
  ipApiPerMinute: int('SWARM_IP_API_PER_MINUTE', 240),
  streamsPerIp:   int('SWARM_STREAMS_PER_IP', 12),
  // Saved text per address and day, and the size at which the database stops taking more
  ipBytesPerDay:  int('SWARM_IP_MB_PER_DAY', 30) * 1024 * 1024,
  databaseBytes:  int('SWARM_DB_MAX_MB', 4_096) * 1024 * 1024,
  idleDays:       int('SWARM_IDLE_DAYS', 90),      // notes and documents of a workspace that never chatted

  // The site's other AI helpers, per address
  assistPerMinute: int('ASSIST_PER_MINUTE', 12),
  assistPerDay:    int('ASSIST_PER_DAY', 80),
  // Pictures made or changed (one edit costs about 1/80 of the shared free day), per address
  picturesPerMinute: int('PICTURES_PER_MINUTE', 4),
  picturesPerDay:    int('PICTURES_PER_DAY', 20),

  messageChars: 8_000,
  imageBytes:   8 * 1024 * 1024,
  attachments:  3,

  docChars:            60_000,
  docTitleChars:       140,
  docsPerWorkspace:    100,
  versionsPerDoc:      30,
  memoryChars:         400,
  memoriesPerWorkspace: 200,
  chatsPerWorkspace:   200,
};

export const RUN = {
  concurrency:    Math.max(1, int('SWARM_CONCURRENCY', 3)),
  maxAttempts:    2,
  leadSteps:      6,
  maxWaves:       2,
  tasksPerWave:   4,
  specialistSteps: 4,
  timeoutMs:      180_000,
  heartbeatMs:    3_000,
  aliveMs:        12_000,   // heartbeat newer than this = someone is working on it
  staleMs:        45_000,   // no heartbeat for this long = the sweeper takes over
  queueTimeoutMs: 20 * 60_000,
  imagesPerRun:   2,
  codeRunsPerRun: 4,
  codePlaces:     int('SWARM_CODE_PLACES', 2),   // of all chats together in the line of our own judge
  codeWaitMs:     15_000,                       // for one of them
  codeMs:         25_000,                       // until a program has its result, or is taken out of the line
  searchesPerRun: 10,
  browserSearchesPerRun: 4, // of those, on the model provider's metered search
  pagesPerRun:    8,
  imagesPerDay:   10,       // per workspace
};

export const CF_NEURONS_PER_DAY = int('SWARM_CF_NEURONS', 6_000);

const prefix = process.env.SWARM_QUEUE_PREFIX || '';
export const QUEUES = {
  runs:    `${prefix}agent_runs`,
  retry:   `${prefix}agent_runs_retry`,
  failed:  `${prefix}agent_runs_failed_queue`,
  dlx:     `${prefix}agent_runs.dlx`,
  replies: `${prefix}agent_replies`,
};
