import { start } from '../helpers/start.js';

// The consumer itself is in consumer.js.
start(() => import('./consumer.js'));
