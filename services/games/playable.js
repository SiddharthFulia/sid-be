// The games that can be liked and whose plays are counted, under the names the website
// uses too (tests/games/likes-page.test.mjs compares the two lists): a game of the Codex
// is its slug, `chess` is the page /chess, `runner` is Hand Runner, and a game with other
// people is `play-<id>`. Six games are there alone and at a table: these are two names.

import { GAMES as ROOMS } from '../rooms/shared/games/list.js';

const CODEX = [
  'breakout', 'space-invaders', 'asteroids', 'missile-command', 'frogger',
  'tetris', 'twenty48', 'sudoku', 'minesweeper', 'wordle',
  'slitherlink', 'nurikabe', 'nonogram', 'hitori', 'masyu', 'kakuro', 'lights-out', 'bridges-hashi', 'peg-solitaire', 'rush-hour',
  'connect-four', 'reversi', 'checkers', 'nine-mens-morris', 'chinese-checkers',
  'pinball', 'golf', 'angry-slings', 'rope-cutter', 'line-rider',
  'flappy', 'doodle-jump', 'icy-tower', 'subway-runner', 'temple-runner',
  'pacman', 'centipede', 'tempest', 'galaga', 'defender',
  'tower-defense', 'mini-rts', 'city-builder', 'snake-ai', 'sokoban',
  'whack', 'simon', 'reaction', 'rhythm-tap', 'bullet-hell',
  'game-of-life', 'powder', 'idle-miner', 'farming-sim', 'fishing-sim',
];

/** Played in the browser, so the page says how long. What is played in the rooms, the rooms count themselves. */
export const ON_THE_PAGE = new Set([...CODEX, 'chess', 'runner']);
export const PLAYABLE = new Set([...ON_THE_PAGE, ...Object.keys(ROOMS).map((id) => `play-${id}`)]);
