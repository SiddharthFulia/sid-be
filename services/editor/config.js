// Every limit and path of the video editor. All of them can be changed with an
// environment variable; the defaults are what the page tells people.

import path from 'path';

export const int = (key, fallback) => {
  const n = parseInt(process.env[key] ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};
export const MB = 1024 * 1024;

export const LIMITS = {
  chunkBytes:        Math.max(64 * 1024, int('EDITOR_CHUNK_KB', 4096) * 1024),
  maxFileBytes:      int('EDITOR_MAX_FILE_MB', 1024) * MB,
  maxWorkspaceBytes: int('EDITOR_MAX_WORKSPACE_MB', 3072) * MB,
  maxTotalBytes:     int('EDITOR_MAX_TOTAL_MB', 20_480) * MB,     // all editor files together
  maxUploadTotalBytes: Math.min(int('EDITOR_MAX_TOTAL_MB', 20_480), int('EDITOR_UPLOADS_TOTAL_MB', 8192)) * MB, // above this no new uploads; projects, drawings and exports go on
  minFreeBytes:      int('EDITOR_MIN_FREE_MB', 3072) * MB,        // uploads stop below this
  maxProjects:       int('EDITOR_MAX_PROJECTS', 30),
  maxOutputSec:      int('EDITOR_MAX_OUTPUT_SEC', 600),
  maxMediaSec:       int('EDITOR_MAX_MEDIA_MIN', 30) * 60,
  keepDays:          int('EDITOR_KEEP_DAYS', 30),                 // projects and files nobody touched
  renderKeepDays:    int('EDITOR_RENDER_KEEP_DAYS', 7),
  uploadHours:       int('EDITOR_UPLOAD_HOURS', 24),              // unfinished uploads

  // Per day, for the workspace and for the address each
  rendersPerDay:     int('EDITOR_RENDERS_PER_DAY', 30),
  uploadsPerDay:     int('EDITOR_UPLOADS_PER_DAY', 100),
  ipUploadBytes:     int('EDITOR_IP_UPLOAD_MB_PER_DAY', 6144) * MB,
  cleansPerDay:      int('EDITOR_CLEANS_PER_DAY', 30),
  projectsPerDay:    int('EDITOR_PROJECTS_PER_DAY', 60),

  // At once
  uploadsAtOnce:     int('EDITOR_UPLOADS_AT_ONCE', 10),           // unfinished uploads per workspace
  ipUploadsAtOnce:   int('EDITOR_IP_UPLOADS_AT_ONCE', 20),
  rendersAtOnce:     int('EDITOR_RENDERS_AT_ONCE', 2),            // waiting or running, per workspace
  ipRendersAtOnce:   int('EDITOR_IP_RENDERS_AT_ONCE', 3),
  renderQueue:       int('EDITOR_RENDER_QUEUE', 20),              // for the whole site

  // Requests per minute and address
  callsPerMinute:    int('EDITOR_IP_CALLS_PER_MINUTE', 600),
  chunksPerMinute:   int('EDITOR_IP_CHUNKS_PER_MINUTE', 1200),
  filesPerMinute:    int('EDITOR_IP_FILES_PER_MINUTE', 3000),

  filesPerWorkspace: 300,
  overlayBytes:      4 * MB,
  overlaySide:       4096,
  overlaysPerProject: 1500,
  nameChars:         200,
  titleChars:        120,

  // What a file may be
  videoSide:         4096,
  videoPixels:       3840 * 2400,
  videoFps:          240,
  videoWork:         5e11,                                        // pixels in the whole video: an hour of 1080p60
  imageSide:         16_384,
  imagePixels:       64e6,
};

export const RUN = {
  threads:       Math.max(1, int('EDITOR_THREADS', 2)),
  nice:          Math.min(19, int('EDITOR_NICE', 15)),
  memoryBytes:   int('EDITOR_FFMPEG_MB', 2500) * MB,              // one ffmpeg process
  processMs:     int('EDITOR_PROCESS_MAX_MIN', 90) * 60_000,      // getting one upload ready
  renderMs:      int('EDITOR_RENDER_MAX_MIN', 150) * 60_000,      // one export, all attempts together
  stallMs:       120_000,                                         // ffmpeg says nothing for this long
  leaseMs:       30_000,
  beatMs:        3_000,
  pollMs:        int('EDITOR_POLL_MS', 1000),
  attempts:      3,
};

export const DATA_DIR = path.resolve(process.env.EDITOR_DATA_DIR || path.join(process.cwd(), 'data', 'editor'));
export const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
export const FFPROBE = process.env.FFPROBE_PATH || 'ffprobe';
