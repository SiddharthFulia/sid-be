// PM2 apps declaration. .cjs extension because package.json has
// "type": "module" and PM2 requires CommonJS for its config files.
//
// Deploy runs `pm2 startOrRestart ecosystem.config.cjs` — starts new
// entries, restarts existing ones. Processes NOT listed here (face-service)
// stay untouched.

module.exports = {
  apps: [
    // Main API + cron scheduler + producer
    {
      name:              'sid-be',
      script:            'server.js',
      cwd:               '/home/ubuntu/sid-be',
      exec_mode:         'fork',
      instances:         1,
      autorestart:       true,
      watch:             false,
      max_memory_restart: '1G',
      // services/care/stop.js lets work end for up to 10 s, then gives back the rest and is gone after 18 s at the latest.
      kill_timeout:      20000,
      // The signal is for the process itself. It ends its children in order: a training that hears it too would
      // be gone before it could be saved.
      treekill:          false,
      env: {
        NODE_ENV: 'production',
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
      autorestart:       true,
      watch:             false,
      // Runs the agent chat (services/swarm): several model streams at once.
      max_memory_restart: '512M',
      // Time to finish answers, or to hand them back to the queue, on a deploy.
      kill_timeout:      15000,
      treekill:          false,
      min_uptime:        '10s',
      max_restarts:      10,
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
      autorestart:       true,
      watch:             false,
      max_memory_restart: '600M',
      // Time to finish what has almost ended, to stop ffmpeg and hand the job back to the queue on a deploy.
      kill_timeout:      15000,
      treekill:          false,
      min_uptime:        '10s',
      max_restarts:      10,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
