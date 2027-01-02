# Swarm — the agent chat behind `/ai/chat`

One **lead** agent answers a message. When the work is worth splitting, the lead
hands self-contained tasks to **specialists** that run at the same time, then
writes the final answer from what they return. Workspaces keep **memory** and
**documents** that agents and people edit together.

```
browser ── POST /api/swarm/messages ──► API (sid-be)
                                         │ rate limits, SQLite row
                                         ▼
                              queue: agent_runs  (replyTo, correlationId = runId)
                                         ▼
                              sid-be-consumer → executor → lead ⇄ specialists
                                         │ every event: SQLite + reply queue
                                         ▼
browser ◄── SSE /runs/:id/events ── API ◄── queue: agent_replies.<instance>
```

- One run per chat at a time. Later messages wait in order.
- A message only says that there is work. Whoever has a free place takes the run
  of the address with the fewest answers in the making, then the one that waits
  longest (`claimRun` in `runs.js`). So nobody gets a second place while
  somebody else waits for a first.
- Each claim gets a number (`attempt`) that only goes up. Signs of life, giving
  back and the answer count only with the number that stands in the row. A run
  has two attempts; what was given back (`given`) doesn't count as one.
- Failed deliveries go to `agent_runs_failed_queue`. When every model lane is
  cooling down the run goes to `agent_runs_retry` and comes back by itself.
- If the broker or the consumer is away, the API runs the job in-process.
- Events are stored with a sequence number, so a dropped stream resumes with
  nothing lost. The SSE handler also tails SQLite in case a reply is missed.

## Workspace key

Every request carries `X-Workspace-Key`: 32-64 characters of `[A-Za-z0-9_-]`,
made in the browser and kept in localStorage. The server stores only its
SHA-256. Whoever holds the key can use the workspace, which is how two people
share one. Share links must carry it in the URL **fragment** (`#join=`), never in
the path or query, so it never reaches a server log.

## REST (`/api/swarm`)

Responses use the site envelope `{ status, message, data }`; shapes below are
`data`. Errors are `{ status:false, message, code, retryAfterMs? }`. This API
never returns 401 for a visitor (a 401 opens the vault modal in the frontend).

| Method | Path | Body → data |
|---|---|---|
| GET | `/status` | → `{ limits:{ perMinute, perDay, remainingToday, resetsAt, maxQueued }, queue:{ waiting, running }, capacity:'full'\|'reduced'\|'exhausted', specialists:[{ id, name, blurb }] }` |
| POST | `/messages` | `{ chatId?, text, imageDataUrl?, docs?:[{ name, text }] }` → **202** `{ chat, message, run }`. No `chatId` = new chat |
| GET | `/chats` | → `{ items:[{ chatId, title, pinned, createdAt, updatedAt, snippet, activeRunId }] }` |
| GET | `/chats/:chatId` | → `{ chat, messages:[Message], runs:[Run] }` (runs that are queued or running, oldest first) |
| PATCH | `/chats/:chatId` | `{ title?, pinned? }` → chat |
| DELETE | `/chats/:chatId` | → `{ deleted:true }` |
| GET | `/runs/:runId/events?after=<seq>` | SSE, see below |
| GET | `/runs/:runId/trace` | → `{ run, events:[Event] }` for a finished run |
| POST | `/runs/:runId/stop` | → `{ run }` |
| GET / POST | `/memory` | → `{ items:[Memory] }` / `{ text, pinned? }` → Memory |
| PATCH / DELETE | `/memory/:memoryId` | `{ text?, pinned? }` → Memory / `{ deleted:true }` |
| GET / POST | `/documents` | `?q=` search → `{ items:[DocSummary] }` / `{ title, content }` → Doc |
| GET / PUT / DELETE | `/documents/:docId` | → Doc / `{ title?, content?, baseVersion }` → Doc / `{ deleted:true }` |
| GET | `/documents/:docId/versions` | → `{ items:[{ version, title, editedBy, at, chars }] }` |
| POST | `/documents/:docId/restore` | `{ version }` → Doc |

```
Message    { messageId, role:'user'|'assistant', content, imageUrl, docName, runId, elapsedMs, createdAt,
             team?:[event] }   only from GET /chats/:chatId, on answers made by specialists: the run's
                               wave and agent events without goals, tools and outputs
Run        { runId, chatId, status:'queued'|'running'|'done'|'failed'|'stopped', position, partial, error,
             userMessageId, createdAt, startedAt, finishedAt, usage:{ calls, tokens, agents, ms } | null }
Memory     { memoryId, text, source:'agent'|'person', pinned, createdAt, updatedAt }
DocSummary { docId, title, version, chars, createdBy, updatedBy:'agent'|'person', updatedAt, snippet }
Doc        DocSummary + { content }
```

Error codes: `WORKSPACE_KEY` 400 · `VALIDATION` 400 · `NOT_FOUND` 404 ·
`STALE_VERSION` 409 (`data` is the current Doc) · `TOO_LARGE` 413 ·
`RATE_MINUTE` / `RATE_DAY` / `QUEUE_LIMIT` 429 (with `retryAfterMs` and a
`Retry-After` header) · `UPLOAD_FAILED` 502 · `QUEUE_FULL` / `STORAGE_FULL` 503. A failed run
carries `CAPACITY`, `TIMEOUT`, `INTERRUPTED`, `QUEUE_TIMEOUT` or `FAILED`.
Times in chats and messages are ISO strings; everywhere else, milliseconds.

## Event stream

`text/event-stream`. Read it with `fetch` + a stream reader, because
`EventSource` cannot send the workspace header. Each frame is
`event: <type>` + `data: { seq, type, at, ...fields }`. `seq` rises by one per
stored event. `delta` and `snapshot` are live only and have no `seq`. Comment
lines (`: hb`) are heartbeats. The stream ends after a terminal event. Reconnect
with `?after=<last seq>`.

| type | fields | meaning |
|---|---|---|
| `run.queued` | `position` | waiting; position 1 = next |
| `run.started` | `attempt` | picked up. `attempt > 1` means it restarted: clear agents and text |
| `run.waiting` | `retryInMs`, `reason` | models are busy, it will continue by itself |
| `wave.started` | `wave`, `tasks:[{ id, specialist, name, title, goal }]` | the lead split the work |
| `agent.started` | `id` | a specialist began |
| `agent.tool` | `id`, `callId`, `tool`, `label`, `state:'running'\|'done'\|'failed'`, `detail?`, `links?:[{ title, url }]` | tool use. `id:'lead'` = the lead itself |
| `agent.done` | `id`, `ok`, `output`, `ms`, `model` | specialist finished |
| `memory.saved` | `memory` | agent remembered something |
| `document.saved` | `docId`, `title`, `version`, `action:'created'\|'updated'` | agent wrote a document |
| `image.created` | `url`, `prompt` | |
| `snapshot` | `text` | full answer text so far, sent on connect |
| `delta` | `offset`, `text` | answer text: `answer = answer.slice(0, offset) + text`. Ignore it when `offset > answer.length` |
| `run.done` | `message:Message`, `usage` | terminal |
| `run.failed` | `message` (string), `code` | terminal |
| `run.stopped` | `message:Message \| null` | terminal, keeps the partial answer |

Messages come back in reading order: each answer directly after the message it
answers, even when more were sent meanwhile.

Specialist ids: `researcher`, `coder`, `analyst`, `writer`, `critic`, `artist`.

## Answers are checked in code

Small models that come back from a thin search fill the gaps with plausible
numbers and invented links, whatever the prompt says. `evidence.js` keeps the
full text of everything a run read and checks against it, once in each
specialist's report and again before the answer is saved:

- a figure, date or version found in no source becomes `(unconfirmed)`; rounding
  and simple arithmetic on confirmed figures are allowed
- a link that came from no source is removed, and its label stays. This also
  covers answers without research and everything agents save, because a link is
  the way a hostile page would get private notes out. Links to well-known
  reference sites are allowed; pictures are turned into links
- a page that came up but was never opened is marked `(not opened)`
- if every search failed, the answer opens by saying so
- if an answer names no source, the pages that were read are added below it

Figures in answers that did no research are left alone. The live text can therefore differ
slightly from the saved message in `run.done`, which is the one to keep.

## Safety

- `open_page` only opens addresses the person gave, or that a search or an
  opened page returned, so a hostile page can't make an agent send notes out in
  a URL. Searches refuse addresses for the same reason. `safeFetch.js` checks
  the IP address at connection time.
- Code runs on our own judge (`services/judge`), in its closed room and in the same line as the programs of visitors. It counts for
  whoever wrote the message, and all chats together have at most two places there (`SWARM_CODE_PLACES`). While the judge isn't set up, and for Bash,
  it runs in a public sandbox (Piston) through `services/codeRun`, whose limits for the whole site count for the lessons and the chats together.
- Text from pages, documents and tools is marked as information, not
  instructions. Agents have no tool that can touch the server or other people's
  workspaces.
- The address of a visitor is stored only as a keyed hash, for the limits.

## Files

| File | |
|---|---|
| `queue.js` / `../../consumers/agentRuns.js` | publish, reply queue, sweeper / consume |
| `executor.js` | one run from claim to finish: heartbeat, stop, streaming, retry |
| `orchestrator.js` | the lead's loop, waves, specialists |
| `specialists.js`, `tools/` | prompts and roster, tool registry |
| `llm.js` | model lanes, limits, streaming, web search |
| `evidence.js`, `safeFetch.js` | answer checks, page fetching |
| `runs.js`, `memory.js`, `documents.js`, `schema.js` | SQLite |
| `workspace.js`, `rateLimit.js`, `config.js` | who is asking, how much, all the numbers |

`npm run test:swarm` runs the real API and consumer against an in-memory broker
and scripted models (Node 22, about half a minute, no keys needed).

## Limits (env)

| Variable | Default | |
|---|---|---|
| `SWARM_PER_MINUTE` / `SWARM_PER_DAY` | 6 / 25 | messages per workspace |
| `SWARM_IP_PER_MINUTE` / `SWARM_IP_PER_DAY` | 10 / 50 | messages per address, so new keys don't reset the limit |
| `SWARM_MAX_QUEUED` | 3 | unfinished messages per workspace |
| `SWARM_QUEUE_DEPTH` | 30 | unfinished messages overall |
| `SWARM_CONCURRENCY` | 3 | runs at once in the consumer |
| `SWARM_IP_API_PER_MINUTE` | 240 | all other calls per address |
| `SWARM_STREAMS_PER_IP` | 12 | open event streams per address |
| `SWARM_IP_MAX_QUEUED` | 6 | unfinished messages per address |
| `SWARM_IP_MB_PER_DAY` | 30 | text saved per address and day |
| `SWARM_DB_MAX_MB` | 4096 | database size at which new text is refused |
| `SWARM_IDLE_DAYS` | 90 | notes and documents of a workspace that never had a chat are deleted after this long without a change |
| `ASSIST_PER_MINUTE` / `ASSIST_PER_DAY` | 12 / 80 | per address, for the site's other AI helpers (`middlewares/limitAssist.js`), which share the same model allowance |
| `SWARM_CF_NEURONS` | 6000 | Cloudflare neurons per UTC day, leaving the rest of the free allowance to image generation and recordings |
| `SWARM_QUEUE_PREFIX` | – | prefix for every queue name, for running a second copy on one broker |

Model limits come from the provider's own response headers, not from constants.
