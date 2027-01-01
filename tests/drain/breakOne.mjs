// Loaded before a program (`node --import`): one of its modules is broken. BREAK: 'throws' | 'missing' | 'name', BREAK_FILE: the end of its address.
import { registerHooks } from 'node:module';

const { BREAK: how, BREAK_FILE: file } = process.env;
registerHooks({
  resolve(name, context, next) {
    const found = next(name, context);
    if (how === 'missing' && found.url.endsWith(file)) throw Object.assign(new Error(`Cannot find module '${file}'`), { code: 'ERR_MODULE_NOT_FOUND' });
    return found;
  },
  load(url, context, next) {
    if (!url.endsWith(file) || how === 'missing') return next(url, context);
    if (how === 'name') return { format: 'module', shortCircuit: true, source: 'export const other = 1;' };
    const found = next(url, context);
    return { ...found, source: `throw new Error('database is locked');\n${found.source}` };
  },
});
