// Two threads for the cities, each there only while it is needed: one answers, the other takes in what Overpass sent.
import { Side } from '../../helpers/side.js';

export const cities = new Side('../services/cityGraphs/places.js', { idle: 10 * 60_000, heap: 256 });
export const keeping = new Side('../services/cityGraphs/overpass.js', { idle: 30_000, heap: 768, nice: 10 });
