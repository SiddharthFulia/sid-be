import './helpers/mallocHere.js';
import { start } from './helpers/start.js';

// The API itself is in api.js.
start(() => import('./api.js'));
