// Stands in for shared/look.js until that is merged. Then this file is one line:
//   export { cleanLook } from './shared/look.js';
export function cleanLook(given) {
  const out = {};
  if (given && typeof given === 'object' && !Array.isArray(given)) {
    for (const name of ['who', 'skin', 'hair', 'top', 'legs', 'shoes', 'hat', 'bag', 'win']) {
      const v = Object.hasOwn(given, name) ? given[name] : undefined;
      if ((Number.isInteger(v) && v >= 0 && v < 1000) || (typeof v === 'string' && /^[a-z0-9-]{1,16}$/.test(v))) out[name] = v;
    }
  }
  return out;
}
