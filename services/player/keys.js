// What may be saved for an account: progress in the games, and nothing else.
//
// keys.json is made by a script in the portfolio from src/lib/player/saves.js, the one
// list of what is progress: { patterns: [regular expressions as text] }. Don't change it
// here. Settings of a device, the keys of the scoreboards, of matches and of the vault
// are not in it, on purpose.

import fs from 'fs';
import logger from '../../helpers/logger.js';

let keys = [];
try {
  keys = JSON.parse(fs.readFileSync(new URL('./keys.json', import.meta.url), 'utf8')).patterns.map((text) => {
    // Without both ends anything that contains a key would be one.
    if (!/^\^.*\$$/s.test(text)) throw new Error(`not from ^ to $: ${text}`);
    return new RegExp(text);
  });
} catch (err) { keys = []; logger.error('services/player/keys.json can\'t be used, so no progress is saved', err.message); }

export const isSaveKey = (key) => typeof key === 'string' && key.length <= 80 && keys.some((re) => re.test(key));

// The games that send results: the 55 of the Codex by their slug, chess, and runner, which is Hand Runner.
export const GAMES = `breakout space-invaders asteroids missile-command frogger tetris twenty48 sudoku minesweeper wordle slitherlink
  nurikabe nonogram hitori masyu kakuro lights-out bridges-hashi peg-solitaire rush-hour connect-four reversi checkers nine-mens-morris
  chinese-checkers pinball golf angry-slings rope-cutter line-rider flappy doodle-jump icy-tower subway-runner temple-runner pacman
  centipede tempest galaga defender tower-defense mini-rts city-builder snake-ai sokoban whack simon reaction rhythm-tap bullet-hell
  game-of-life powder idle-miner farming-sim fishing-sim chess runner`.split(/\s+/);
