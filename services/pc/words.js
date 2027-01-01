// Every word that may pass between this server and the PC with the graphics card. Both sides have the
// same lists (remote.py on the PC), and what is not on them goes no further: an order is a number, one
// of three verbs, one of the names and how. There is no place in it for a path, an option, an address
// or a command. The other way it is the same: the PC says kinds of work and steps, never a prompt, a
// file or a folder, and every sentence the owner reads is made here. The one exception are the lines the
// programs print there (logs.js): they only pass through while the owner looks at them.

export const DO = ['start', 'stop', 'restart'];
export const MODES = ['normal', 'force'];
/** In the order they are shown. */
export const LABELS = {
  comfyui: 'ComfyUI',
  pictures: 'Pictures and videos',
  sound: 'Sound',
  downloads: 'Downloads',
  sentinel: 'Live video',
  learning: 'Machine learning',
};
export const PROGRAMS = Object.keys(LABELS);
export const ALL = 'all';
/** The window on the PC with all of them in it: beast.py itself. It can be ended, and opened again by the small starter. */
export const SCRIPT = 'script';
export const NAMES = [...PROGRAMS, SCRIPT];
export const LEVELS = ['info', 'warn', 'error'];
/** Orders in a minute, at most. The PC has a limit of its own. */
export const LIMITS = { perMinute: 20 };

/** waiting: started, but it waits for something. failed: it fell over and comes back after a while. off: switched off in the settings of the PC. */
export const STATES = ['running', 'starting', 'stopping', 'stopped', 'waiting', 'failed', 'off'];
export const KINDS = {
  video: 'A video', picture: 'A picture', sound: 'A piece of sound', lipsync: 'A lip sync', model3d: 'A 3D model', face: 'A swapped face',
  room: 'The video of a room', download: 'A download', live: 'Live video', training: 'A training',
};
/** Which program does which kind of work. */
export const DOES = {
  video: 'pictures', picture: 'pictures', sound: 'sound', lipsync: 'pictures', model3d: 'pictures', face: 'pictures',
  room: 'pictures', download: 'downloads', live: 'sentinel', training: 'learning',
};
export const WAITS = ['card', 'memory', 'heat', 'comfyui', 'server', 'broker'];

// What the PC says about an order, in its own words on the left. The last ones end it.
const STEP = {
  asked: (p) => `${p}: the PC has begun.`,
  finishing: (p) => `${p}: no new work begins. What is at work has up to two minutes to finish.`,
  'gave-back': (p) => `${p}: what could not finish went back to its queue and comes again later.`,
  kept: (p) => `${p}: what it has learned so far is kept.`,
  cut: (p) => `${p}: ended in the middle of its work. The work comes again from its queue.`,
  stopped: (p) => `${p}: stopped.`,
  started: (p) => `${p}: started.`,
  'handed-over': () => 'No window of the programs was open on the PC. One is being opened now.',
  closing: () => 'The programs have ended. The window on the PC closes now.',
  opening: () => 'The old window is gone. A new one is being opened now.',
  done: (p) => `${p}: done.`,
  failed: (p) => `${p}: that did not work on the PC.`,
  refused: (p) => `${p}: the PC is still carrying out another order for this.`,
  void: (p) => `${p}: the order reached the PC too late, so it was not carried out.`,
  'no-starter': () => 'The small starter could not be started on the PC. Without it nobody could start the script again from here, so it goes on running.',
  'not-ours': () => 'The PC could not make sure that what runs in that window is this script, so nothing was ended.',
  'left-over': () => 'Something of the old script still runs on the PC, so no new window was opened.',
};
export const STEPS = Object.keys(STEP);
/** What ends an order, and the code of its job then. */
export const CODES = { failed: 'FAILED', refused: 'REFUSED', void: 'TOO_LATE', 'no-starter': 'NO_STARTER', 'not-ours': 'NOT_OURS', 'left-over': 'LEFT_OVER' };
export const ENDS = ['done', ...Object.keys(CODES)];
export const labelOf = (program) => (program === SCRIPT ? 'The script' : LABELS[program] ?? 'All programs');
export const sentence = (step, program) => STEP[step](labelOf(program));
