import { start } from '../helpers/start.js';

// The worker of the video editor itself is in editor.js.
start(() => import('./editor.js'));
