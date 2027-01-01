// PM2 apps declaration. .cjs extension because package.json has
// "type": "module" and PM2 requires CommonJS for its config files.
//
// Deploy runs `pm2 startOrRestart ecosystem.config.cjs` — starts new
// entries, restarts existing ones. Processes NOT listed here (face-service)
// stay untouched.

// A process that falls is started again, always. PM2 would give one up for good that fell ten times in its first
// 100 seconds, so that limit is out of reach. What grows instead is the wait: 0.1 s at first, then half as much
// again each time, 15 s at most, and from the beginning once it has been up for 30 s.
const ALWAYS = { autorestart: true, exp_backoff_restart_delay: 100, max_restarts: 1_000_000 };

module.exports = {
  apps: [
    // Main API + cron scheduler + producer
    {
      name:              'sid-be',
      script:            'server.js',
      cwd:               '/home/ubuntu/sid-be',
      exec_mode:         'fork',
      instances:         1,
      ...ALWAYS,
      watch:             false,
      max_memory_restart: '1G',
      // services/care/stop.js lets work end for up to 10 s, then gives back the rest and is gone after 18 s at the latest.
      kill_timeout:      20000,
      // The signal is for the process itself. It ends its children in order: a training that hears it too would
      // be gone before it could be saved.
      treekill:          false,
      env: {
        NODE_ENV: 'production',
        // Large memory goes back to the system instead of staying with the process. Measured on ARM with five bodies
        // of 40 MB at once: 499 MB with the first two, 652 MB without. One alone brings little. For the API only:
        // helpers/mallocHere.js keeps them from what it starts.
        MALLOC_ARENA_MAX: '2',
        MALLOC_MMAP_THRESHOLD_: '262144',
        MALLOC_TRIM_THRESHOLD_: '262144',
      },
    },

    // Standalone RabbitMQ consumer. One PM2 process handles every BE-owned
    // queue — see consumers/index.js for how to register a new handler.
    // Isolated from the API so a hung handler can't slow HTTP requests.
    {
      name:              'sid-be-consumer',
      script:            'consumers/index.js',
      cwd:               '/home/ubuntu/sid-be',
      exec_mode:         'fork',
      instances:         1,
      ...ALWAYS,
      watch:             false,
      // Runs the agent chat (services/swarm): several model streams at once.
      max_memory_restart: '512M',
      // Time to finish answers, or to hand them back to the queue, on a deploy.
      kill_timeout:      15000,
      treekill:          false,
      env: {
        NODE_ENV: 'production',
      },
    },

    // Video editor worker: prepares uploads and renders exports with ffmpeg, at
    // low priority. Not part of the consumer above, so a long export can't slow
    // the agent chat. The limit is for Node only; services/editor/ffmpeg.js
    // watches the memory of ffmpeg itself.
    {
      name:              'sid-be-editor',
      script:            'workers/videoEditor.js',
      cwd:               '/home/ubuntu/sid-be',
      exec_mode:         'fork',
      instances:         1,
      ...ALWAYS,
      watch:             false,
      max_memory_restart: '600M',
      // Time to finish what has almost ended, to stop ffmpeg and hand the job back to the queue on a deploy.
      kill_timeout:      15000,
      treekill:          false,
      env: {
        NODE_ENV: 'production',
      },
    },

    // The judge: runs the programs that visitors write in /algorithms, each in
    // a closed room of its own, at the lowest priority (services/judge).
    {
      name:              'sid-be-judge',
      script:            'workers/judge.js',
      cwd:               '/home/ubuntu/sid-be',
      exec_mode:         'fork',
      instances:         1,
      autorestart:       true,
      watch:             false,
      max_memory_restart: '700M',
      // A press at work gets 8 s to finish on a deploy. Then it goes back into the line.
      kill_timeout:      12000,
      min_uptime:        '10s',
      max_restarts:      10,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
