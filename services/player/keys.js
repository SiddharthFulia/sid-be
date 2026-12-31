// What may be saved for an account: progress in the games, and nothing else. The
// keys are those the page uses in the browser (src/lib/player/saves.js over there);
// a new kind of progress needs a line here as well. Settings of a device, the keys
// of the scoreboards, of matches and of the vault are left out on purpose.

export const GAMES = `breakout space-invaders asteroids missile-command frogger tetris twenty48 sudoku minesweeper wordle slitherlink
  nurikabe nonogram hitori masyu kakuro lights-out bridges-hashi peg-solitaire rush-hour connect-four reversi checkers nine-mens-morris
  chinese-checkers pinball golf angry-slings rope-cutter line-rider flappy doodle-jump icy-tower subway-runner temple-runner pacman
  centipede tempest galaga defender tower-defense mini-rts city-builder snake-ai sokoban whack simon reaction rhythm-tap bullet-hell
  game-of-life powder idle-miner farming-sim fishing-sim chess runner`.split(/\s+/);

const game = GAMES.join('|');
const part = '[A-Za-z0-9_-]{1,30}';
const KEYS = [
  // codex.<game>.best, codex.tetris.levels, codex.city-builder.city.Easy
  new RegExp(`^codex\\.(${game}|hand-runner)\\.(best|times|time|levels|stars|done|won|game|tasks|seen|known|city)(\\.${part}){0,2}$`),
  // From before the games were called codex. Some have a short name there.
  new RegExp(`^arcade\\.(${game}|2048|doodle|icy|subway|temple)\\.(best|upgrades)(\\.${part})?$`),
  /^arcade\.wordle\.[A-Za-z0-9_.-]{1,40}$/,
  /^sid-(snake|td|rts|city)-best$/,
  /^sid-arcade-(whack|simon|rhythm|bullethell|reaction-[a-z]{1,20})-best$/,
  /^(slings|golf|pinball|rope)-best$/,
  /^linerider-(levels|track|best)$/,
  /^sid-(idle-miner|farming-sim|fishing-sim)-v1$/,
  /^sid-sokoban-stars$/,
  /^sid-powder-slot-[0-9]{1,2}$/,
  /^sid-runner-highscore$/,
  /^sid-chess-streak-[A-Za-z0-9_-]{1,40}$/,
  /^algo-progress$/,
];
export const isSaveKey = (key) => typeof key === 'string' && KEYS.some((re) => re.test(key));
