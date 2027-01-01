// The settings of glibc in ecosystem.config.cjs are for the API alone. Its C library has read them before the first line of
// Node; what the API starts (the rooms, trainings, ffmpeg, copies of the database) would inherit them, and was never
// measured with them. So they go out of the environment, before anything is started: server.js imports this first.
for (const name of Object.keys(process.env)) if (name.startsWith('MALLOC_')) delete process.env[name];
