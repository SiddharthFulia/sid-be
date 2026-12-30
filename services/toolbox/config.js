// Every limit of the Tools section's backend. GET /limits tells the page most of
// them. All can be changed with an environment variable.

import path from 'path';
import { int, MB } from '../editor/config.js';

export const LIMITS = {
  // Saved work, per key
  itemBytes:        int('TOOLBOX_ITEM_KB', 256) * 1024,
  items:            int('TOOLBOX_ITEMS', 200),
  workBytes:        int('TOOLBOX_WORK_MB', 10) * MB,
  workKeepDays:     int('TOOLBOX_WORK_KEEP_DAYS', 90),            // after the last change
  workTotalBytes:   int('TOOLBOX_WORK_TOTAL_MB', 512) * MB,       // everybody together, in the database
  ipWorkBytes:      int('TOOLBOX_IP_WORK_MB_PER_DAY', 30) * MB,   // new text per address and day
  titleChars:       120,

  // Files
  maxFileBytes:     int('TOOLBOX_MAX_FILE_MB', 200) * MB,
  maxResultBytes:   int('TOOLBOX_MAX_RESULT_MB', 250) * MB,       // 20 minutes of WAV
  maxOwnerBytes:    int('TOOLBOX_MAX_OWNER_MB', 500) * MB,        // per key and per address
  maxTotalBytes:    int('TOOLBOX_MAX_TOTAL_MB', 2048) * MB,       // all toolbox files; the disk limit is the editor's minFreeBytes
  ipUploadBytes:    int('TOOLBOX_IP_UPLOAD_MB_PER_DAY', 2048) * MB,
  resultHours:      int('TOOLBOX_RESULT_HOURS', 24),

  // Jobs, for the key and for the address each
  jobsPerDay:       int('TOOLBOX_JOBS_PER_DAY', 30),
  jobsAtOnce:       int('TOOLBOX_JOBS_AT_ONCE', 3),
  ipJobsAtOnce:     int('TOOLBOX_IP_JOBS_AT_ONCE', 4),
  jobQueue:         int('TOOLBOX_JOB_QUEUE', 20),                 // for the whole site
  maxSeconds:       int('TOOLBOX_MAX_MINUTES', 20) * 60,
  jobMs:            int('TOOLBOX_JOB_MAX_MIN', 30) * 60_000,
  gifSeconds:       30,
  workSeconds:      int('TOOLBOX_WORK_SECONDS', 900),            // a job that would take longer is refused (secondsFor in recipes.js)
  ipWorkSeconds:    int('TOOLBOX_IP_WORK_MINUTES_PER_DAY', 60) * 60,   // time an address may keep the worker busy, measured

  // Questions to the helper
  helpPerDay:       int('TOOLBOX_HELP_PER_DAY', 20),              // for the key and for the address each
  siteHelpPerDay:   int('TOOLBOX_HELP_SITE_PER_DAY', 200),
  helpMs:           11_000,                                       // the page waits 12 s

  // Requests per minute and address
  callsPerMinute:   int('TOOLBOX_IP_CALLS_PER_MINUTE', 300),
  savesPerMinute:   int('TOOLBOX_IP_SAVES_PER_MINUTE', 60),
  filesPerMinute:   int('TOOLBOX_IP_FILES_PER_MINUTE', 1200),
};

export const DATA_DIR = path.resolve(process.env.TOOLBOX_DATA_DIR || path.join(process.cwd(), 'data', 'toolbox'));
