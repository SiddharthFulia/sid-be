// Curated per-table context for the Groq Q&A path. Used when the user
// has a table selected in the explorer — we send ONLY that table's
// schema + the entry below, instead of dumping every table.
// Tables not listed here fall back to schema-only (still works, just less
// semantic context for the model).
//
// Keep each entry MINIMAL — purpose: one short line, notes: only enums /
// join hints / JSON shapes the model can't infer from column names. The
// goal is token-cheap, not exhaustive prose.

// Which browser a row belongs to is nobody's business: the explorer, its queries
// and the prompts for the model leave these columns out.
export const HIDDEN_COLUMNS = ['ownerHash', 'whiteOwnerHash', 'blackOwnerHash'];

export const TABLE_CONTEXT = {
  chess_games: {
    purpose: 'Saved chess games library. An online game is there once for each player.',
    notes: [
      'variant ∈ {standard, chess960, koth, threeCheck, atomic, antichess, horde, crazyhouse, racingKings, offline}',
      'result ∈ {"1-0","0-1","1/2-1/2","*"}; mode is "play"/"analyze"/"human-vs-human"',
      'movesUci = space-separated UCI; startFen = null for std default',
    ],
  },
  chess_matches: {
    purpose: 'Live online chess matches (link-shared).',
    notes: [
      'status ∈ {active, completed, abandoned}; sideToMove ∈ {w,b}',
      'whiteMs/blackMs are Fischer clocks (ms); takebackRequest is JSON or null',
    ],
  },
  chess_puzzles: {
    purpose: 'Lichess tactical puzzles (~100k).',
    notes: [
      'rating ≈ Glicko 600-3000; themes = space-separated tags; moves = UCI solution',
    ],
  },
  chess_puzzle_users: {
    purpose: 'Puzzle-trainer profiles (anyone can create). Only the browser that made one changes its rating.',
    notes: ['rating starts at 1000; solved_count is cumulative'],
  },
  chess_puzzle_attempts: {
    purpose: 'Per-attempt log for the puzzle trainer.',
    notes: [
      'success ∈ {0,1}; attempts_used ∈ {1,2,3}',
      'JOIN chess_puzzle_users on user_id, chess_puzzles on puzzle_id',
    ],
  },
  videos: {
    purpose: 'Finished AI videos.',
    notes: ['provider ∈ {zsky, worker, optimized, local}'],
  },
  jobs: {
    purpose: 'AI video jobs that wait, run or failed. A finished one moves to videos.',
    notes: [
      'status ∈ {queued, processing, completed, failed}',
      'provider = who renders, originalProvider = what the visitor picked',
    ],
  },
  mesh_jobs: {
    purpose: '3D mesh generation jobs.',
    notes: [
      'model ∈ {shap-e, triposr, trellis, trellis-v2, hunyuan3d}',
      'status ∈ {queued, processing, completed, failed}',
    ],
  },
  enhanced_images: {
    purpose: 'Image enhancement / FLUX jobs.',
    notes: ['type ∈ {fast,slow}; engine ∈ {cloud,5090}'],
  },
  chat_conversations: {
    purpose: 'AI chat threads.',
    notes: ['archived ∈ {0,1}; pinned ∈ {0,1}; provider is "swarm" for the agent chat, older rows keep their old lane'],
  },
  swarm_runs: {
    purpose: 'One row per question sent to the agent chat.',
    notes: [
      'status ∈ {queued, running, done, failed, stopped}; times are epoch ms',
      'usage is JSON { calls, tokens, agents, ms }; JOIN chat_conversations on chatId',
    ],
  },
  swarm_events: {
    purpose: 'Every step of an agent chat run, in order.',
    notes: ['JOIN swarm_runs on runId; data is JSON'],
  },
  swarm_memories: {
    purpose: 'What the agent chat remembers per workspace.',
    notes: ['source ∈ {agent, person}; pinned ∈ {0,1}'],
  },
  swarm_documents: {
    purpose: 'Documents written in the agent chat (latest version).',
    notes: ['older versions are in swarm_document_versions, JOIN on docId'],
  },
  swarm_lane_usage: {
    purpose: 'Free-tier use per day and AI model lane.',
    notes: ['remaining = requests left today, null if unknown'],
  },
  combined_videos: {
    purpose: 'ffmpeg multi-video concat jobs.',
    notes: ['sources is JSON array'],
  },
  cinema_projects: {
    purpose: 'Cinema multi-shot projects.',
    notes: ['shotPrompts is JSON array'],
  },
  cinema_renders: {
    purpose: 'Cinema render attempts (resumable per-render state).',
    notes: ['shotJobIds is a JSON array of videoIds, see jobs and videos'],
  },
  games_players: { purpose: 'Endless-runner players.' },
  games_scores: {
    purpose: 'Endless-runner leaderboard.',
    notes: ['difficulty ∈ {easy,medium,hard,classic}; JOIN games_players on playerName'],
  },
  play_characters: {
    purpose: 'Characters that visitors of /play saved: up to eight per browser.',
    notes: ['keyHash is a hash of a random key, no person; look is JSON'],
  },
  play_matches: {
    purpose: 'Finished matches of the multiplayer rooms (/play).',
    notes: [
      'createdAt = when it ended; winner = the seat with place 1, NULL for a draw or a team',
      'JOIN play_players on play_players.matchId = play_matches.id',
    ],
  },
  play_players: {
    purpose: 'Who sat on which seat in a finished match of /play.',
    notes: ['bot ∈ {0, 1, 2, 3}; 0 is a person; place 1 won', "name is 'Player' and bare is empty in matches older than 90 days"],
  },
  play_hours: {
    purpose: 'What was played on /play: sums for each hour (UTC) and game.',
    notes: ['people = players that were no computers, seconds = length of the matches'],
  },
  play_load: {
    purpose: 'How hard the live games of /play were for the server: the hardest ten seconds of each hour (UTC) in which one ran.',
    notes: ['load = part of a core (0 to 1), late99 and longest in ms, rate = pictures a second, memory in bytes', 'hardness: 1 = at a limit'],
  },
  scoreboard_players: {
    purpose: 'Browsers that put a score on a board of the games.',
    notes: ['keyHash is a hash of a random key, no person; shown as figure + number'],
  },
  scoreboard_lines: {
    purpose: 'Scoreboards of the games: one line per browser, game and difficulty.',
    notes: [
      'kind ∈ {points, time, moves, strokes, stars, streak}; difficulty ∈ {Easy, Medium, Hard}',
      'best = best ever, weekBest = best of the week that began on Monday `week`; bestRank and weekRank sort, lowest first',
      'JOIN scoreboard_players on playerId = scoreboard_players.id',
    ],
  },
  game_likes: {
    purpose: 'Who likes which game: one line per person and game.',
    notes: ['whoHash is a hash of a random key of a browser or of an account number, no person; createdAt is a day'],
  },
  game_counts: {
    purpose: 'Likes, plays and time of every game, in all.',
    notes: ["likes = the lines in game_likes; one play = one person's round; game = 'play-<id>' is a game with other people"],
  },
  game_days: {
    purpose: 'Likes, plays and time of every game for each day (UTC).',
    notes: ['likes = given on that day and not taken back; games as in game_counts'],
  },
  player_accounts: {
    purpose: 'Accounts of players of the games. Joining is optional.',
    notes: ['handle is the ID they log in with, name is what is shown; bare is the name for searching', 'seconds = time played, at most 24 hours a day; bytes and results = what is in player_saves and player_results', 'seenAt is a day, YYYY-MM-DD in UTC'],
  },
  player_results: {
    purpose: 'Best results of the accounts: one line per player, game, difficulty, level and kind.',
    notes: ['kind ∈ {points, time, moves, strokes, stars, streak}; time is in ms', 'JOIN player_accounts on playerId = player_accounts.id'],
  },
  player_saves: {
    purpose: 'Progress in the games that an account keeps, one row per key of the browser.',
    notes: ['value is what the browser stored, often JSON', 'JOIN player_accounts on playerId = player_accounts.id'],
  },
  player_days: {
    purpose: 'How many accounts were made on each day (UTC). Counted when they were made, also when they were deleted later.',
  },
  room_jobs: {
    purpose: 'AI Room Designer jobs (sweep video → render).',
    notes: ['status ∈ {queued, analyzing, ready, rendering, completed, failed}'],
  },
  yt_jobs: {
    purpose: 'YouTube downloader jobs (yt-dlp).',
  },
  made_by: {
    purpose: 'Which browser made what, for the lanes whose own tables do not say it.',
    notes: ['lane is the part of the site (image, mesh, cinema, ...); id is the id in the table of that lane', 'keyHash is a hash of a random key, no person', 'no row: made before this table or without a key, and so only for the owner'],
  },
  lab_copies: {
    purpose: 'How often the code of a Lab demo was copied, per day and framework.',
    notes: ['day is YYYY-MM-DD in UTC; count adds up, one row per day, demo and framework', 'days older than 104 weeks are removed'],
  },
  algo_questions: {
    purpose: 'Questions of the algorithms section with their numbers of all time.',
    notes: ['tried = people with a run, done = those of them who solved it, so tried - done are stuck', 'stars and solved are the numbers everybody sees; solved counts only what our own judge has checked'],
  },
  algo_runs: {
    purpose: 'Runs of code in the algorithms section that are still kept. Who it was and the code are not shown.',
    notes: ['verdict ∈ {accepted, wrong-answer, time-limit, memory-limit, runtime-error, compile-error, output-limit}', 'kind ∈ {run, submit}; by ∈ {browser, judge}; ms is the time of the code, memory is bytes', 'can have millions of rows without an index for this, so prefer algo_days and algo_counts for sums'],
  },
  algo_marks: {
    purpose: 'One row per person and question: when it was starred, solved and run last.',
    notes: ['a column is NULL when that never happened', 'counted = 1 when it stands in the solved number for everybody'],
  },
  algo_days: {
    purpose: 'Runs, stars and solved questions per day (UTC) and question, for 400 days.',
  },
  algo_counts: {
    purpose: 'Other sums per day (UTC) in the algorithms section.',
    notes: ['part ∈ {lang, verdict, by, kind, people, new}; n adds up', 'part people: name guest or account, how many of them had a run that day; part new: who came for the first time'],
  },
  algo_totals: {
    purpose: 'One row: how many people, marks, runs and texts the algorithms section keeps now.',
  },
};

export function getTableContext(name) {
  return TABLE_CONTEXT[name] || null;
}
