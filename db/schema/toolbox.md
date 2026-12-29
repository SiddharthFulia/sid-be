# Schema: tools

Source: `services/toolbox/schema.js`. Used by the Tools section: work a visitor
saves, and ffmpeg jobs. Files are in `data/toolbox/<jobId>/`: `source` until the
job is done, then `out.<ext>`.

Times are milliseconds. `ownerId` is a hash of the visitor's key, made with a
prefix of its own, so it can't be matched with the workspaces of the editor or
the agent chat. The key itself is stored nowhere. `ipHash` counts for limits only
and never opens anything.

| Table | One row per | Notes |
|---|---|---|
| `toolbox_work` | saved piece of work | `workId` is made by the browser, so it is unique only together with `ownerId`. `data` is JSON as the page gave it, up to 256 KB. The server never looks inside |
| `toolbox_jobs` | ffmpeg job | `status` uploading, queued, running, done, failed. `options` is JSON that `kinds.js` has checked. `bytes` is what the job has on disk: the announced size while it uploads, then the source, then the result. `aliveUntil` moves on while an upload brings data; when it has passed, the upload is dead and holds no room |
| `editor_jobs` | piece of work to do | the queue of the video editor, see `editor.md`. Tool jobs are in the lane `toolbox`, which starts one job at a time and only when no editor job waits or runs |

Counters per minute and day are in `swarm_rate`, with names that start with
`toolbox:`.

`crons/toolboxSweeper.js` removes jobs with their files 24 hours after they
ended, work 90 days after its last change, dead uploads, and folders without a
row.

Questions to the helper (`POST /api/toolbox/help`) are in no table. Only their
number is counted.

## Hot queries

| Query | Index |
|---|---|
| Work of a visitor, newest first | `idx_toolbox_work_owner` |
| Size of all saved work, clean-up | `idx_toolbox_work_updated` |
| Jobs of a visitor | `idx_toolbox_jobs_owner` |
| Active jobs, clean-up | `idx_toolbox_jobs_status` |
